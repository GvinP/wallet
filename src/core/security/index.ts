export * from './authenticator';
export * from './biometrics';
export * from './lockout';
export * from './passwordStrength';
export * from './pin';
export * from './secureStore';
export * from './vault';
export { VaultLockedError } from './web/keyring';
export { MIN_PASSWORD_LENGTH } from './web/webPassword';

/** App-wide instances: SecureStore + PIN on native, encrypted IndexedDB + password on web. */
export { credentialKind, lockSecrets, pinManager, prepareSecureStorage, vault } from './instances';
