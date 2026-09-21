import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from './theme';
import { MinusIcon, PlusIcon } from './icons';
import { Pressable } from './pressable';

const TARGET_SIZE = tokens.touch.control;

const TARGET_GLYPH_SIZE = tokens.icon.size.md;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    field: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    noun: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    target: {
      alignItems: 'center',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      height: TARGET_SIZE,
      justifyContent: 'center',
      width: TARGET_SIZE,
    },
    targetDisabled: {
      backgroundColor: color('bg.sunken', scheme),
    },
    targetPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    value: {
      flexBasis: 0,
      flexGrow: 1,
      flexShrink: 1,
    },
    valueNumber: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      textAlign: 'center',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function StepTarget({
  glyph: Glyph,
  label,
  disabled = false,
  onPress,
}: {
  readonly glyph: typeof PlusIcon;
  readonly label: string;
  readonly disabled?: boolean;
  readonly onPress: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const ink = color(disabled ? 'text.disabled' : 'action.secondaryLabel', scheme);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.target,
        pressed && styles.targetPressed,
        disabled && styles.targetDisabled,
      ]}
    >
      <Glyph color={ink} size={TARGET_GLYPH_SIZE} />
    </Pressable>
  );
}

// On Android a role is announced only on a node that is itself an accessibility element, so marking this row `adjustable` would swallow both targets into it.
export function CountedField({
  value,
  noun,
  fewerLabel,
  moreLabel,
  fewerDisabled,
  moreDisabled = false,
  onFewer,
  onMore,
}: {
  readonly value: number;
  readonly noun: string;
  readonly fewerLabel: string;
  readonly moreLabel: string;
  readonly fewerDisabled: boolean;
  readonly moreDisabled?: boolean;
  readonly onFewer: () => void;
  readonly onMore: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.field}>
      <StepTarget disabled={fewerDisabled} glyph={MinusIcon} label={fewerLabel} onPress={onFewer} />
      <View
        accessibilityLabel={`${String(value)} ${noun}`}
        accessibilityLiveRegion="polite"
        accessible
        style={styles.value}
      >
        <Text style={styles.valueNumber}>{String(value)}</Text>
        <Text style={styles.noun}>{noun}</Text>
      </View>
      <StepTarget disabled={moreDisabled} glyph={PlusIcon} label={moreLabel} onPress={onMore} />
    </View>
  );
}
