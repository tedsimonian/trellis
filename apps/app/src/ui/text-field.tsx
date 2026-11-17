import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { textStyle, useScheme, useThemed } from './theme';
import { CrossIcon, SearchIcon } from './icons';
import { Pressable } from './pressable';

const SEARCH_ICON_SIZE = tokens.icon.size.md;

const SEARCH_FIELD_INSET = tokens.space.md + SEARCH_ICON_SIZE + tokens.space.xs;

const CLEAR_ICON_SIZE = tokens.icon.size.sm;

const CLEAR_FIELD_INSET = tokens.touch.min;

const COUNTER_ALIGN = 'right' as const;

const VERBATIM_INPUT = {
  autoCapitalize: 'none',
  autoComplete: 'off',
  spellCheck: false,
} as const satisfies TextInputProps;

const WORDS_INPUT = { autoCapitalize: 'words' } as const satisfies TextInputProps;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    counter: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
      textAlign: COUNTER_ALIGN,
    },
    box: {
      justifyContent: 'center',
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
    fieldSearching: {
      paddingLeft: SEARCH_FIELD_INSET,
    },
    fieldClearable: {
      paddingRight: CLEAR_FIELD_INSET,
    },
    clear: {
      alignItems: 'center',
      bottom: 0,
      justifyContent: 'center',
      position: 'absolute',
      right: 0,
      top: 0,
      width: tokens.touch.min,
    },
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
    searchIcon: {
      left: tokens.space.md,
      position: 'absolute',
    },
    marked: {
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function FieldLabel({
  label,
  labelLines,
}: {
  readonly label: string;
  readonly labelLines: readonly { readonly text: string; readonly marked: boolean }[] | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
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
  );
}

function SearchMark(): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View pointerEvents="none" style={styles.searchIcon}>
      <SearchIcon color={color('text.muted', scheme)} size={SEARCH_ICON_SIZE} />
    </View>
  );
}

function ClearButton({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.clear}
    >
      <CrossIcon color={color('text.muted', scheme)} size={CLEAR_ICON_SIZE} />
    </Pressable>
  );
}

/**
 * Draws the text input with a focus ring while it has focus. A text field takes focus in touch mode, so unlike a control the ring draws on a tap as well.
 */
function Entry({
  input,
  searching,
  clearable,
}: {
  readonly input: TextInputProps;
  readonly searching: boolean;
  readonly clearable: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      {...input}
      onBlur={() => {
        setFocused(false);
      }}
      onFocus={() => {
        setFocused(true);
      }}
      style={[
        styles.field,
        searching && styles.fieldSearching,
        clearable && styles.fieldClearable,
        focused && styles.focused,
      ]}
    />
  );
}

export function TextField({
  label,
  labelled = true,
  labelLines = null,
  value,
  onChange,
  onSubmit = null,
  returnKeyType = 'search',
  cap = null,
  verbatim = false,
  counted = null,
  placeholder = null,
  searching = false,
  clearLabel = null,
  focusAndSelect = false,
}: {
  readonly label: string;
  readonly labelled?: boolean;
  readonly labelLines?: readonly { readonly text: string; readonly marked: boolean }[] | null;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly onSubmit?: (() => void) | null;
  readonly returnKeyType?: 'search' | 'done';
  readonly cap?: number | null;
  readonly verbatim?: boolean;
  readonly counted?: string | null;
  readonly placeholder?: string | null;
  readonly searching?: boolean;
  readonly clearLabel?: string | null;
  readonly focusAndSelect?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View>
      {labelled ? <FieldLabel label={label} labelLines={labelLines} /> : null}
      <View style={styles.box}>
        <Entry
          input={{
            ...(verbatim ? VERBATIM_INPUT : WORDS_INPUT),
            accessibilityLabel: label,
            autoCorrect: false,
            autoFocus: focusAndSelect,
            maxLength: cap ?? undefined,
            onChangeText: onChange,
            onSubmitEditing: onSubmit ?? undefined,
            placeholder: placeholder ?? undefined,
            placeholderTextColor: color('text.muted', scheme),
            returnKeyType,
            selectTextOnFocus: focusAndSelect,
            value,
          }}
          clearable={clearLabel !== null}
          searching={searching}
        />
        {searching ? <SearchMark /> : null}
        {clearLabel === null || value.length === 0 ? null : (
          <ClearButton
            label={clearLabel}
            onPress={() => {
              onChange('');
            }}
          />
        )}
      </View>
      {counted === null ? null : <Text style={styles.counter}>{counted}</Text>}
    </View>
  );
}
