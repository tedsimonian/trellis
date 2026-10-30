import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { nearDayName } from '../model/calendar';
import { GO_TO_GARDEN, REST_SENTENCE, filedOnLine, finishedSentence } from '../day/copy';
import type { NextThing } from '../day/day';
import type { Season } from '../model/season';
import type { Removal } from '../model/what-goes';
import { askOn, noticeOn, type DayRow, type DayScreen, type Stage } from '../day/state';
import { confirmationOf } from '../day/confirmation';
import { useAnswering } from '../day/use-answering';
import { useDay, type DayHandle } from '../day/use-day';
import { useRestNotice } from '../garden/use-rest-notice';
import { gardenOf } from '../garden/garden';
import { planYearCall, type PlanYearCall } from '../garden/plan-this-year';
import { setupCall, type SetupCall } from '../garden/setup';
import { SetupCard } from '../garden/setup-card';
import { useSeasonSheet } from '../season/use-sheet';
import { usePlanMoved } from '../day/use-plan-moved';
import { useRestOffered } from '../day/use-rest-offered';
import { useAwayCheckIn } from '../garden/use-check-in';
import { useRestAskAnswers, type RestAskAnswers } from '../garden/use-rest-ask';
import { RestAskCard } from '../garden/rest-ask-card';
import { AwayCheckInScreen } from './check-in-screen';
import { textStyle, useThemed } from '../ui/theme';
import type { SeasonSheet } from '../season/sheet';
import { ContentBlock } from '../ui/block';
import { ChoiceButton } from '../ui/controls';
import { DateHeader } from '../day/date-header';
import { DayCount } from '../day/day-count';
import { AnsweredTaskRow, ClosedTaskRow } from '../day/day-rows';
import { DayPickerSheet } from '../day/day-picker';
import { SeasonSheetView } from '../season/season-sheet';
import { useTabBottomInset } from '../ui/screen-edges';
import { Statement } from '../message/statements';
import { NoticeStrip } from '../garden/notice-strip';
import { AnswerBar } from '../day/answer-bar';
import { TaskCard } from '../day/task-card';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    closedSowings: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    footer: {
      gap: tokens.touch.gap,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    list: {
      gap: tokens.space.sm,
      paddingBottom: tokens.space.lg,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    open: {
      gap: tokens.space.md,
      paddingBottom: tokens.space.sm,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    stage: {
      alignItems: 'center',
      flexGrow: 1,
      gap: tokens.space.md,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space.lg,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function StatementView({
  stage,
  next,
  filed,
  restReason,
  closedSowings,
  today,
}: {
  readonly stage: Exclude<Stage, { readonly kind: 'working' }>;
  readonly next: NextThing | null;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
  readonly restReason: string | null;
  readonly closedSowings: string | null;
}): React.JSX.Element {
  if (stage.kind === 'finished') {
    return (
      <Statement
        detail={withClosedSowings(
          filed === null ? null : filedOnLine(nearDayName(filed, today)),
          closedSowings,
        )}
        next={next}
        sentence={finishedSentence(stage.heldBack)}
        today={today}
      />
    );
  }
  return (
    <Statement
      detail={withClosedSowings(restReason, closedSowings)}
      next={next}
      sentence={REST_SENTENCE}
      today={today}
    />
  );
}

function withClosedSowings(detail: string | null, closedSowings: string | null): string | null {
  const lines = [detail, closedSowings].filter((line): line is string => line !== null);
  return lines.length === 0 ? null : lines.join(' ');
}

interface OpenTaskProps {
  readonly task: Task;
  readonly at: Date;
  readonly today: CalendarDay;
  readonly season: Season;
  readonly units: UnitPreferences;
  readonly onOpenTask: (taskId: string) => void;
  readonly onFiled: (filed: CalendarDay | null) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly onMovePlant: (taskId: string) => void;
}

function OpenTask({
  task,
  at,
  today,
  season,
  units,
  onOpenTask,
  onFiled,
  onTakeOut,
  onMovePlant,
}: OpenTaskProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const confirmation = confirmationOf(task, season, units, today);
  const answering = useAnswering(task, at, today, onFiled, confirmation);

  return (
    <View style={styles.open}>
      <TaskCard
        at={at}
        onPress={() => {
          onOpenTask(task.id);
        }}
        surface="day"
        task={task}
        units={units}
      />
      <AnswerBar
        answering={answering}
        confirmation={confirmation}
        onMovePlant={onMovePlant}
        onTakeOut={onTakeOut}
        season={season}
        task={task}
      />
      {answering.picker === null ? null : (
        <DayPickerSheet
          onDismiss={answering.dismissPicker}
          onPick={(date) => {
            answering.answerWhen({ kind: 'picked', date });
          }}
          picker={answering.picker}
        />
      )}
    </View>
  );
}

function openTaskOf(rows: readonly DayRow[], first: Task, chosen: string | null): Task {
  return rows.find((row) => row.answer === null && row.task.id === chosen)?.task ?? first;
}

function DayList({
  rows,
  open,
  onChoose,
  ...opened
}: Omit<OpenTaskProps, 'task'> & {
  readonly rows: readonly DayRow[];
  readonly open: Task;
  readonly onChoose: (taskId: string) => void;
}): React.JSX.Element {
  return (
    <>
      {rows.map(({ task, answer }) => {
        if (answer !== null) return <AnsweredTaskRow answer={answer} key={task.id} task={task} />;
        if (task.id === open.id) return <OpenTask key={task.id} task={task} {...opened} />;
        return (
          <ClosedTaskRow
            at={opened.at}
            key={task.id}
            onOpen={() => {
              onChoose(task.id);
            }}
            task={task}
          />
        );
      })}
    </>
  );
}

interface SetupCards {
  readonly setup: SetupCall | null;
  readonly planYear: PlanYearCall | null;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onPlanYear: (spaceId: string) => void;
}

interface DayViewProps {
  readonly screen: DayScreen;
  readonly day: DayHandle;
  readonly sheet: SeasonSheet | null;
  readonly units: UnitPreferences;
  readonly cards: SetupCards;
  readonly onOpenGarden: () => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly askAnswers: RestAskAnswers;
  readonly onMovePlant: (taskId: string) => void;
}

function SetupCardsView({
  setup,
  planYear,
  onOpenSetup,
  onPlanYear,
}: SetupCards): React.JSX.Element {
  return (
    <>
      {setup === null ? null : <SetupCard onOpenSetup={onOpenSetup} setup={setup} />}
      {planYear === null ? null : <SetupCard onOpenSetup={onPlanYear} setup={planYear} />}
    </>
  );
}

function DayNotice({
  screen,
  day,
  askAnswers,
  cards,
}: Pick<DayViewProps, 'screen' | 'day' | 'askAnswers' | 'cards'>): React.JSX.Element {
  const ask = screen.ask;
  return (
    <>
      {screen.notice === null ? null : (
        <NoticeStrip notice={screen.notice} onRetry={day.retry} today={day.today} />
      )}
      {ask === null ? null : (
        <RestAskCard
          ask={ask}
          onNo={() => {
            askAnswers.no(ask);
          }}
          onYes={() => {
            askAnswers.yes(ask);
          }}
        />
      )}
      <SetupCardsView {...cards} />
    </>
  );
}

function SeasonSlot({
  open,
  sheet,
  at,
  units,
  onDismiss,
}: {
  readonly open: boolean;
  readonly sheet: SeasonSheet | null;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onDismiss: () => void;
}): React.JSX.Element | null {
  if (!open || sheet === null) return null;
  return <SeasonSheetView at={at} onDismiss={onDismiss} sheet={sheet} units={units} />;
}

function StillDay({
  screen,
  stage,
  notice,
  filed,
  today,
  onOpenGarden,
}: {
  readonly screen: DayScreen;
  readonly stage: Exclude<Stage, { readonly kind: 'working' }>;
  readonly notice: React.JSX.Element;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
  readonly onOpenGarden: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <View style={styles.stage}>
        {notice}
        <StatementView
          closedSowings={screen.closedSowings}
          filed={filed}
          next={screen.next}
          restReason={screen.restReason}
          stage={stage}
          today={today}
        />
      </View>
      {stage.kind === 'rest' ? (
        <View style={styles.footer}>
          <ChoiceButton label={GO_TO_GARDEN} onPress={onOpenGarden} />
        </View>
      ) : null}
    </>
  );
}

function DayView({
  screen,
  day,
  sheet,
  units,
  cards,
  onOpenGarden,
  onOpenTask,
  onTakeOut,
  askAnswers,
  onMovePlant,
}: DayViewProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [filed, setFiled] = useState<CalendarDay | null>(null);
  const stage = screen.stage;
  const notice = <DayNotice askAnswers={askAnswers} cards={cards} day={day} screen={screen} />;

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <DateHeader
          date={screen.date}
          onOpenSeason={() => {
            setSeasonOpen(true);
          }}
          units={units}
          weather={screen.weather}
        />
        <DayCount label={screen.countLine} />
        {stage.kind === 'working' ? (
          <ScrollView contentContainerStyle={styles.list}>
            {notice}
            {screen.closedSowings === null ? null : (
              <Text style={styles.closedSowings}>{screen.closedSowings}</Text>
            )}
            <DayList
              at={screen.at}
              onChoose={setChosen}
              onFiled={setFiled}
              onMovePlant={onMovePlant}
              onOpenTask={onOpenTask}
              onTakeOut={onTakeOut}
              open={openTaskOf(stage.rows, stage.first, chosen)}
              rows={stage.rows}
              season={day.season}
              today={day.today}
              units={units}
            />
          </ScrollView>
        ) : (
          <StillDay
            filed={filed}
            notice={notice}
            onOpenGarden={onOpenGarden}
            screen={screen}
            stage={stage}
            today={day.today}
          />
        )}
      </ContentBlock>
      <SeasonSlot
        at={screen.at}
        onDismiss={() => {
          setSeasonOpen(false);
        }}
        open={seasonOpen}
        sheet={sheet}
        units={units}
      />
    </View>
  );
}

function TasksDay({
  day,
  units,
  onResume,
  showing,
  ...waysOut
}: Parameters<typeof TasksScreen>[0] & { readonly day: DayHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const sheet = useSeasonSheet(units);
  const screen = day.screen;
  const askAnswers = useRestAskAnswers(onResume);
  usePlanMoved(noticeOn(screen), day.today, showing);
  useRestOffered(askOn(screen), day.today, showing);

  if (screen === null) return <View style={styles.page} />;

  return (
    <DayView
      {...waysOut}
      askAnswers={askAnswers}
      day={day}
      key={screen.date}
      cards={{
        setup: setupCall(gardenOf(day.season), units),
        planYear: planYearCall(gardenOf(day.season), day.today),
        onOpenSetup: waysOut.onOpenSetup,
        onPlanYear: waysOut.onPlanYear,
      }}
      screen={screen}
      sheet={sheet}
      units={units}
    />
  );
}

export function TasksScreen(props: {
  readonly units: UnitPreferences;
  readonly onOpenGarden: () => void;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onPlanYear: (spaceId: string) => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onResume: (spaceId: string) => void;
  readonly onMovePlant: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly showing: boolean;
}): React.JSX.Element {
  const day = useDay(props.units, useRestNotice());
  const checkIn = useAwayCheckIn(day);
  if (checkIn !== null) {
    return <AwayCheckInScreen checkIn={checkIn} onDone={day.finishCheckIn} />;
  }
  return <TasksDay day={day} {...props} />;
}
