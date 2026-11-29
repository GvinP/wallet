/**
 * Clickjacking guard. GitHub Pages can't send `frame-ancestors` / `X-Frame-Options`
 * (and a <meta> CSP can't express them), so the app refuses to run inside a frame.
 */
function detect(): boolean {
  try {
    return window.top !== window.self;
  } catch {
    return true; // cross-origin parent: reading window.top threw
  }
}

export const isFramed = detect();
