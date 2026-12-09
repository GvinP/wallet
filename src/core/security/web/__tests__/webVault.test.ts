/**
 * @jest-environment node
 */
// Node ships the same WebCrypto API as browsers (globalThis.crypto.subtle).
import { SECURE_KEYS } from '../../secureStore';
import { NoWalletError, Vault } from '../../vault';
import { createEncryptedStore, createMemoryRawStore } from '../encryptedStore';
import { SessionKeyring, VaultLockedError } from '../keyring';
import { open, seal } from '../webCrypto';
import {
  MIN_PASSWORD_LENGTH,
  NoPasswordError,
  PasswordTooShortError,
  WebPasswordManager,
} from '../webPassword';

const MNEMONIC = 'test test test test test test test test test test test junk';
const ADDRESS = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266';
const PASSWORD = 'correct horse battery';
const FAST = 1_000;

function setup(startAt = 1_000_000) {
  let now = startAt;
  const raw = createMemoryRawStore();
  const keyring = new SessionKeyring();
  const passwords = new WebPasswordManager(raw, keyring, { iterations: FAST, now: () => now });
  const vault = new Vault(createEncryptedStore(raw, keyring));
  return {
    raw,
    keyring,
    passwords,
    vault,
    advance: (ms: number) => void (now += ms),
    /** A fresh page load: same IndexedDB, empty memory. */
    reload: () => {
      const k = new SessionKeyring();
      return {
        keyring: k,
        passwords: new WebPasswordManager(raw, k, { iterations: FAST, now: () => now }),
        vault: new Vault(createEncryptedStore(raw, k)),
      };
    },
  };
}

async function withWallet() {
  const ctx = setup();
  await ctx.passwords.setPin(PASSWORD);
  await ctx.vault.importMnemonic(MNEMONIC);
  return ctx;
}

describe('webCrypto', () => {
  it('round-trips and binds the context (AAD)', async () => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    const sealed = await seal(key, 'secret', 'ctx-a');
    await expect(open(key, sealed, 'ctx-a')).resolves.toBe('secret');
    await expect(open(key, sealed, 'ctx-b')).rejects.toThrow();
  });

  it('uses a fresh IV for every write', async () => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    const a = await seal(key, 'same', 'ctx');
    const b = await seal(key, 'same', 'ctx');
    expect(a.iv).not.toBe(b.iv);
    expect(a.ct).not.toBe(b.ct);
  });
});

describe('encrypted web vault', () => {
  it('never stores the phrase or seed in plaintext', async () => {
    const { raw } = await withWallet();
    const dump = JSON.stringify(raw.dump());
    expect(dump).not.toContain('test test');
    expect(dump).not.toContain(PASSWORD);
    const seed = JSON.parse(raw.dump()[SECURE_KEYS.seed]!);
    expect(seed).toEqual({ v: 1, iv: expect.any(String), ct: expect.any(String) });
  });

  it('works while unlocked', async () => {
    const { vault } = await withWallet();
    await expect(vault.hasWallet()).resolves.toBe(true);
    await expect(vault.getAddress()).resolves.toBe(ADDRESS);
    await expect(vault.revealMnemonic()).resolves.toBe(MNEMONIC);
  });

  it('refuses every secret read while locked, but still knows a wallet exists', async () => {
    const { vault, keyring } = await withWallet();
    keyring.clear();
    await expect(vault.hasWallet()).resolves.toBe(true);
    await expect(vault.getAddress()).rejects.toBeInstanceOf(VaultLockedError);
    await expect(vault.revealMnemonic()).rejects.toBeInstanceOf(VaultLockedError);
    await expect(vault.withSigner(async () => 1)).rejects.toBeInstanceOf(VaultLockedError);
  });

  it('a reload needs the password again; the right one unlocks', async () => {
    const ctx = await withWallet();
    const page = ctx.reload();
    await expect(page.vault.getAddress()).rejects.toBeInstanceOf(VaultLockedError);
    await expect(page.passwords.verify('wrong password!')).resolves.toMatchObject({
      status: 'wrong',
    });
    expect(page.keyring.unlocked).toBe(false);
    await expect(page.passwords.verify(PASSWORD)).resolves.toEqual({ status: 'ok' });
    await expect(page.vault.getAddress()).resolves.toBe(ADDRESS);
  });

  it('detects tampering with a ciphertext', async () => {
    const { raw, vault } = await withWallet();
    const sealed = JSON.parse(raw.dump()[SECURE_KEYS.mnemonic]!);
    sealed.ct = sealed.ct.slice(0, -4) + (sealed.ct.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    await raw.set(SECURE_KEYS.mnemonic, JSON.stringify(sealed));
    await expect(vault.revealMnemonic()).rejects.toThrow();
  });

  it('rejects a ciphertext moved to another slot (seed → mnemonic)', async () => {
    const { raw, vault } = await withWallet();
    await raw.set(SECURE_KEYS.mnemonic, raw.dump()[SECURE_KEYS.seed]!);
    await expect(vault.revealMnemonic()).rejects.toThrow();
  });

  it('wipe works while locked (Forgot password)', async () => {
    const { vault, keyring, passwords } = await withWallet();
    keyring.clear();
    await vault.wipe();
    await passwords.clear();
    await expect(vault.hasWallet()).resolves.toBe(false);
    await expect(passwords.hasPin()).resolves.toBe(false);
    await expect(vault.revealMnemonic()).rejects.toBeInstanceOf(NoWalletError);
  });
});

describe('WebPasswordManager', () => {
  it(`requires at least ${MIN_PASSWORD_LENGTH} characters`, async () => {
    const { passwords } = setup();
    await expect(passwords.setPin('short')).rejects.toBeInstanceOf(PasswordTooShortError);
    await expect(passwords.hasPin()).resolves.toBe(false);
  });

  it('throws when no password is set', async () => {
    const { passwords } = setup();
    await expect(passwords.verify(PASSWORD)).rejects.toBeInstanceOf(NoPasswordError);
  });

  it('setPin unlocks, clear locks', async () => {
    const { passwords, keyring } = setup();
    await passwords.setPin(PASSWORD);
    expect(keyring.unlocked).toBe(true);
    await passwords.clear();
    expect(keyring.unlocked).toBe(false);
  });

  it('locks out after 5 wrong attempts, and the lockout survives a reload', async () => {
    const ctx = await withWallet();
    ctx.keyring.clear();
    for (let i = 0; i < 4; i++) {
      await expect(ctx.passwords.verify('nope nope nope')).resolves.toMatchObject({
        status: 'wrong',
        lockedUntil: null,
      });
    }
    const fifth = await ctx.passwords.verify('nope nope nope');
    expect(fifth).toMatchObject({ status: 'wrong', attemptsLeft: 0 });
    expect((fifth as { lockedUntil: number }).lockedUntil).toBeGreaterThan(0);

    const page = ctx.reload();
    await expect(page.passwords.verify(PASSWORD)).resolves.toMatchObject({ status: 'locked' });
    expect(page.keyring.unlocked).toBe(false);

    ctx.advance(30_001);
    await expect(page.passwords.verify(PASSWORD)).resolves.toEqual({ status: 'ok' });
    await expect(page.passwords.getLockState()).resolves.toEqual({
      failedAttempts: 0,
      lockedUntil: null,
    });
  });
});
