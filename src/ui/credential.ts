import { credentialKind } from '@/core/security';

/** true in the browser: unlock with a password instead of the 6-digit PIN. */
export const usesPassword = credentialKind === 'password';

/** Wording for "the secret you type": "PIN" on phones, "password" on web. */
export const credential = usesPassword
  ? ({ noun: 'password', Noun: 'Password' } as const)
  : ({ noun: 'PIN', Noun: 'PIN' } as const);

export function wrongCredentialText(attemptsLeft: number, suffix = ''): string {
  return `Wrong ${credential.noun}. ${attemptsLeft} ${attemptsLeft === 1 ? 'attempt' : 'attempts'} left${suffix}.`;
}
