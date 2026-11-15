import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { textStyle, useScheme, useThemed } from './theme';
import { AlertIcon, CheckIcon, ChevronIcon } from './icons';
import { PICK_ROW_HEADING_INSET, PICK_ROW_INSET } from './pick-row-inset';
import { Pressable } from './pressable';
import { Switch } from './switch';

const SQUARED_CORNER = 0;

const CHEVRON_SIZE = tokens.icon.size.sm;

const TICK_SIZE = tokens.icon.size.md;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      flexGrow: 1,
      flexShrink: 1,
    },
    caption: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    captionDisabled: {
      color: color('text.disabled', scheme),
    },
    captionDue: {
      color: color('status.due.ink', scheme),
    },
    captionLine: {
      alignItems: 'flex-start',
      columnGap: tokens.space['2xs'],
      flexDirection: 'row',
    },
    captionMark: {
      paddingTop: tokens.space['2xs'],
    },
    captionText: {
      flexShrink: 1,
    },
    fact: {
      alignItems: 'baseline',
      flexDirection: 'row',
      flexWrap: 'wrap',
      columnGap: tokens.space.sm,
      justifyContent: 'space-between',
      paddingHorizontal: PICK_ROW_INSET,
      paddingVertical: tokens.space.xs,
      rowGap: tokens.space['2xs'],
    },
    factCaption: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexBasis: '100%',
    },
    factLabel: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    factValue: {
      ...textStyle('bodyMedium'),
      color: color('text.primary', scheme),
      flexShrink: 1,
      textAlign: 'right',
    },
    factValueUnderLabel: {
      textAlign: 'left',
    },
    group: {
      alignSelf: 'stretch',
    },
    groupLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingBottom: tokens.space['2xs'],
      paddingHorizontal: PICK_ROW_HEADING_INSET,
    },
    label: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    labelDanger: {
      color: color('status.late.ink', scheme),
    },
    labelDisabled: {
      color: color('text.disabled', scheme),
    },
    row: {
      alignItems: 'center',
      borderRadius: tokens.radius.sm,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingHorizontal: PICK_ROW_INSET,
      paddingVertical: tokens.space.xs,
    },
    pair: {
      alignItems: 'baseline',
      columnGap: tokens.space.sm,
      flexDirection: 'row',
      flexGrow: 1,
      flexShrink: 1,
      flexWrap: 'wrap',
    },
    rowDivided: {
      borderRadius: SQUARED_CORNER,
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
    },
    rowPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    rowSelected: {
      backgroundColor: color('bg.sunken', scheme),
    },
    value: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexShrink: 1,
      textAlign: 'right',
    },
    valueDisabled: {
      color: color('text.disabled', scheme),
    },
    valueUnderBody: {
      textAlign: 'left',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface PickRowFields {
  readonly label: string;
  readonly caption?: string;
  readonly due?: boolean;
  readonly value?: string;
  readonly hint?: string;
  readonly divided?: boolean;
  readonly selected?: boolean;
  readonly on?: boolean;
  readonly disabled?: boolean;
  readonly danger?: boolean;
}

export type PickRowAct =
  | {
      readonly onPress?: () => void;
      readonly onOpen?: undefined;
    }
  | {
      readonly onOpen: () => void;
      readonly onPress?: undefined;
    };

export type PickRowProps = PickRowFields & PickRowAct;

function accessibleName({ label, value, caption, on }: PickRowProps): string {
  return [label, on === undefined ? value : undefined, caption]
    .filter((part) => part !== undefined)
    .join(', ');
}

function RowMark({
  selected,
  leads,
  disabled,
}: {
  readonly selected: boolean | undefined;
  readonly leads: boolean;
  readonly disabled: boolean;
}): React.JSX.Element | null {
  const scheme = useScheme();
  if (selected !== undefined) {
    return selected ? <CheckIcon color={color('text.primary', scheme)} size={TICK_SIZE} /> : null;
  }
  return leads ? (
    <ChevronIcon
      color={color(disabled ? 'text.disabled' : 'text.muted', scheme)}
      size={CHEVRON_SIZE}
    />
  ) : null;
}

function labelStyle(
  styles: ReturnType<typeof createStyles>,
  danger: boolean | undefined,
  disabled: boolean,
): StyleProp<TextStyle> {
  return [styles.label, danger === true && styles.labelDanger, disabled && styles.labelDisabled];
}

function factStyle(
  styles: ReturnType<typeof createStyles>,
  divided: boolean,
): StyleProp<ViewStyle> {
  return [styles.fact, divided && styles.rowDivided];
}

function FactRow({
  label,
  value,
  caption,
  divided,
}: {
  readonly label: string;
  readonly value: string | undefined;
  readonly caption: string | undefined;
  readonly divided: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [labelTop, setLabelTop] = useState(0);
  const [valueTop, setValueTop] = useState(0);
  const underLabel = valueTop > labelTop;
  return (
    <View accessible style={factStyle(styles, divided)}>
      <Text
        onLayout={(event) => {
          setLabelTop(event.nativeEvent.layout.y);
        }}
        style={styles.factLabel}
      >
        {label}
      </Text>
      {value === undefined ? null : (
        <Text
          onLayout={(event) => {
            setValueTop(event.nativeEvent.layout.y);
          }}
          style={[styles.factValue, underLabel && styles.factValueUnderLabel]}
        >
          {value}
        </Text>
      )}
      {caption === undefined ? null : <Text style={styles.factCaption}>{caption}</Text>}
    </View>
  );
}

function valueStyle(
  styles: ReturnType<typeof createStyles>,
  disabled: boolean,
  underBody: boolean,
): StyleProp<TextStyle> {
  return [styles.value, disabled && styles.valueDisabled, underBody && styles.valueUnderBody];
}

function DueCaption({ caption }: { readonly caption: string }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.captionLine}>
      <View style={styles.captionMark}>
        <AlertIcon color={color('status.due.ink', scheme)} size={tokens.icon.size.sm} />
      </View>
      <Text style={[styles.caption, styles.captionDue, styles.captionText]}>{caption}</Text>
    </View>
  );
}

