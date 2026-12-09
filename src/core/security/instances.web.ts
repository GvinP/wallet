import type { Authenticator, CredentialKind } from './authenticator';
import { Vault } from './vault';
import { createEncryptedStore } from './web/encryptedStore';
import { indexedDbStore, requestPersistentStorage } from './web/indexedDbStore';
import { SessionKeyring } from './web/keyring';
import { WebPasswordManager } from './web/webPassword';

/**
 * Browser: there is no Keychain, so the phrase and seed are AES-GCM ciphertexts in
 * IndexedDB, encrypted with a key derived from the user's password (see webPassword.ts).
 */
const keyring = new SessionKeyring();

export const credentialKind: CredentialKind = 'password';
export const vault = new Vault(createEncryptedStore(indexedDbStore, keyring));
export const pinManager: Authenticator = new WebPasswordManager(indexedDbStore, keyring);

/** Drops the vault key: after lock (manual, auto, reload) only the password brings it back. */
export function lockSecrets(): void {
  keyring.clear();
}

export async function prepareSecureStorage(): Promise<void> {
  await requestPersistentStorage();
}
