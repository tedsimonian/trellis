import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { FlatList, StyleSheet, Text } from 'react-native';

import type { CompletionPicker, PickerRow } from '../day/completion';
import { CLOSE_WITHOUT_ANSWERING } from '../day/copy';
import { textStyle, useThemed } from '../theme';
import { SheetHead, SheetSurface } from './sheet';
import { Pressable } from './pressable';

/**
 * The list of days a late completion may be filed on.
 *
 * **A list, not a calendar.** A wheel or a month grid is a precision instrument
 * for a question that only needs which day this week, and neither is usable with
 * wet hands. The platform picker also cannot be bounded to a range on Android
 * without a custom dialog, presents a wheel on one platform and a grid on the
 * other, and has nowhere to put the sentence that explains where the list stops.
 *
 * One row a day at the system's control height, most recent first, and the last
 * row states the boundary rather than hiding it. Nothing here is a badge and
 * nothing implies the gardener was late: the rows are days, and a day is a fact.
 *
 * The heading names the job by its own verb, "Which day did you pot it on?",
 * because a list of days is all there is left on the screen to say which job is
 * being filed. It arrives written, on the picker, so this sheet holds no copy of
 * its own; `COMPLETION_VERB_BY_FAMILY` in `../day/copy` is where the verbs are.
 *
 * That question and the sentence that says where the list stops are drawn by
 * `SheetHead`, which is the head every sheet asking one question off a list
 * takes: `scenario-late-completion.html` is the card it is drawn from, and the
 * settings sheet takes the same head from the same card. What stays here is the
 * row, which is this sheet's own and is drawn by neither of the others: a day
 * and its date, a hairline under every one of them, and no mark on any, because
 * nothing in this list is a standing answer.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The list is capped at `COMPLETION_BACKSTOP_DAYS` in `day/completion.ts`,
    // a fortnight of rows, so it is short by construction, and it still shrinks
    // rather than running off the bottom of a small screen.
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

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** One day, at the system's control height so a gloved hand can hit it. */
function DayRow({
  row,
  onPick,
}: {
  readonly row: PickerRow;
  readonly onPick: (date: string) => void;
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
 * The sheet, over whatever surface asked for it.
 *
 * @param props.picker - The bounded list and the sentence that explains it.
 * @param props.onPick - What choosing a day does.
 * @param props.onDismiss - Closing without answering, which changes nothing.
 */
export function DayPickerSheet({
  picker,
  onPick,
  onDismiss,
}: {
  readonly picker: CompletionPicker;
  readonly onPick: (date: string) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <SheetSurface dismissLabel={CLOSE_WITHOUT_ANSWERING} onDismiss={onDismiss}>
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
