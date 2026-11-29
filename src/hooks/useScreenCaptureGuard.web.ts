/**
 * Browsers offer no way to block screenshots (expo-screen-capture throws on web).
 * The secret screens keep their other protections: hidden until "Show", no clipboard.
 */
export function useScreenCaptureGuard(): void {}
