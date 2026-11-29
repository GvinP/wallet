import { SECURE_KEYS, type SecureKeyValueStore } from '../secureStore';
import { VaultLockedError, type SessionKeyring } from './keyring';
import { open, seal, type Sealed } from './webCrypto';

/** Plain async string KV (IndexedDB in the browser, a Map in tests). */
export interface RawKeyValueStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

/** Keys whose values are secrets and are therefore stored only as AES-GCM ciphertexts. */
const ENCRYPTED_KEYS = new Set<string>([SECURE_KEYS.mnemonic, SECURE_KEYS.seed]);

/**
 * The browser's replacement for expo-secure-store, with the same interface so `Vault`
 * works unchanged: secret values are sealed with the session key; reading or writing
 * them while locked throws `VaultLockedError`. `has()` never needs the key.
 */
export function createEncryptedStore(
  raw: RawKeyValueStore,
  keyring: SessionKeyring,
): SecureKeyValueStore {
  const requireKey = () => {
    const key = keyring.get();
    if (!key) throw new VaultLockedError();
    return key;
  };

  return {
    async has(key) {
      return (await raw.get(key)) !== null;
    },
    async get(key) {
      const stored = await raw.get(key);
      if (stored === null || !ENCRYPTED_KEYS.has(key)) return stored;
      return open(requireKey(), JSON.parse(stored) as Sealed, key);
    },
    async set(key, value) {
      if (!ENCRYPTED_KEYS.has(key)) return raw.set(key, value);
      const sealed = await seal(requireKey(), value, key);
      return raw.set(key, JSON.stringify(sealed));
    },
    async delete(key) {
      return raw.delete(key);
    },
  };
}

export function createMemoryRawStore(): RawKeyValueStore & { dump(): Record<string, string> } {
  const data = new Map<string, string>();
  return {
    get: async (k) => data.get(k) ?? null,
    set: async (k, v) => void data.set(k, v),
    delete: async (k) => void data.delete(k),
    dump: () => Object.fromEntries(data),
  };
}
