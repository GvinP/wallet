import type { Authenticator } from '../authenticator';
import { FREE_PIN_ATTEMPTS, lockoutDelayMs } from '../lockout';
import type { PinLockState, PinVerifyResult } from '../pin';
import { SECURE_KEYS } from '../secureStore';
import type { RawKeyValueStore } from './encryptedStore';
import type { SessionKeyring } from './keyring';
import {
  deriveVaultKey,
  fromBase64,
  open,
  randomBytes,
  seal,
  toBase64,
  WEB_PBKDF2_ITERATIONS,
  type Sealed,
} from './webCrypto';

export const MIN_PASSWORD_LENGTH = 10;

const VERIFIER_PLAINTEXT = 'amethyst-vault-v1';
const VERIFIER_CONTEXT = 'security.verifier';

type PasswordRecord = {
  v: 1;
  kdf: 'pbkdf2-sha256';
  iterations: number;
  salt: string;
  /** A known constant sealed with the derived key — decrypting it proves the password. */
  verifier: Sealed;
};

type Attempts = { failed: number; lockedUntil: number | null };

export class PasswordTooShortError extends Error {
  constructor() {
    super(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
    this.name = 'PasswordTooShortError';
  }
}

export class NoPasswordError extends Error {
  constructor() {
    super('Password is not set');
    this.name = 'NoPasswordError';
  }
}

type Options = { iterations?: number; now?: () => number };

/**
 * The browser counterpart of PinManager. Nothing derived from the password is stored
 * in a usable form: the password stretches (PBKDF2-SHA256, 600k) into a non-extractable
 * AES-GCM key, which is kept only in the session keyring and encrypts the vault.
 *
 * The attempt counter lives in IndexedDB in plaintext. Unlike the Keystore on a phone,
 * that is a speed bump for someone at the keyboard, not a defence against an attacker
 * who copied the database — they can brute-force offline, which is why the web needs a
 * long password instead of a 6-digit PIN (see docs/WEB_SECURITY.md).
 */
export class WebPasswordManager implements Authenticator {
  private readonly iterations: number;
  private readonly now: () => number;

  constructor(
    private readonly raw: RawKeyValueStore,
    private readonly keyring: SessionKeyring,
    options: Options = {},
  ) {
    this.iterations = options.iterations ?? WEB_PBKDF2_ITERATIONS;
    this.now = options.now ?? Date.now;
  }

  async hasPin(): Promise<boolean> {
    return (await this.raw.get(SECURE_KEYS.pinRecord)) !== null;
  }

  /**
   * Sets a new password and unlocks with it. Only valid while no wallet is stored
   * (onboarding): existing ciphertexts would not be re-encrypted.
   */
  async setPin(password: string): Promise<void> {
    if (password.length < MIN_PASSWORD_LENGTH) throw new PasswordTooShortError();
    const salt = randomBytes(16);
    const key = await deriveVaultKey(password, salt, this.iterations);
    const record: PasswordRecord = {
      v: 1,
      kdf: 'pbkdf2-sha256',
      iterations: this.iterations,
      salt: toBase64(salt),
      verifier: await seal(key, VERIFIER_PLAINTEXT, VERIFIER_CONTEXT),
    };
    await this.raw.set(SECURE_KEYS.pinRecord, JSON.stringify(record));
    await this.writeAttempts({ failed: 0, lockedUntil: null });
    this.keyring.set(key);
  }

  async getLockState(): Promise<PinLockState> {
    const attempts = await this.readAttempts();
    const lockedUntil =
      attempts.lockedUntil !== null && attempts.lockedUntil > this.now()
        ? attempts.lockedUntil
        : null;
    return { failedAttempts: attempts.failed, lockedUntil };
  }

  /** On success the vault key is placed in the keyring, i.e. this also unlocks. */
  async verify(password: string): Promise<PinVerifyResult> {
    const stored = await this.raw.get(SECURE_KEYS.pinRecord);
    if (stored === null) throw new NoPasswordError();

    const attempts = await this.readAttempts();
    if (attempts.lockedUntil !== null && attempts.lockedUntil > this.now()) {
      return { status: 'locked', lockedUntil: attempts.lockedUntil };
    }

    const record = JSON.parse(stored) as PasswordRecord;
    const key = await deriveVaultKey(password, fromBase64(record.salt), record.iterations);
    let matches = false;
    try {
      matches = (await open(key, record.verifier, VERIFIER_CONTEXT)) === VERIFIER_PLAINTEXT;
    } catch {
      matches = false; // AES-GCM auth failure = wrong password
    }

    if (matches) {
      await this.writeAttempts({ failed: 0, lockedUntil: null });
      this.keyring.set(key);
      return { status: 'ok' };
    }

    const failed = attempts.failed + 1;
    const delay = lockoutDelayMs(failed);
    const lockedUntil = delay > 0 ? this.now() + delay : null;
    await this.writeAttempts({ failed, lockedUntil });
    return { status: 'wrong', attemptsLeft: Math.max(0, FREE_PIN_ATTEMPTS - failed), lockedUntil };
  }

  async clear(): Promise<void> {
    this.keyring.clear();
    await this.raw.delete(SECURE_KEYS.pinRecord);
    await this.raw.delete(SECURE_KEYS.pinAttempts);
  }

  private async readAttempts(): Promise<Attempts> {
    const stored = await this.raw.get(SECURE_KEYS.pinAttempts);
    if (stored === null) return { failed: 0, lockedUntil: null };
    try {
      const parsed = JSON.parse(stored) as Attempts;
      return { failed: parsed.failed ?? 0, lockedUntil: parsed.lockedUntil ?? null };
    } catch {
      return { failed: 0, lockedUntil: null };
    }
  }

  private writeAttempts(attempts: Attempts): Promise<void> {
    return this.raw.set(SECURE_KEYS.pinAttempts, JSON.stringify(attempts));
  }
}
