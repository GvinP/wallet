import { MIN_PASSWORD_LENGTH } from './web/webPassword';

export type PasswordStrength = {
  /** 0 = too weak to accept … 4 = strong. */
  score: 0 | 1 | 2 | 3 | 4;
  label: 'Too short' | 'Weak' | 'Fair' | 'Good' | 'Strong';
  acceptable: boolean;
};

const COMMON = [
  'password',
  'qwerty',
  'letmein',
  'welcome',
  'iloveyou',
  'admin',
  'monkey',
  'dragon',
  'wallet',
  'bitcoin',
  'crypto',
  'amethyst',
];

/**
 * A rough, dependency-free strength estimate (character pool × length, with penalties for
 * repeats, sequences and common words). Not zxcvbn — it only has to steer people away from
 * obviously guessable passwords; the real guarantee is the minimum length + PBKDF2 600k.
 */
export function estimatePasswordStrength(password: string): PasswordStrength {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { score: 0, label: 'Too short', acceptable: false };
  }

  let pool = 0;
  if (/[a-z]/.test(password)) pool += 26;
  if (/[A-Z]/.test(password)) pool += 26;
  if (/\d/.test(password)) pool += 10;
  if (/[^A-Za-z0-9]/.test(password)) pool += 33;

  const unique = new Set(password).size;
  // Repeated characters add little: count length as min(length, 2 × unique chars).
  const effectiveLength = Math.min(password.length, unique * 2);
  let bits = effectiveLength * Math.log2(Math.max(pool, 1));

  const lower = password.toLowerCase();
  if (COMMON.some((w) => lower.includes(w))) bits -= 20;
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|cdef|qwer|asdf|zxcv)/.test(lower)) bits -= 10;

  if (bits < 40) return { score: 1, label: 'Weak', acceptable: false };
  if (bits < 55) return { score: 2, label: 'Fair', acceptable: true };
  if (bits < 70) return { score: 3, label: 'Good', acceptable: true };
  return { score: 4, label: 'Strong', acceptable: true };
}
