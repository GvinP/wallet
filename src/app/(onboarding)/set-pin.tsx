import { Redirect, router } from 'expo-router';
import { useState } from 'react';

import { onboardingDraft, sessionStore } from '@/stores';
import { usesPassword } from '@/ui/credential';
import { PasswordSetupScreen } from '@/ui/PasswordSetupScreen';
import { PinEntryScreen } from '@/ui/PinEntryScreen';

export default function SetPinScreen() {
  const [hasDraft] = useState(() => !!onboardingDraft.mnemonic);
  const [showProgress] = useState(() => onboardingDraft.mode === 'create');
  if (!hasDraft) return <Redirect href="/welcome" />;

  if (usesPassword) {
    // Web: password + confirmation on one screen, then straight in (no biometrics in browsers).
    return (
      <PasswordSetupScreen
        progress={showProgress ? { step: 3, total: 3 } : undefined}
        onSubmit={async (password) => {
          try {
            await sessionStore.createWallet(onboardingDraft.mnemonic!, password);
          } catch {
            return "Couldn't save your wallet. Please try again.";
          }
          onboardingDraft.clear();
          sessionStore.finishOnboarding();
          return null;
        }}
      />
    );
  }

  return (
    <PinEntryScreen
      title="Create a PIN"
      subtitle="You'll use this 6-digit PIN to unlock Amethyst and confirm transfers."
      progress={showProgress ? { step: 3, total: 3 } : undefined}
      onComplete={(pin) => {
        onboardingDraft.pin = pin;
        router.push('/confirm-pin');
        return null;
      }}
    />
  );
}
