import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, ReadinessMark, Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { nearDayName } from '../model/calendar';
import {
  GO_TO_GARDEN,
  MORE_FOR_TODAY,
  REST_SENTENCE,
  filedOnLine,
  finishedSentence,
} from '../day/copy';
import type { NextThing } from '../day/day';
import type { Season } from '../model/season';
import type { Removal } from '../model/what-goes';
import { askOn, noticeOn, type DayScreen, type Stage } from '../day/state';
import type { DayRow } from '../day/listing';
import { batchLine } from '../day/batch';
import { confirmationOf } from '../day/confirmation';
import { useAnswering } from '../day/use-answering';
import { useDay, type DayHandle } from '../day/use-day';
import { GardenStrip } from '../garden/garden-strip';
import { gardenStrip } from '../garden/strip';
import { useRestNotice } from '../garden/use-rest-notice';
import { gardenOf } from '../garden/garden';
import { planYearCall, type PlanYearCall } from '../garden/plan-this-year';
import { useSetupCard } from '../day/use-setup-card';
import { PlanterCard } from '../garden/planter-card';
import { planterQuestion, unansweredPlantingIds, type PlanterQuestion } from '../garden/setup';
import { SetupCard } from '../garden/setup-card';
import { useSeasonStore } from '../store/season';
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
    finished: {
      paddingTop: tokens.space.lg,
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

function RestStatement({
  next,
  restReason,
  closedSowings,
  today,
}: {
  readonly next: NextThing | null;
  readonly today: CalendarDay;
  readonly restReason: string | null;
  readonly closedSowings: string | null;
}): React.JSX.Element {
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
        batch={batchLine(task, season)}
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

function openTaskOf(
  rows: readonly DayRow[],
  first: Task | null,
  chosen: string | null,
): Task | null {
  const picked = rows.find((row) => row.answer === null && row.task.id === chosen);
  return picked?.answer === null ? picked.task : first;
}

function DayList({
  rows,
  open,
  onChoose,
  ...opened
}: Omit<OpenTaskProps, 'task'> & {
  readonly rows: readonly DayRow[];
  readonly open: Task | null;
  readonly onChoose: (taskId: string) => void;
}): React.JSX.Element {
  return (
    <>
      {rows.map((row) => {
        if (row.answer !== null) {
          return (
            <AnsweredTaskRow
              answer={row.answer}
              headline={row.headline}
              key={row.id}
              stage={row.stage}
            />
          );
        }
        const { task } = row;
        if (task.id === open?.id) return <OpenTask key={task.id} task={task} {...opened} />;
        return (
          <ClosedTaskRow
            at={opened.at}
            batch={batchLine(task, opened.season)}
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
  readonly planters: PlanterQuestion | null;
  readonly planYear: PlanYearCall | null;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onPlanYear: (spaceId: string) => void;
  readonly onAnswerPlanters: (mark: ReadinessMark) => void;
  readonly onHideSetup: () => void;
}

interface DayViewProps {
  readonly screen: DayScreen;
  readonly day: DayHandle;
  readonly sheet: SeasonSheet | null;
  readonly units: UnitPreferences;
  readonly cards: SetupCards;
  readonly onOpenGarden: () => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly askAnswers: RestAskAnswers;
  readonly onMovePlant: (taskId: string) => void;
}

function SetupCardsView({
  planters,
  planYear,
  onOpenSetup,
  onPlanYear,
  onAnswerPlanters,
  onHideSetup,
}: SetupCards): React.JSX.Element {
  return (
    <>
      {planters === null ? null : (
        <PlanterCard
          onAnswerAll={onAnswerPlanters}
          onHide={onHideSetup}
          onOpenList={onOpenSetup}
          question={planters}
        />
      )}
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
  notice,
  today,
  onOpenGarden,
}: {
  readonly screen: DayScreen;
  readonly notice: React.JSX.Element;
  readonly today: CalendarDay;
  readonly onOpenGarden: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <View style={styles.stage}>
        {notice}
        <RestStatement
          closedSowings={screen.closedSowings}
          next={screen.next}
          restReason={screen.restReason}
          today={today}
        />
      </View>
      <View style={styles.footer}>
        <ChoiceButton label={GO_TO_GARDEN} onPress={onOpenGarden} />
      </View>
    </>
  );
}

function DayEnd({
  screen,
  stage,
  filed,
  today,
  onMore,
}: {
  readonly screen: DayScreen;
  readonly stage: Extract<Stage, { readonly kind: 'list' }>;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
  readonly onMore: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      {stage.moreCount === 0 ? null : <ChoiceButton label={MORE_FOR_TODAY} onPress={onMore} />}
      {stage.first !== null ? null : (
        <View style={styles.finished}>
          <Statement
            detail={filed === null ? null : filedOnLine(nearDayName(filed, today))}
            next={screen.next}
            sentence={finishedSentence(stage.rows.length, stage.allDone, stage.moreCount)}
            today={today}
          />
        </View>
      )}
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
  onOpenPlant,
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
        <GardenStrip onOpenPlant={onOpenPlant} pots={gardenStrip(gardenOf(day.season))} />
        <DayCount label={screen.countLine} />
        {stage.kind === 'list' ? (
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
            <DayEnd
              filed={filed}
              onMore={day.showMore}
              screen={screen}
              stage={stage}
              today={day.today}
            />
          </ScrollView>
        ) : (
          <StillDay notice={notice} onOpenGarden={onOpenGarden} screen={screen} today={day.today} />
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
  const store = useSeasonStore();
  const planters = planterQuestion(gardenOf(day.season), units);
  const setupCard = useSetupCard(day.today, unansweredPlantingIds(gardenOf(day.season), units));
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
        planters: setupCard.onTasks ? planters : null,
        planYear: planYearCall(gardenOf(day.season), day.today),
        onOpenSetup: waysOut.onOpenSetup,
        onPlanYear: waysOut.onPlanYear,
        onAnswerPlanters: (mark) => {
          for (const unanswered of planters?.unanswered ?? []) {
            store.setSupplyMark(unanswered.spaceId, unanswered.plantingId, 'container', mark);
          }
        },
        onHideSetup: setupCard.hide,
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
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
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
