import type { Authenticator, CredentialKind } from './authenticator';
import { expoSecureStore } from './expoSecureStore';
import { PinManager } from './pin';
import { Vault } from './vault';

/** iOS/Android: secrets in Keychain / Keystore (expo-secure-store), unlocked with a 6-digit PIN. */
export const credentialKind: CredentialKind = 'pin';
export const vault = new Vault(expoSecureStore);
export const pinManager: Authenticator = new PinManager(expoSecureStore);

/** Native secrets are protected by the OS; nothing to drop from memory on lock. */
export function lockSecrets(): void {}

/** Native storage is not evictable. */
export async function prepareSecureStorage(): Promise<void> {}
