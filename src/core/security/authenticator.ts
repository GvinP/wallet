import type { PinLockState, PinVerifyResult } from './pin';

/**
 * What the app needs from "the secret the user types to unlock": a 6-digit PIN on
 * native (PinManager), a password on web (WebPasswordManager). Same lockout semantics.
 */
export interface Authenticator {
  hasPin(): Promise<boolean>;
  setPin(secret: string): Promise<void>;
  verify(secret: string): Promise<PinVerifyResult>;
  getLockState(): Promise<PinLockState>;
  clear(): Promise<void>;
}

/** 'pin' on iOS/Android, 'password' in the browser — drives the UI wording and input. */
export type CredentialKind = 'pin' | 'password';
