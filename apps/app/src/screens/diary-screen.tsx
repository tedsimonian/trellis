import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import type { DiaryChrome, DiaryRow, StripMonth } from '../diary/book';
import { DIARY_TITLE, openMonthLabel, seasonProgressLine } from '../diary/copy';
import { useDiary } from '../diary/use-diary';
import type { Notice } from '../notice';
import { textStyle, useThemed } from '../theme';
import { ContentBlock } from '../ui/block';
import {
  DiaryChapter,
  DiaryEntryRow,
  DiaryFailureRow,
  DiaryQuietLine,
  DiaryTodayMark,
} from '../ui/diary-entry';
import { Pressable } from '../ui/pressable';
import { useTabBottomInset } from '../ui/screen-edges';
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
    //
    // `.appbar` is `padding: 4px var(--gutter) 8px`, which is the 2xs step over
    // the gutter over the xs step, and it is the same three sides `AppBar` and
    // the You screen's own head already take. This drew the sm step on top,
    // which put the title 8dp below where the drawing puts it on both palettes;
    // measured by the comparison register on 2026-08-14. The gap between the
    // title and the line under it is none at all, for the same reason: the two
    // are one block in `.appbar`, each set at the leading its own type step
    // states, and a step under them held the line 4dp below where the drawing
    // puts it.
    bar: {
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // The one block the book is drawn in: the bar, the month strip and the lane
    // all take the same left edge and the same width. The strip stays six equal
    // shares of the block rather than of the panel, and the date lane stays
    // beside the entry it dates rather than a screen of canvas away from it.
    block: {
      flex: 1,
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
    //
    // `.months` in `ds-shared.css` is `padding: 4px var(--gutter) 8px`, so the
    // three sides are not one step: the strip sits closer to the bar above it
    // than to the book below it. The top step was missing until 2026-08-13,
    // which pushed the strip up against the line the bar ends on.
    strip: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // One chip. A share of the strip rather than its own width, so the row is
    // always six equal shares of the block whatever the months are called.
    stripChip: {
      borderRadius: tokens.radius.xs,
      flexBasis: 0,
      flexGrow: 1,
      paddingVertical: tokens.space['2xs'],
    },
    stripChipCurrent: {
      backgroundColor: color('action.primaryFill', scheme),
    },
    stripMonth: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    stripMonthCurrent: {
      color: color('action.primaryLabel', scheme),
    },
    // The year, on a line of its own under the month, and drawn only where the
    // strip spans more than one. The elided form is what fits: a chip is 29dp
    // at the 360dp floor once the strip holds eight months, and `Aug '26` is
    // 49.65dp of that where `'26` alone is 19.29dp against the narrowest month's
    // 24.57dp, so the year line can never be what decides how wide a chip is.
    //
    // It is the same stack the lane below draws in its own date margin, which is
    // why the year is elided rather than bare: `26` under a month reads as the
    // twenty-sixth of it, and that is exactly what the margin's own numeral is.
    stripYear: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      textAlign: 'center',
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

/** The lines of words a chip is drawn with, which is the month and its year. */
const CHIP_LINES_WITH_YEAR = 2;

/** The same chip on a strip that stays inside one year, which is most of them. */
const CHIP_LINES_WITHOUT_YEAR = 1;

/**
 * How far past its own ink a chip reaches, up and down and never sideways.
 *
 * `foundations-space-shape.html` is explicit that `touch.min` is the pressable
 * area rather than the drawn control, and the season ring in `ui/icons.tsx` is
 * the precedent: the drawing stays where the design system puts it and the
 * target is extended around it. The chip is drawn at its own two `space['2xs']`
 * steps over however many lines of `labelSmall` it carries, so that is what the
 * floor is measured against.
 *
 * The reach is vertical alone, because the chips sit shoulder to shoulder in one
 * row: horizontal reach would put each chip's target over its neighbour's, and a
 * press landing on the month beside the one the gardener aimed at is worse than
 * a target that is exactly as wide as it looks.
 *
 * @param lines - How many lines of words the chip carries.
 * @returns The reach in each vertical direction.
 */
function chipReach(lines: number): number {
  const drawn = tokens.space['2xs'] * 2 + tokens.type.scale.labelSmall.lineHeight * lines;
  return Math.max(tokens.touch.min - drawn, 0) / 2;
}

/** One month of the strip, which opens its own chapter in the book. */
function MonthChip({
  month,
  onOpen,
}: {
  readonly month: StripMonth;
  readonly onOpen: (key: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const reach = chipReach(month.year === null ? CHIP_LINES_WITHOUT_YEAR : CHIP_LINES_WITH_YEAR);
  return (
    <Pressable
      accessibilityLabel={openMonthLabel(month.name)}
      accessibilityRole="button"
      hitSlop={{ top: reach, bottom: reach }}
      onPress={() => {
        onOpen(month.key);
      }}
      style={[styles.stripChip, month.current && styles.stripChipCurrent]}
    >
      <Text style={[styles.stripMonth, month.current && styles.stripMonthCurrent]}>
        {month.label}
      </Text>
      {month.year === null ? null : (
        <Text style={[styles.stripYear, month.current && styles.stripMonthCurrent]}>
          {month.year}
        </Text>
      )}
    </Pressable>
  );
}

/**
 * Where in the season this is. The current month is marked in ink, never in colour.
 *
 * **Still an indicator rather than a filter.** A chip opens its own month in the
 * one book rather than narrowing the book to it, which is the rule this lane is
 * built on: the whole garden, filed by date, and nothing that turns one book
 * into several.
 */
function MonthStrip({
  months,
  onOpen,
}: {
  readonly months: readonly StripMonth[];
  readonly onOpen: (key: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.strip}>
      {months.map((month) => (
        <MonthChip key={month.key} month={month} onOpen={onOpen} />
      ))}
    </View>
  );
}

/** The two rows that carry a dated entry: an ordinary record, and the second voice. */
type DatedRow = Extract<DiaryRow, { readonly kind: 'entry' | 'failure' }>;

/**
 * One dated entry, in whichever voice the book wrote it in.
 *
 * Split from `LaneRow` because these two are one thing drawn twice rather than
 * two rows: the same entry, the same place in the lane, and a headline in the
 * late ink where the product changed a rule off the back of it.
 */
function DatedLaneRow({ row }: { readonly row: DatedRow }): React.JSX.Element {
  if (row.kind === 'failure') return <DiaryFailureRow entry={row.entry} />;
  return <DiaryEntryRow entry={row.entry} />;
}

/**
 * One row of the lane, whichever of the five it is.
 *
 * @param props.row - The row.
 * @param props.onMeasured - Where a chapter heading came to rest, so a chip on
 *   the strip has somewhere to scroll to. Every other row is measured by nobody.
 */
function LaneRow({
  row,
  onMeasured,
}: {
  readonly row: DiaryRow;
  readonly onMeasured: (key: string, y: number) => void;
}): React.JSX.Element {
  if (row.kind === 'chapter') {
    return (
      <DiaryChapter
        count={row.count}
        name={row.name}
        onLayout={(event: LayoutChangeEvent) => {
          onMeasured(row.key, event.nativeEvent.layout.y);
        }}
      />
    );
  }
  if (row.kind === 'today') return <DiaryTodayMark date={row.date} />;
  if (row.kind === 'quiet') return <DiaryQuietLine sentence={row.sentence} />;
  return <DatedLaneRow row={row} />;
}

/**
 * A stable key for a row, so the lane does not remount as entries arrive.
 *
 * A record and a failure share one key space, because they are the same entry
 * drawn two ways: a job that turns out to have failed keeps its place in the
 * lane rather than remounting as a new row.
 */
function keyOf(row: DiaryRow, index: number): string {
  if (row.kind === 'chapter') return `chapter-${row.key}`;
  if (row.kind === 'today') return 'today';
  return row.kind === 'quiet' ? `quiet-${index}` : `entry-${row.entry.id}`;
}

/**
 * Draws the whole book.
 *
 * @param props.chrome - The title's own line and the strip, both known already.
 * @param props.rows - The lane, or null while device storage is being read.
 * @param props.notice - What the app could not check, or null.
 * @param props.today - Today, which the freshness band names its day against.
 * @param props.onRetry - What the failed state's one action does.
 */
function BookView({
  chrome,
  rows,
  notice,
  today,
  onRetry,
}: {
  readonly chrome: DiaryChrome;
  readonly rows: readonly DiaryRow[] | null;
  readonly notice: Notice | null;
  readonly today: string;
  readonly onRetry: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const lane = useRef<ScrollView>(null);
  // Where each chapter heading came to rest inside the lane. The lane's own
  // content has no padding at the top, so a child's own `y` is the offset to
  // scroll to rather than a figure anything has to be added to.
  const headings = useRef(new Map<string, number>());
  const openMonth = (key: string): void => {
    const y = headings.current.get(key);
    // Nothing to scroll to while device storage is still being read, which is
    // the one frame the skeleton stands in for.
    if (y === undefined) return;
    lane.current?.scrollTo({ y, animated: true });
  };
  const measured = (key: string, y: number): void => {
    headings.current.set(key, y);
  };
  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <Text style={styles.title}>{DIARY_TITLE}</Text>
          <Text style={styles.meta}>{seasonProgressLine(chrome.daysLeft)}</Text>
        </View>
        <MonthStrip months={chrome.strip} onOpen={openMonth} />
        {notice === null ? null : (
          <View style={styles.notice}>
            <NoticeStrip notice={notice} onRetry={onRetry} today={today} />
          </View>
        )}
        <ScrollView contentContainerStyle={styles.lane} ref={lane}>
          {rows === null ? (
            <DiarySkeleton />
          ) : (
            rows.map((row, index) => (
              <LaneRow key={keyOf(row, index)} onMeasured={measured} row={row} />
            ))
          )}
        </ScrollView>
      </ContentBlock>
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
    <BookView
      chrome={diary.chrome}
      notice={diary.notice}
      onRetry={diary.retry}
      rows={diary.rows}
      today={diary.today}
    />
  );
}
