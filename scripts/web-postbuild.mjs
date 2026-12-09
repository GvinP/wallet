#!/usr/bin/env node
/**
 * Hardens the exported web build (`npx expo export --platform web`) for static hosting:
 *
 * - Content-Security-Policy as a <meta> tag (GitHub Pages can't send headers). Scripts only
 *   from our own origin, network only to the hosts the wallet really talks to — so injected
 *   markup can't load a foreign script or post the phrase anywhere.
 * - 404.html = index.html, so deep links (/send, /settings) work on GitHub Pages.
 * - .nojekyll, because Expo's output has `_expo/` folders that Jekyll would drop.
 *
 * Usage: node scripts/web-postbuild.mjs <dist-dir>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { polygon, polygonAmoy } from 'viem/chains';

const dist = process.argv[2];
if (!dist) {
  console.error('usage: web-postbuild.mjs <dist-dir>');
  process.exit(1);
}

const origin = (url) => new URL(url).origin;
const rpcHosts = [
  process.env.EXPO_PUBLIC_RPC_AMOY ?? polygonAmoy.rpcUrls.default.http[0],
  process.env.EXPO_PUBLIC_RPC_POLYGON ?? polygon.rpcUrls.default.http[0],
].map(origin);
const connect = [
  ...new Set(["'self'", ...rpcHosts, 'https://api.etherscan.io', 'https://api.coingecko.com']),
];

export const csp = [
  "default-src 'none'",
  "script-src 'self'",
  // react-native-web and Unistyles inject <style> elements at runtime.
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src ${connect.join(' ')}`,
  // QR scanning (expo-camera on web) plays the camera stream in a <video>.
  "media-src 'self' blob: mediastream:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ');

const indexPath = join(dist, 'index.html');
let html = readFileSync(indexPath, 'utf8');
if (!html.includes('Content-Security-Policy')) {
  const meta = [
    `<meta http-equiv="Content-Security-Policy" content="${csp}" />`,
    '<meta name="referrer" content="no-referrer" />',
  ].join('\n    ');
  html = html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    ${meta}`);
  if (!html.includes('Content-Security-Policy')) throw new Error('could not inject the CSP');
}
writeFileSync(indexPath, html);
writeFileSync(join(dist, '404.html'), html);
writeFileSync(join(dist, '.nojekyll'), '');
console.log(`web-postbuild: CSP injected, 404.html + .nojekyll written to ${dist}`);
