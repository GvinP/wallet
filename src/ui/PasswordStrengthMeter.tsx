import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

import { estimatePasswordStrength } from '@/core/security';

import { Text } from './Text';

const SEGMENTS = 4;

/** Four bars + a label. Color is never the only signal: the label says it in words. */
export function PasswordStrengthMeter({ password }: { password: string }) {
  const { score, label } = estimatePasswordStrength(password);
  const tone = score <= 1 ? 'dangerText' : score === 2 ? 'warnText' : 'okText';

  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`Password strength: ${password ? label : 'empty'}`}
    >
      <View style={styles.bars}>
        {Array.from({ length: SEGMENTS }, (_, i) => (
          <View key={i} style={styles.bar(password.length > 0 && i < Math.max(score, 1), tone)} />
        ))}
      </View>
      <Text variant="caption" color={password ? tone : 'muted'} style={styles.label}>
        {password ? label : `At least 10 characters`}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space(3),
    marginTop: theme.space(2),
  },
  bars: {
    flex: 1,
    flexDirection: 'row',
    gap: theme.space(1),
  },
  bar: (filled: boolean, tone: 'dangerText' | 'warnText' | 'okText') => ({
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: filled ? theme.colors[tone] : theme.colors.border,
  }),
  label: {
    minWidth: 120,
    textAlign: 'right',
  },
}));
