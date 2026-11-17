import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { COUNT_NEEDS_ONE } from './copy';
import { textStyle, useScheme, useThemed } from './theme';
import { MinusIcon, PlusIcon } from './icons';
import { Pressable } from './pressable';

const TARGET_SIZE = tokens.touch.control;

const TARGET_GLYPH_SIZE = tokens.icon.size.md;

const COUNT_DIGITS = 4;

const NOT_A_COUNT = 0;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    field: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    fieldFromTop: {
      alignItems: 'flex-start',
    },
    hint: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    noun: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.xs,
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
    entry: {
      ...textStyle('actionTitle'),
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      color: color('text.primary', scheme),
      minHeight: TARGET_SIZE,
      paddingVertical: tokens.space.xs,
      textAlign: 'center',
    },
    entryFocused: {
      outlineColor: color('focus.ring', scheme),
      outlineOffset: tokens.focus.ringOffset,
      outlineStyle: 'solid',
      outlineWidth: tokens.focus.ringWidth,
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

function NumberEntry({
  value,
  label,
  draft,
  onDraft,
  onType,
}: {
  readonly value: number;
  readonly label: string;
  readonly draft: string | null;
  readonly onDraft: (draft: string | null) => void;
  readonly onType: (count: number) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      accessibilityLabel={label}
      inputMode="numeric"
      maxLength={COUNT_DIGITS}
      onBlur={() => {
        setFocused(false);
      }}
      onChangeText={(text) => {
        const digits = text.replace(/\D/g, '');
        const typed = Number.parseInt(digits, 10);
        if (Number.isNaN(typed) || typed === NOT_A_COUNT) {
          onDraft(digits);
          return;
        }
        onDraft(null);
        onType(typed);
      }}
      onFocus={() => {
        setFocused(true);
      }}
      selectTextOnFocus
      style={[styles.entry, focused && styles.entryFocused]}
      value={draft ?? String(value)}
    />
  );
}

/**
 * Draws a count between a fewer target and a more target. The row is not marked `adjustable`: Android announces a role only on a node that is itself an accessibility element, so the row would swallow both targets.
 */
export function CountedField({
  value,
  noun,
  fewerLabel,
  moreLabel,
  fewerDisabled,
  moreDisabled = false,
  onFewer,
  onMore,
  onType = null,
  onBlank = null,
}: {
  readonly value: number;
  readonly noun: string;
  readonly fewerLabel: string;
  readonly moreLabel: string;
  readonly fewerDisabled: boolean;
  readonly moreDisabled?: boolean;
  readonly onFewer: () => void;
  readonly onMore: () => void;
  readonly onType?: ((count: number) => void) | null;
  readonly onBlank?: ((blank: boolean) => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [draft, setDraft] = useState<string | null>(null);
  const draftAs = (next: string | null): void => {
    setDraft(next);
    onBlank?.(next !== null);
  };
  return (
    <View style={[styles.field, onType !== null && styles.fieldFromTop]}>
      <StepTarget
        disabled={fewerDisabled}
        glyph={MinusIcon}
        label={fewerLabel}
        onPress={() => {
          draftAs(null);
          onFewer();
        }}
      />
      {onType === null ? (
        <View
          accessibilityLabel={`${String(value)} ${noun}`}
          accessibilityLiveRegion="polite"
          accessible
          style={styles.value}
        >
          <Text style={styles.valueNumber}>{String(value)}</Text>
          <Text style={styles.noun}>{noun}</Text>
        </View>
      ) : (
        <View style={styles.value}>
          <NumberEntry draft={draft} label={noun} onDraft={draftAs} onType={onType} value={value} />
          <Text style={styles.noun}>{noun}</Text>
          {draft === null ? null : (
            <Text accessibilityLiveRegion="polite" style={styles.hint}>
              {COUNT_NEEDS_ONE}
            </Text>
          )}
        </View>
      )}
      <StepTarget
        disabled={moreDisabled}
        glyph={PlusIcon}
        label={moreLabel}
        onPress={() => {
          draftAs(null);
          onMore();
        }}
      />
    </View>
  );
}
