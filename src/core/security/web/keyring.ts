/**
 * Holds the vault's AES key while the wallet is unlocked — in memory only, never persisted.
 * Lock, auto-lock, closing or reloading the tab all drop it; the password is needed again.
 */
export class SessionKeyring {
  private key: CryptoKey | null = null;

  set(key: CryptoKey) {
    this.key = key;
  }

  get(): CryptoKey | null {
    return this.key;
  }

  clear() {
    this.key = null;
  }

  get unlocked(): boolean {
    return this.key !== null;
  }
}

export class VaultLockedError extends Error {
  constructor() {
    super('The wallet is locked');
    this.name = 'VaultLockedError';
  }
}
