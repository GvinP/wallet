import { Eye, EyeOff } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

type PasswordFieldProps = {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: () => void;
  label: string;
  /** "new-password" lets password managers offer a generated one; "current-password" fills it. */
  purpose: 'new-password' | 'current-password';
  error?: boolean;
  disabled?: boolean;
  autoFocus?: boolean;
  returnKeyType?: TextInputProps['returnKeyType'];
};

/** Web password input with a show/hide toggle. Never logged, never put on the clipboard by us. */
export function PasswordField({
  value,
  onChangeText,
  onSubmit,
  label,
  purpose,
  error = false,
  disabled = false,
  autoFocus = false,
  returnKeyType = 'done',
}: PasswordFieldProps) {
  const { theme } = useUnistyles();
  const [visible, setVisible] = useState(false);
  const [focused, setFocused] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <View style={styles.field(error, focused)}>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        secureTextEntry={!visible}
        editable={!disabled}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect={false}
        spellCheck={false}
        autoComplete={purpose}
        textContentType={purpose === 'new-password' ? 'newPassword' : 'password'}
        returnKeyType={returnKeyType}
        placeholder={label}
        placeholderTextColor={theme.colors.muted}
        accessibilityLabel={label}
        style={styles.input}
      />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}
        onPress={() => setVisible((v) => !v)}
        hitSlop={8}
        style={styles.toggle}
      >
        <Icon size={20} color={theme.colors.muted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  field: (error: boolean, focused: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderColor: error
      ? theme.colors.dangerText
      : focused
        ? theme.colors.accentText
        : theme.colors.border,
    backgroundColor: theme.colors.surface,
    paddingLeft: theme.space(4),
    minHeight: 52,
  }),
  input: {
    flex: 1,
    minHeight: 50,
    color: theme.colors.text,
    ...theme.typography.body,
    // The container shows focus with its border; the browser's inner outline would double it.
    ...(Platform.OS === 'web' ? { outlineStyle: 'solid' as const, outlineWidth: 0 } : null),
  },
  toggle: {
    width: theme.layout.minTapTarget,
    height: theme.layout.minTapTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
