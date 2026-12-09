/**
 * WebCrypto primitives for the browser vault. No secret ever leaves a CryptoKey:
 * the AES key is derived as NON-extractable, so even code running in the page
 * (XSS, a malicious extension) can use it while unlocked but cannot export it.
 */

/** OWASP (2023+) recommendation for PBKDF2-HMAC-SHA256. Stored per record for future upgrades. */
export const WEB_PBKDF2_ITERATIONS = 600_000;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function subtle(): SubtleCrypto {
  const s = globalThis.crypto?.subtle;
  if (!s) throw new Error('WebCrypto is unavailable (needs a secure context: https or localhost)');
  return s;
}

export function randomBytes(length: number): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  return bytes;
}

export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function fromBase64(text: string): Uint8Array<ArrayBuffer> {
  const binary = atob(text);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

/** password → PBKDF2-SHA256 → AES-GCM-256 key (non-extractable, encrypt/decrypt only). */
export async function deriveVaultKey(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
): Promise<CryptoKey> {
  const material = await subtle().importKey('raw', encoder.encode(password), 'PBKDF2', false, [
    'deriveKey',
  ]);
  return subtle().deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

export type Sealed = { v: 1; iv: string; ct: string };

/**
 * AES-GCM with a fresh 96-bit IV per write. `context` is bound as additional authenticated
 * data, so a ciphertext copied under another key name (e.g. seed → mnemonic) fails to decrypt.
 */
export async function seal(key: CryptoKey, plaintext: string, context: string): Promise<Sealed> {
  const iv = randomBytes(12);
  const ct = await subtle().encrypt(
    { name: 'AES-GCM', iv, additionalData: encoder.encode(context) },
    key,
    encoder.encode(plaintext),
  );
  return { v: 1, iv: toBase64(iv), ct: toBase64(new Uint8Array(ct)) };
}

/** Throws (OperationError) on a wrong key, a tampered ciphertext or a wrong context. */
export async function open(key: CryptoKey, sealed: Sealed, context: string): Promise<string> {
  const pt = await subtle().decrypt(
    { name: 'AES-GCM', iv: fromBase64(sealed.iv), additionalData: encoder.encode(context) },
    key,
    fromBase64(sealed.ct),
  );
  return decoder.decode(pt);
}
