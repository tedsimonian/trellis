import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, UnitPreferences } from '@trellis/domain';
import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import type { DiaryChrome, DiaryRow, StripMonth } from '../diary/book';
import {
  CHANGE_YOUR_ANSWER,
  CHANGED_TO,
  CHANGED_TO_HINT,
  DIARY_TITLE,
  KEEP_THIS_ANSWER,
  openMonthLabel,
  seasonProgressLine,
} from '../diary/copy';
import { useDiary, type ChangedTo } from '../diary/use-diary';
import type { Notice } from '../model/notice';
import { textStyle, useThemed } from '../ui/theme';
import { ContentBlock } from '../ui/block';
import { DiaryChapter, DiaryDayRow, DiaryQuietLine, DiaryTodayMark } from '../diary/diary-entry';
import { ActionSheet } from '../ui/action-sheet';
import { Pressable } from '../ui/pressable';
import { useTabBottomInset } from '../ui/screen-edges';
import { ScrollEdge, useScrollEdges } from '../ui/scroll-edge';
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
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      minWidth: '100%',
      paddingHorizontal: tokens.layout.screenGutter,
    },
    stripScroll: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexGrow: 0,
      flexShrink: 0,
      paddingBottom: tokens.space.xs,
      paddingTop: tokens.space['2xs'],
    },
    stripChip: {
      borderRadius: tokens.radius.xs,
      flexBasis: 'auto',
      flexGrow: 1,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      minWidth: tokens.touch.min,
      paddingHorizontal: tokens.space.sm,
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

function MonthChip({
  month,
  onOpen,
}: {
  readonly month: StripMonth;
  readonly onOpen: (key: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={openMonthLabel(month.name)}
      accessibilityRole="button"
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
    <ScrollView
      contentContainerStyle={styles.strip}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.stripScroll}
    >
      {months.map((month) => (
        <MonthChip key={month.key} month={month} onOpen={onOpen} />
      ))}
    </ScrollView>
  );
}

function LaneRow({
  row,
  onMeasured,
  onTodayMeasured,
  onChange,
}: {
  readonly row: DiaryRow;
  readonly onMeasured: (key: string, y: number) => void;
  readonly onTodayMeasured: (y: number) => void;
  readonly onChange: (taskId: string) => void;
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
  if (row.kind === 'today') {
    return (
      <DiaryTodayMark
        date={row.date}
        onLayout={(event: LayoutChangeEvent) => {
          onTodayMeasured(event.nativeEvent.layout.y);
        }}
      />
    );
  }
  if (row.kind === 'quiet') return <DiaryQuietLine sentence={row.sentence} />;
  return (
    <DiaryDayRow
      date={row.date}
      items={row.items}
      onChange={onChange}
      place={row.place}
      showDate={row.showDate}
    />
  );
}

const CHANGES: readonly ChangedTo[] = ['not-today', 'declined'];

function ChangeSheet({
  lastDay,
  onPick,
  onDismiss,
}: {
  readonly lastDay: boolean;
  readonly onPick: (to: ChangedTo) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  return (
    <ActionSheet
      actions={CHANGES.map((action) => ({
        action,
        label: CHANGED_TO[action],
        ...(lastDay && action === 'not-today' ? {} : { caption: CHANGED_TO_HINT[action] }),
      }))}
      dismissLabel={KEEP_THIS_ANSWER}
      heading={CHANGE_YOUR_ANSWER}
      onDismiss={onDismiss}
      onPick={onPick}
    />
  );
}

function keyOf(row: DiaryRow, index: number): string {
  if (row.kind === 'chapter') return `chapter-${row.key}`;
  if (row.kind === 'today') return 'today';
  return row.kind === 'quiet' ? `quiet-${index}` : `day-${row.key}`;
}

function BookView({
  chrome,
  rows,
  notice,
  today,
  onRetry,
  onChange,
}: {
  readonly chrome: DiaryChrome;
  readonly rows: readonly DiaryRow[] | null;
  readonly notice: Notice | null;
  readonly today: CalendarDay;
  readonly onRetry: () => void;
  readonly onChange: (taskId: string) => void;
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
  const edges = useScrollEdges();
  const opened = useRef(false);
  const openedAtToday = (y: number): void => {
    if (opened.current) return;
    opened.current = true;
    lane.current?.scrollTo({ y, animated: false });
  };
  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <Text accessibilityRole="header" style={styles.title}>
            {DIARY_TITLE}
          </Text>
          <Text style={styles.meta}>{seasonProgressLine(chrome.daysLeft)}</Text>
        </View>
        <MonthStrip months={chrome.strip} onOpen={openMonth} />
        {notice === null ? null : (
          <View style={styles.notice}>
            <NoticeStrip notice={notice} onRetry={onRetry} today={today} />
          </View>
        )}
        <ScrollEdge shown={edges.above} />
        <ScrollView {...edges.scrollProps} contentContainerStyle={styles.lane} ref={lane}>
          {rows === null ? (
            <DiarySkeleton />
          ) : (
            rows.map((row, index) => (
              <LaneRow
                key={keyOf(row, index)}
                onChange={onChange}
                onMeasured={measured}
                onTodayMeasured={openedAtToday}
                row={row}
              />
            ))
          )}
        </ScrollView>
      </ContentBlock>
    </View>
  );
}

export function DiaryScreen({ units }: { readonly units: UnitPreferences }): React.JSX.Element {
  const diary = useDiary(units);
  const [changing, setChanging] = useState<string | null>(null);
  return (
    <>
      <BookView
        chrome={diary.chrome}
        notice={diary.notice}
        onChange={setChanging}
        onRetry={diary.retry}
        rows={diary.rows}
        today={diary.today}
      />
      {changing === null ? null : (
        <ChangeSheet
          lastDay={diary.isOnLastDay(changing)}
          onDismiss={() => {
            setChanging(null);
          }}
          onPick={(to) => {
            setChanging(null);
            diary.change(changing, to);
          }}
        />
      )}
    </>
  );
}
