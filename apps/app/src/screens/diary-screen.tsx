import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { DiaryChrome, DiaryRow, StripMonth } from '../diary/book';
import { DIARY_TITLE, seasonProgressLine } from '../diary/copy';
import { useDiary } from '../diary/use-diary';
import type { Notice } from '../notice';
import { textStyle, useThemed } from '../theme';
import { DiaryChapter, DiaryEntryRow, DiaryQuietLine, DiaryTodayMark } from '../ui/diary-entry';
import { DiarySkeleton } from '../ui/skeleton';
import { NoticeStrip } from '../ui/statements';

/**
 * The Diary tab: one book for the whole garden, filed by date.
 *
 * **Never by bed and never by pot.** A tomato moves from a kitchen sill to a
 * porch step to a raised bed over one season, and a diary filed by place would
 * break that plant's year into three books. So there is no per-plant view here,
 * no per-bed filter and no control of any kind that would turn one book into
 * several: the place is a line under each note and nothing more. The month strip
 * across the top says where in the season the gardener is and does not filter
 * either, because scrolling a book by month is not the same as splitting it.
 *
 * The chrome draws immediately and only the rows wait, which is the design
 * system's own rule for this lane: the title and the strip are known before any
 * data arrives, so a skeleton stands in for the entries alone.
 *
 * **Writing a note is not here.** The one place in the product where a gardener
 * would type free text has never been drawn, and it is the one place the voice
 * rules could not be enforced by the system, so it is not a surface to guess at.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The app bar. A title and one line saying what the book covers, which is
    // the whole argument for the screen.
    bar: {
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.sm,
    },
    lane: {
      paddingBottom: tokens.space.xl,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    notice: {
      paddingBottom: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The strip of months the season spans. An indicator, never a filter.
    strip: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    stripMonth: {
      ...textStyle('labelSmall'),
      borderRadius: tokens.radius.xs,
      color: color('text.muted', scheme),
      flexBasis: 0,
      flexGrow: 1,
      paddingVertical: tokens.space['2xs'],
      textAlign: 'center',
    },
    stripMonthCurrent: {
      backgroundColor: color('action.primaryFill', scheme),
      color: color('action.primaryLabel', scheme),
    },
    // The title is `displayMedium`, which is the step the system states for a
    // screen title on a narrative surface and the exact size it draws an app bar
    // title at. It is serif for the same reason the book under it is: this screen
    // says what happened, and nothing on it asks for anything.
    title: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** Where in the season this is. The current month is marked in ink, never in colour. */
function MonthStrip({ months }: { readonly months: readonly StripMonth[] }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.strip}>
      {months.map((month) => (
        <Text
          key={month.key}
          style={[styles.stripMonth, month.current && styles.stripMonthCurrent]}
        >
          {month.label}
        </Text>
      ))}
    </View>
  );
}

/** One row of the lane, whichever of the four it is. */
function LaneRow({ row }: { readonly row: DiaryRow }): React.JSX.Element {
  if (row.kind === 'chapter') return <DiaryChapter count={row.count} name={row.name} />;
  if (row.kind === 'entry') return <DiaryEntryRow entry={row.entry} />;
  if (row.kind === 'today') return <DiaryTodayMark date={row.date} />;
  return <DiaryQuietLine sentence={row.sentence} />;
}

/** A stable key for a row, so the lane does not remount as entries arrive. */
function keyOf(row: DiaryRow, index: number): string {
  if (row.kind === 'chapter') return `chapter-${row.key}`;
  if (row.kind === 'entry') return `entry-${row.entry.id}`;
  if (row.kind === 'today') return 'today';
  return `quiet-${index}`;
}

/**
 * Draws the whole book.
 *
 * @param props.chrome - The title's own line and the strip, both known already.
 * @param props.rows - The lane, or null while device storage is being read.
 * @param props.notice - What the app could not check, or null.
 * @param props.onRetry - What the failed state's one action does.
 */
function BookView({
  chrome,
  rows,
  notice,
  onRetry,
}: {
  readonly chrome: DiaryChrome;
  readonly rows: readonly DiaryRow[] | null;
  readonly notice: Notice | null;
  readonly onRetry: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.page}>
      <View style={styles.bar}>
        <Text style={styles.title}>{DIARY_TITLE}</Text>
        <Text style={styles.meta}>{seasonProgressLine(chrome.weeksIn)}</Text>
      </View>
      <MonthStrip months={chrome.strip} />
      {notice === null ? null : (
        <View style={styles.notice}>
          <NoticeStrip notice={notice} onRetry={onRetry} />
        </View>
      )}
      <ScrollView contentContainerStyle={styles.lane}>
        {rows === null ? (
          <DiarySkeleton />
        ) : (
          rows.map((row, index) => <LaneRow key={keyOf(row, index)} row={row} />)
        )}
      </ScrollView>
    </View>
  );
}

/**
 * The Diary tab.
 *
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 */
export function DiaryScreen({ units }: { readonly units: UnitPreferences }): React.JSX.Element {
  const diary = useDiary(units);
  return (
    <BookView chrome={diary.chrome} notice={diary.notice} onRetry={diary.retry} rows={diary.rows} />
  );
}
