import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { textStyle, useScheme, useThemed } from './theme';

const COUNTER_ALIGN = 'right' as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    counter: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginTop: tokens.space['2xs'],
      textAlign: COUNTER_ALIGN,
    },
    field: {
      ...textStyle('bodyLarge'),
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      color: color('text.primary', scheme),
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.lg,
    },
    // A text field takes input focus in touch mode, so unlike a control there is no `:focus-visible`
    // to separate out and the ring draws on a tap as well.
    focused: {
      boxShadow: [
        {
          blurRadius: 0,
          color: color('focus.halo', scheme),
          offsetX: 0,
          offsetY: 0,
          spreadDistance: tokens.focus.haloWidth,
        },
      ],
      outlineColor: color('focus.ring', scheme),
      outlineOffset: tokens.focus.ringOffset,
      outlineStyle: 'solid',
      outlineWidth: tokens.focus.ringWidth,
    },
    label: {
      ...textStyle('titleSmall'),
      color: color('text.secondary', scheme),
      marginBottom: tokens.space.xs,
    },
    marked: {
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function TextField({
  label,
  labelled = true,
  labelLines = null,
  value,
  onChange,
  onSubmit,
  returnKeyType = 'search',
  cap = null,
  counted = null,
  editable = true,
}: {
  readonly label: string;
  readonly labelled?: boolean;
  readonly labelLines?: readonly { readonly text: string; readonly marked: boolean }[] | null;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly onSubmit: () => void;
  readonly returnKeyType?: 'search' | 'done';
  readonly cap?: number | null;
  readonly counted?: string | null;
  readonly editable?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const [focused, setFocused] = useState(false);
  return (
    <View>
      {labelled ? (
        <Text style={styles.label}>
          {labelLines === null
            ? label
            : labelLines.map((line, index) => (
                <Text key={line.text} style={line.marked ? styles.marked : null}>
                  {index === 0 ? '' : '\n'}
                  {line.text}
                </Text>
              ))}
        </Text>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="words"
        autoCorrect={false}
        editable={editable}
        maxLength={cap ?? undefined}
        onBlur={() => {
          setFocused(false);
        }}
        onChangeText={onChange}
        onFocus={() => {
          setFocused(true);
        }}
        onSubmitEditing={onSubmit}
        placeholderTextColor={color('text.muted', scheme)}
        returnKeyType={returnKeyType}
        style={[styles.field, focused && styles.focused]}
        value={value}
      />
      {counted === null ? null : <Text style={styles.counter}>{counted}</Text>}
    </View>
  );
}
