import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { FlatList, StyleSheet, Text } from 'react-native';

import type { CompletionPicker, PickerRow } from './completion';
import { CANCEL } from './copy';
import { textStyle, useThemed } from '../ui/theme';
import { SheetHead, SheetSurface } from '../ui/sheet';
import { Pressable } from '../ui/pressable';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    list: {
      flexShrink: 1,
    },
    row: {
      alignItems: 'baseline',
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.sm,
      justifyContent: 'space-between',
      minHeight: tokens.touch.control,
      paddingVertical: tokens.space.sm,
    },
    rowDetail: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      flexShrink: 1,
      textAlign: 'right',
    },
    rowLabel: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    rowPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function DayRow({
  row,
  onPick,
}: {
  readonly row: PickerRow;
  readonly onPick: (date: CalendarDay) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        onPick(row.date);
      }}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <Text style={styles.rowLabel}>{row.label}</Text>
      <Text style={styles.rowDetail}>{row.detail}</Text>
    </Pressable>
  );
}

/**
 * Offers the days a completion can fall on as a list in a sheet. The platform date picker draws a wheel on iOS and a grid on Android, and on Android cannot be bounded to a range without a custom dialog.
 */
export function DayPickerSheet({
  picker,
  onPick,
  onDismiss,
}: {
  readonly picker: CompletionPicker;
  readonly onPick: (date: CalendarDay) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <SheetSurface dismissLabel={CANCEL} onDismiss={onDismiss}>
      <SheetHead boundary={picker.boundary} heading={picker.question} />
      <FlatList
        data={picker.rows}
        keyExtractor={(row) => row.date}
        renderItem={({ item }) => <DayRow onPick={onPick} row={item} />}
        style={styles.list}
      />
    </SheetSurface>
  );
}
