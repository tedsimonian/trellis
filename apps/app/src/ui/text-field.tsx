import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { textStyle, useScheme, useThemed } from './theme';
import { SearchIcon } from './icons';

const SEARCH_ICON_SIZE = tokens.icon.size.md;

const SEARCH_FIELD_INSET = tokens.space.md + SEARCH_ICON_SIZE + tokens.space.xs;

const COUNTER_ALIGN = 'right' as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    counter: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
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

function Entry({
  input,
  searching,
}: {
  readonly input: TextInputProps;
  readonly searching: boolean;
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
      style={[styles.field, searching && styles.fieldSearching, focused && styles.focused]}
    />
  );
}

export function TextField({
  label,
  labelled = true,
  labelLines = null,
  value,
  onChange,
  onSubmit,
  returnKeyType = 'search',
  cap = null,
  verbatim = false,
  counted = null,
  searchPlaceholder = null,
}: {
  readonly label: string;
  readonly labelled?: boolean;
  readonly labelLines?: readonly { readonly text: string; readonly marked: boolean }[] | null;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly onSubmit: () => void;
  readonly returnKeyType?: 'search' | 'done';
  readonly cap?: number | null;
  readonly verbatim?: boolean;
  readonly counted?: string | null;
  readonly searchPlaceholder?: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View>
      {labelled ? <FieldLabel label={label} labelLines={labelLines} /> : null}
      <View style={styles.box}>
        <Entry
          input={{
            accessibilityLabel: label,
            autoCapitalize: verbatim ? 'none' : 'words',
            autoComplete: verbatim ? 'off' : undefined,
            autoCorrect: false,
            maxLength: cap ?? undefined,
            onChangeText: onChange,
            onSubmitEditing: onSubmit,
            placeholder: searchPlaceholder ?? undefined,
            placeholderTextColor: color('text.muted', scheme),
            returnKeyType,
            spellCheck: verbatim ? false : undefined,
            value,
          }}
          searching={searchPlaceholder !== null}
        />
        {searchPlaceholder === null ? null : <SearchMark />}
      </View>
      {counted === null ? null : <Text style={styles.counter}>{counted}</Text>}
    </View>
  );
}
