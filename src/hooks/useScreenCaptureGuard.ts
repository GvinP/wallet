import { usePreventScreenCapture } from 'expo-screen-capture';

/** iOS/Android: block screenshots and recording while a secret is on screen. */
export const useScreenCaptureGuard = usePreventScreenCapture;
