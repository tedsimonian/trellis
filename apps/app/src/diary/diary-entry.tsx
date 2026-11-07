import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { useTextScale } from '../layout/use-width';
import { dayOfMonth, longDate, shortWeekdayName } from '../model/calendar';
import { FROST_WORD } from '../day/copy';
import { markFreezing } from '../day/frost';
import { CHANGE_ANSWER, CHANGED_LABEL, TODAY_LABEL } from './copy';
import type { DiaryItem } from './book';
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
      marginLeft: -tokens.space.md,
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
    },
    marginDay: {
      ...textStyle('displaySmall'),
      color: color('text.primary', scheme),
    },
    marginWeekday: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    item: {
      paddingBottom: tokens.space.xs,
    },
    place: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingBottom: tokens.space['2xs'],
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

function ItemView({
  item,
  onChange,
}: {
  readonly item: DiaryItem;
  readonly onChange: (taskId: string) => void;
}): React.JSX.Element {
  const { entry, changed } = item;
  const taskToChange = entry.taskToChange;
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.item}>
      {entry.badge === null ? null : (
        <View style={styles.first}>
          <LeafIcon color={color('status.growth.ink', scheme)} size={BADGE_GLYPH_SIZE} />
          <Text style={styles.firstLabel}>{entry.badge}</Text>
        </View>
      )}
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
  );
}

export function DiaryDayRow({
  date,
  showDate,
  place,
  items,
  onChange,
}: {
  readonly date: CalendarDay;
  readonly showDate: boolean;
  readonly place: string | null;
  readonly items: readonly DiaryItem[];
  readonly onChange: (taskId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const minWidth = DIARY_DATE_MARGIN_WIDTH * useTextScale();
  return (
    <View style={styles.entry}>
      <View style={[styles.margin, { minWidth }]}>
        {showDate ? (
          <>
            <Text style={styles.marginDay}>{dayOfMonth(date)}</Text>
            <Text style={styles.marginWeekday}>{shortWeekdayName(date)}</Text>
          </>
        ) : null}
      </View>
      <View style={styles.entryBody}>
        {place === null ? null : <Text style={styles.place}>{place}</Text>}
        {items.map((item) => (
          <ItemView item={item} key={item.entry.id} onChange={onChange} />
        ))}
      </View>
    </View>
  );
}

export function DiaryTodayMark({
  date,
  onLayout,
}: {
  readonly date: CalendarDay;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View onLayout={onLayout} style={styles.today}>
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
