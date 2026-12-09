import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, View } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { estimatePasswordStrength } from '@/core/security';

import { Button } from './Button';
import { Header } from './Header';
import { PasswordField } from './PasswordField';
import { PasswordStrengthMeter } from './PasswordStrengthMeter';
import { Screen } from './Screen';
import { Text } from './Text';

type PasswordSetupScreenProps = {
  progress?: { step: number; total: number };
  /** Commits the wallet with this password. Return an error message to show it. */
  onSubmit: (password: string) => Promise<string | null>;
};

/**
 * Web onboarding: one screen for "create" + "confirm" (instead of the two PIN screens),
 * with a strength meter. The password is held only in this component's state.
 */
export function PasswordSetupScreen({ progress, onSubmit }: PasswordSetupScreenProps) {
  const { theme } = useUnistyles();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const strength = estimatePasswordStrength(password);
  const mismatch = confirm.length > 0 && confirm !== password;
  const canSubmit = strength.acceptable && confirm === password && !busy;

  const submit = async () => {
    if (!canSubmit) return;
    setBusy(true);
    try {
      const message = await onSubmit(password);
      if (mounted.current) setError(message);
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex}>
      <Screen>
        <Header progress={progress} />
        <Text variant="title">Create a password</Text>
        <Text color="muted" style={styles.subtitle}>
          It encrypts your wallet in this browser and confirms every transfer. It can&apos;t be
          recovered — if you forget it, you&apos;ll need your recovery phrase.
        </Text>

        <View style={styles.form}>
          <View>
            <PasswordField
              label="New password"
              purpose="new-password"
              value={password}
              onChangeText={(t) => {
                setPassword(t);
                setError(null);
              }}
              disabled={busy}
              autoFocus
              returnKeyType="next"
            />
            <PasswordStrengthMeter password={password} />
          </View>
          <View>
            <PasswordField
              label="Confirm password"
              purpose="new-password"
              value={confirm}
              onChangeText={(t) => {
                setConfirm(t);
                setError(null);
              }}
              onSubmit={submit}
              error={mismatch}
              disabled={busy}
            />
            <View style={styles.message}>
              {busy ? (
                <View style={styles.busy}>
                  <ActivityIndicator color={theme.colors.accentText} />
                  <Text variant="small" color="muted">
                    Encrypting your wallet…
                  </Text>
                </View>
              ) : error || mismatch ? (
                <Text variant="small" color="dangerText">
                  {error ?? "Passwords don't match."}
                </Text>
              ) : password.length > 0 && !strength.acceptable ? (
                <Text variant="small" color="muted">
                  {strength.label === 'Too short'
                    ? 'Use at least 10 characters.'
                    : 'Too easy to guess. Try a few unrelated words.'}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <Button title="Create wallet" onPress={submit} disabled={!canSubmit} loading={busy} />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create((theme) => ({
  flex: {
    flex: 1,
    backgroundColor: theme.colors.bg,
  },
  subtitle: {
    marginTop: theme.space(2),
    marginBottom: theme.space(6),
  },
  form: {
    gap: theme.space(5),
  },
  message: {
    minHeight: 28,
    marginTop: theme.space(2),
    justifyContent: 'center',
  },
  busy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(2),
  },
  footer: {
    marginTop: 'auto',
    paddingTop: theme.space(4),
  },
}));
