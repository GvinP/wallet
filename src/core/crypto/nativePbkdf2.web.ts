import type { Pbkdf2Fn } from './kdf';

const HASHES = { sha256: 'SHA-256', sha512: 'SHA-512' } as const;

/**
 * Browser: PBKDF2 through WebCrypto (native code in the browser, far faster than the
 * pure-JS fallback — a BIP39 seed takes milliseconds instead of seconds).
 */
function load(): Pbkdf2Fn | null {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null; // insecure context (plain http on a LAN IP) — JS fallback
  return async (hash, password, salt, iterations, dkLen) => {
    const material = await subtle.importKey('raw', new Uint8Array(password), 'PBKDF2', false, [
      'deriveBits',
    ]);
    const bits = await subtle.deriveBits(
      { name: 'PBKDF2', hash: HASHES[hash], salt: new Uint8Array(salt), iterations },
      material,
      dkLen * 8,
    );
    return new Uint8Array(bits);
  };
}

export const nativePbkdf2: Pbkdf2Fn | null = load();