function PairBody({
  label,
  caption,
  due,
  danger,
  disabled,
  onTop,
}: {
  readonly label: string;
  readonly caption: string | undefined;
  readonly due: boolean | undefined;
  readonly danger: boolean | undefined;
  readonly disabled: boolean;
  readonly onTop: (top: number) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View
      onLayout={(event) => {
        onTop(event.nativeEvent.layout.y);
      }}
      style={styles.body}
    >
      <Text style={labelStyle(styles, danger, disabled)}>{label}</Text>
      {caption === undefined ? null : due === true ? (
        <DueCaption caption={caption} />
      ) : (
        <Text style={[styles.caption, disabled && styles.captionDisabled]}>{caption}</Text>
      )}
    </View>
  );
}

function PickPair({
  label,
  caption,
  due,
  value,
  danger,
  disabled,
}: {
  readonly label: string;
  readonly caption: string | undefined;
  readonly due: boolean | undefined;
  readonly value: string | undefined;
  readonly danger: boolean | undefined;
  readonly disabled: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [bodyTop, setBodyTop] = useState(0);
  const [valueTop, setValueTop] = useState(0);
  return (
    <View style={styles.pair}>
      <PairBody
        caption={caption}
        due={due}
        danger={danger}
        disabled={disabled}
        label={label}
        onTop={setBodyTop}
      />
      {value === undefined ? null : (
        <Text
          onLayout={(event) => {
            setValueTop(event.nativeEvent.layout.y);
          }}
          style={valueStyle(styles, disabled, valueTop > bodyTop)}
        >
          {value}
        </Text>
      )}
    </View>
  );
}

function rowAccessibility(props: PickRowProps) {
  const { hint, selected, on, disabled = false } = props;
  if (on === undefined) {
    return {
      accessibilityHint: hint,
      accessibilityRole: 'button',
      accessibilityState: { selected, disabled },
    } as const;
  }
  return { accessibilityRole: 'switch', accessibilityState: { checked: on, disabled } } as const;
}

function rowBox(
  styles: ReturnType<typeof createStyles>,
  divided: boolean,
  selected: boolean | undefined,
): StyleProp<ViewStyle>[] {
  return [styles.row, divided && styles.rowDivided, selected === true && styles.rowSelected];
}

function RowContent(props: PickRowProps): React.JSX.Element {
  const { label, caption, due, value, onOpen, selected, on, disabled = false, danger } = props;
  return (
    <>
      <PickPair
        caption={caption}
        due={due}
        danger={danger}
        disabled={disabled}
        label={label}
        value={on === undefined ? value : undefined}
      />
      {on === undefined ? null : <Switch disabled={disabled} on={on} />}
      <RowMark disabled={disabled} leads={onOpen !== undefined} selected={selected} />
    </>
  );
}

function ActRow(
  props: PickRowProps & { readonly act: (() => void) | undefined },
): React.JSX.Element {
  const { act, divided = false, selected, disabled = false } = props;
  const styles = useThemed(THEMES);
  const box = rowBox(styles, divided, selected);

  if (act === undefined) {
    return (
      <View style={box}>
        <RowContent {...props} />
      </View>
    );
  }

  return (
    <Pressable
      {...rowAccessibility(props)}
      accessibilityLabel={accessibleName(props)}
      disabled={disabled}
      onPress={act}
      style={({ pressed }) => [...box, pressed && styles.rowPressed]}
    >
      <RowContent {...props} />
    </Pressable>
  );
}

export function PickRow(props: PickRowProps): React.JSX.Element {
  const { label, caption, value, onPress, onOpen, divided = false, selected } = props;
  const act = onOpen ?? onPress;

  if (act === undefined && selected === undefined) {
    return <FactRow caption={caption} divided={divided} label={label} value={value} />;
  }

  return <ActRow {...props} act={act} />;
}

export function PickGroup({
  label,
  rows,
}: {
  readonly label?: string;
  readonly rows: readonly PickRowProps[];
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.group}>
      {label === undefined ? null : (
        <Text accessibilityRole="header" style={styles.groupLabel}>
          {label}
        </Text>
      )}
      {rows.map((row, index) => (
        <PickRow key={row.label} {...row} divided={index > 0} />
      ))}
    </View>
  );
}
