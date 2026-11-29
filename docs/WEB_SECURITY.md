# Web version — security model

The browser build (`npm run web`, published to GitHub Pages) is the same app with a different
secret store. A browser has no Keychain / Keystore, so the design changes, and so do the risks.
This page lists what the web version protects against and what it can't.

## How secrets are stored

```
password ──PBKDF2-SHA256, 600 000 rounds, random 16-byte salt──▶ AES-GCM-256 key (non-extractable)
                                                                        │ in memory only, while unlocked
IndexedDB "amethyst" / "vault":                                         ▼
  wallet.mnemonic   {iv, ct}  AES-GCM, fresh 96-bit IV, AAD = "wallet.mnemonic"
  wallet.seed       {iv, ct}  AES-GCM, fresh 96-bit IV, AAD = "wallet.seed"
  security.pin      {salt, iterations, verifier}   — verifier = a known constant sealed with the key
  security.pinAttempts {failed, lockedUntil}       — plaintext, see "offline attacks"
```

- Code: `src/core/security/web/` (`webCrypto.ts`, `encryptedStore.ts`, `webPassword.ts`,
  `keyring.ts`, `indexedDbStore.ts`) and the platform switch `instances.web.ts`.
- The key is created with `extractable: false`. Code in the page can use it while the wallet is
  unlocked, but can't read its bytes.
- **Lock = forget the key.** Manual lock, auto-lock (1 min in a hidden tab), reload and closing
  the tab all drop it. Opening any URL directly lands on the lock screen.
- The phrase and the seed exist in plaintext only briefly in JS memory (signing, "Show recovery
  phrase"). They are never written to localStorage, logs or the clipboard.
- AES-GCM authentication detects a changed ciphertext. The AAD stops one from being moved to
  another slot (seed → mnemonic).
- The BIP39 seed (PBKDF2-SHA512, 2048 rounds) is also computed with WebCrypto
  (`nativePbkdf2.web.ts`).

## Why a password, not the 6-digit PIN

On a phone the attempt counter lives in the hardware-backed Keystore/Keychain. Someone with the
phone can't get around it. In a browser anyone who copies the IndexedDB files (malware, a
synced or backed-up profile, a shared computer) can try passwords **offline**. Lockouts don't
help there. Only the password's entropy multiplied by the PBKDF2 cost does:

| Secret                    | Guesses | at ~10 guesses/s/core (600k PBKDF2)           |
| ------------------------- | ------- | --------------------------------------------- |
| 6-digit PIN               | 10⁶     | about a day on one core, minutes on a GPU rig |
| 10+ chars, "Good" or more | ≥ 2⁵⁵   | out of reach                                  |

Requirements: at least 10 characters, and the strength meter must say "Fair" or better. The
meter is a rough, dependency-free estimate (`passwordStrength.ts`), not zxcvbn. The persisted
lockout (5 free attempts, then 30 s → 1 h) still slows down someone at the keyboard.

## Threats

| Threat                                                        | Status                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Copied browser profile / IndexedDB                            | Ciphertext only. Offline brute force is bounded by the password (above).                                                                                                                                                                                                                                                                                               |
| **XSS** (script injected into the page)                       | Reduced, not solved. CSP `script-src 'self'` (no inline or foreign scripts), `connect-src` limited to our RPC / Etherscan / CoinGecko hosts, `base-uri`/`form-action`/`object-src` disabled, no `dangerouslySetInnerHTML`, React escapes all text. Script that still runs while the wallet is **unlocked** can use the key and sign. That is true of every web wallet. |
| **Malicious browser extension**                               | **Not defendable.** An extension with access to the page can read the DOM, keystrokes and memory. Use a clean browser profile for real funds. This is the main reason the web build stays a testnet demo.                                                                                                                                                              |
| Supply chain (a compromised npm package)                      | Same as the app: pinned lockfile, small set of dependencies. The bundle runs with full page rights.                                                                                                                                                                                                                                                                    |
| Clickjacking (the app inside someone's `<iframe>`)            | GitHub Pages can't send `frame-ancestors` / `X-Frame-Options`, and a `<meta>` CSP can't express them. So the app detects framing (`src/ui/framing.web.ts`) and refuses to start.                                                                                                                                                                                       |
| Hosting compromise (someone changes what GitHub Pages serves) | Not defendable from inside the page: whoever controls the served JS controls the wallet. That would take the repository or the Pages deployment.                                                                                                                                                                                                                       |
| Storage eviction                                              | `navigator.storage.persist()` is requested at start. Browsers may still clear site data ("Clear browsing data", Safari's 7-day rule for unvisited sites). **The recovery phrase is the only backup.**                                                                                                                                                                  |
| Shoulder surfing / screenshots                                | Phrase hidden until "Show". Browsers can't block screenshots (`expo-screen-capture` is native-only), so the web hook is a no-op.                                                                                                                                                                                                                                       |
| Password managers                                             | `autocomplete="new-password"` / `"current-password"` are set, so a manager can generate and fill a strong password.                                                                                                                                                                                                                                                    |
| Referrer leaks                                                | `<meta name="referrer" content="no-referrer">`.                                                                                                                                                                                                                                                                                                                        |

## Headers that GitHub Pages can't set

With your own server or CDN, send these as real HTTP headers in addition to the `<meta>` CSP:
`Content-Security-Policy` (+ `frame-ancestors 'none'`), `X-Content-Type-Options: nosniff`,
`Cross-Origin-Opener-Policy: same-origin`, `Permissions-Policy: camera=(self)`,
`Strict-Transport-Security`. Pages already serves everything over HTTPS.

## Not in scope

- WebAuthn / passkeys to wrap the vault key (PRF extension). That would bring back "unlock with
  Face ID" on the web, but browser support is uneven.
- Mainnet on the web. Like the app, the build ships with `MAINNET_ENABLED = false`.
