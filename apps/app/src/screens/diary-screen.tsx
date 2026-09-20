import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, UnitPreferences } from '@trellis/domain';
import { useRef } from 'react';
import { ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import type { DiaryChrome, DiaryRow, StripMonth } from '../diary/book';
import { DIARY_TITLE, openMonthLabel, seasonProgressLine } from '../diary/copy';
import { useDiary } from '../diary/use-diary';
import type { Notice } from '../model/notice';
import { textStyle, useThemed } from '../ui/theme';
import { ContentBlock } from '../ui/block';
import {
  DiaryChapter,
  DiaryEntryRow,
  DiaryFailureRow,
  DiaryQuietLine,
  DiaryTodayMark,
} from '../diary/diary-entry';
import { Pressable } from '../ui/pressable';
import { useTabBottomInset } from '../ui/screen-edges';
import { DiarySkeleton } from '../diary/skeleton';
import { NoticeStrip } from '../garden/notice-strip';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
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
    strip: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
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
    stripYear: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    title: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const CHIP_LINES_WITH_YEAR = 2;

const CHIP_LINES_WITHOUT_YEAR = 1;

function chipReach(lines: number): number {
  const drawn = tokens.space['2xs'] * 2 + tokens.type.scale.labelSmall.lineHeight * lines;
  return Math.max(tokens.touch.min - drawn, 0) / 2;
}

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

type DatedRow = Extract<DiaryRow, { readonly kind: 'entry' | 'failure' }>;

function DatedLaneRow({ row }: { readonly row: DatedRow }): React.JSX.Element {
  if (row.kind === 'failure') return <DiaryFailureRow entry={row.entry} />;
  return <DiaryEntryRow entry={row.entry} />;
}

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

function keyOf(row: DiaryRow, index: number): string {
  if (row.kind === 'chapter') return `chapter-${row.key}`;
  if (row.kind === 'today') return 'today';
  return row.kind === 'quiet' ? `quiet-${index}` : `entry-${row.entry.id}`;
}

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
  readonly today: CalendarDay;
  readonly onRetry: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const lane = useRef<ScrollView>(null);
  const headings = useRef(new Map<string, number>());
  const openMonth = (key: string): void => {
    const y = headings.current.get(key);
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
