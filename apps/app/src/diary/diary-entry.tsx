import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { dayOfMonth, longDate, shortWeekdayName } from '../model/calendar';
import { FROST_WORD } from '../day/copy';
import { markFreezing } from '../day/frost';
import { CHANGE_ANSWER, CHANGED_LABEL, FIRST_OF_THE_YEAR, TODAY_LABEL } from './copy';
import type { DiaryEntry, DiaryFailureEntry } from './book';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { FrostMarkedText, FrostTag } from '../day/frost-text';
import { QuietButton } from '../ui/controls';
import { LeafIcon } from '../ui/icons';
import { PROSE_MEASURE } from '../ui/prose';

const BADGE_GLYPH_SIZE = tokens.icon.size.sm;

export const DIARY_ROW_GAP = tokens.space.md;

export const DIARY_DATE_MARGIN_WIDTH = tokens.space.xl;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    chapter: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingTop: tokens.space.md,
    },
    chapterCount: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    chapterName: {
      ...textStyle('displaySmall'),
      color: color('text.primary', scheme),
    },
    chapterRule: {
      backgroundColor: color('border.hairline', scheme),
      flexGrow: 1,
      flexShrink: 1,
      height: tokens.border.hairline,
    },
    change: {
      alignSelf: 'flex-start',
      paddingTop: tokens.space['2xs'],
    },
    changed: {
      borderLeftColor: color('status.late.line', scheme),
      borderLeftWidth: tokens.border.heavy,
      marginTop: tokens.space.xs,
      paddingLeft: tokens.space.sm,
    },
    changedLabel: {
      ...textStyle('labelSmall'),
      color: color('status.late.ink', scheme),
    },
    changedRule: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    entry: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: DIARY_ROW_GAP,
      paddingVertical: tokens.space.sm,
    },
    entryBody: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
    },
    entryFrost: {
      alignSelf: 'flex-start',
      paddingTop: tokens.space['2xs'],
    },
    entryHeadline: {
      ...textStyle('displaySmall'),
      color: color('text.primary', scheme),
    },
    entryHeadlineFailed: {
      color: color('status.late.ink', scheme),
    },
    entryNote: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      paddingTop: tokens.space['2xs'],
    },
    first: {
      alignItems: 'center',
      alignSelf: 'flex-start',
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space['2xs'],
    },
    firstLabel: {
      ...textStyle('labelSmall'),
      color: color('status.growth.ink', scheme),
    },
    margin: {
      alignItems: 'flex-end',
      width: DIARY_DATE_MARGIN_WIDTH,
    },
    marginDay: {
      ...textStyle('displaySmall'),
      color: color('text.primary', scheme),
    },
    marginWeekday: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    place: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingTop: tokens.space['2xs'],
    },
    today: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingTop: tokens.space.lg,
    },
    todayDate: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    todayLabel: {
      ...textStyle('label'),
      color: color('text.primary', scheme),
    },
    todayRule: {
      backgroundColor: color('text.primary', scheme),
      flexGrow: 1,
      flexShrink: 1,
      height: tokens.border.meaningful,
    },
    quiet: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.muted', scheme),
      paddingTop: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function DiaryChapter({
  name,
  count,
  onLayout,
}: {
  readonly name: string;
  readonly count: string;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View onLayout={onLayout} style={styles.chapter}>
      <Text style={styles.chapterName}>{name}</Text>
      <View style={styles.chapterRule} />
      <Text style={styles.chapterCount}>{count}</Text>
    </View>
  );
}

function EntryRow({
  entry,
  changed,
  onChange,
}: {
  readonly entry: DiaryEntry;
  readonly changed: string | null;
  readonly onChange: (taskId: string) => void;
}): React.JSX.Element {
  const taskToChange = entry.taskToChange;
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.entry}>
      <View style={styles.margin}>
        <Text style={styles.marginDay}>{dayOfMonth(entry.date)}</Text>
        <Text style={styles.marginWeekday}>{shortWeekdayName(entry.date)}</Text>
      </View>
      <View style={styles.entryBody}>
        {entry.firstOfYear ? (
          <View style={styles.first}>
            <LeafIcon color={color('status.growth.ink', scheme)} size={BADGE_GLYPH_SIZE} />
            <Text style={styles.firstLabel}>{FIRST_OF_THE_YEAR}</Text>
          </View>
        ) : null}
        <Text style={[styles.entryHeadline, changed !== null && styles.entryHeadlineFailed]}>
          {entry.headline}
        </Text>
        <FrostMarkedText runs={markFreezing(entry.note, entry.freezing)} style={styles.entryNote} />
        {entry.freezing.length === 0 ? null : (
          <View style={styles.entryFrost}>
            <FrostTag word={FROST_WORD} />
          </View>
        )}
        {changed === null ? null : (
          <View style={styles.changed}>
            <Text style={styles.changedLabel}>{CHANGED_LABEL}</Text>
            <Text style={styles.changedRule}>{changed}</Text>
          </View>
        )}
        {entry.place === null ? null : <Text style={styles.place}>{entry.place}</Text>}
        {taskToChange === null ? null : (
          <View style={styles.change}>
            <QuietButton
              label={CHANGE_ANSWER}
              onPress={() => {
                onChange(taskToChange);
              }}
            />
          </View>
        )}
      </View>
    </View>
  );
}

export function DiaryEntryRow({
  entry,
  onChange,
}: {
  readonly entry: DiaryEntry;
  readonly onChange: (taskId: string) => void;
}): React.JSX.Element {
  return <EntryRow changed={null} entry={entry} onChange={onChange} />;
}

export function DiaryFailureRow({
  entry,
  onChange,
}: {
  readonly entry: DiaryFailureEntry;
  readonly onChange: (taskId: string) => void;
}): React.JSX.Element {
  return <EntryRow changed={entry.changed} entry={entry} onChange={onChange} />;
}

export function DiaryTodayMark({ date }: { readonly date: CalendarDay }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.today}>
      <Text style={styles.todayLabel}>{TODAY_LABEL}</Text>
      <View style={styles.todayRule} />
      <Text style={styles.todayDate}>{longDate(date)}</Text>
    </View>
  );
}

export function DiaryQuietLine({ sentence }: { readonly sentence: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.quiet}>{sentence}</Text>;
}
