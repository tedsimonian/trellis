import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type {
  CalendarDay,
  ReadinessMark,
  Task,
  TaskCandidate,
  UnitPreferences,
} from '@trellis/domain';
import { isStageObservation } from '@trellis/task-engine';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import {
  GO_TO_GARDEN,
  REST_SENTENCE,
  RESUME,
  resumeSpaceLabel,
  tasksPausedLine,
  dayCountLine,
  filedOnLine,
  finishedSentence,
  settledHead,
  showMoreLabel,
} from '../day/copy';
import type { AnsweredCards } from '../model/answered-cards';
import { candidatesById, type Season } from '../model/season';
import { useRecord } from '../store/answer-record';
import type { Removal } from '../model/what-goes';
import type { PausedSpaces } from '../day/day';
import {
  askOn,
  noticeOn,
  resumableOn,
  type DayScreenModel,
  type Stage,
} from '../day/day-screen-model';
import type { DayRow } from '../day/listing';
import { batchLine } from '../day/batch';
import { confirmationOf } from '../day/confirmation';
import { useAnswering } from '../day/use-answering';
import { useDay, type DayHandle } from '../day/use-day';
import { GardenStrip } from '../garden/garden-strip';
import { gardenStrip } from '../garden/strip';
import { useRestNotice } from '../garden/rest/use-rest-notice';
import { gardenOf } from '../garden/garden';
import { planYearCall, type PlanYearCall } from '../garden/plan-this-year';
import { useSetupCard } from '../day/use-setup-card';
import { PlanterCard, SettledPlanterLine } from '../garden/containers/planter-card';
import {
  planterLine,
  planterQuestion,
  unansweredPlantingIds,
  type PlanterLine,
  type PlanterQuestion,
} from '../garden/space-setup';
import { SetupCard } from '../garden/space-setup-card';
import { useSeasonStore } from '../store/season';
import { useSeasonSheet } from '../season/use-sheet';
import { usePlanMoved } from '../day/use-plan-moved';
import { useRestOffered } from '../day/use-rest-offered';
import { useAwayCheckIn } from '../garden/use-check-in';
import { useRestAskAnswers, type RestAskAnswers } from '../garden/rest/use-rest-ask';
import { RestAskCard } from '../garden/rest/rest-ask-card';
import { AwayCheckInScreen } from './check-in-screen';
import { textStyle, useThemed } from '../ui/theme';
import type { SeasonSheet } from '../season/sheet';
import { ContentBlock } from '../ui/block';
import { ChoiceButton } from '../ui/controls';
import { DateHeader } from '../day/date-header';
import { DayCount } from '../day/day-count';
import { AnsweredTaskRow, ClosedTaskRow } from '../day/day-rows';
import { watchesFlowers } from '../day/flower-watch';
import { DayPickerSheet } from '../day/day-picker';
import { SeasonSheetView } from '../season/season-sheet';
import { useTabBottomInset } from '../ui/screen-edges';
import { useSnackbarClearance } from '../ui/snackbar';
import { Statement } from '../message/statements';
import { NoticeStrip } from '../garden/notice-strip';
import { AnswerBar } from '../day/answer-bar';
import { TaskCard } from '../day/task-card';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    closedSowing: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    closedSowings: {
      alignSelf: 'stretch',
      gap: tokens.space.xs,
    },
    finished: {
      paddingTop: tokens.space.lg,
    },
    footer: {
      gap: tokens.touch.gap,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    header: {
      alignSelf: 'stretch',
      marginHorizontal: -tokens.layout.screenGutter,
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
      flexGrow: 1,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    stageBody: {
      alignItems: 'center',
      gap: tokens.space.md,
      paddingTop: tokens.space.lg,
    },
  });
}

const SCROLL_EVENT_MILLISECONDS = 100;

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function ClosedSowings({ lines }: { readonly lines: readonly string[] }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (lines.length === 0) return null;
  return (
    <View style={styles.closedSowings}>
      {lines.map((line) => (
        <Text key={line} style={styles.closedSowing}>
          {line}
        </Text>
      ))}
    </View>
  );
}

function PausedNote({ paused }: { readonly paused: PausedSpaces }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (paused.spaces.length === 0) return null;
  return (
    <Text style={styles.closedSowing}>
      {tasksPausedLine(paused.spaces.map(({ name }) => name))}
    </Text>
  );
}

function ResumeButtons({
  screen,
  onResume,
}: {
  readonly screen: DayScreenModel;
  readonly onResume: (spaceId: string) => void;
}): React.JSX.Element {
  const single = screen.paused.spaces.length === 1;
  return (
    <>
      {resumableOn(screen).map(({ id, name }) => (
        <ChoiceButton
          key={id}
          label={single ? RESUME : resumeSpaceLabel(name)}
          onPress={() => {
            onResume(id);
          }}
        />
      ))}
    </>
  );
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
  readonly onLayout: (event: LayoutChangeEvent) => void;
  readonly onAnswersLayout: (event: LayoutChangeEvent) => void;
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
  onLayout,
  onAnswersLayout,
}: OpenTaskProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const confirmation = confirmationOf(task, season, units, today);
  const answering = useAnswering(task, at, today, onFiled, confirmation);

  return (
    <View onLayout={onLayout} style={styles.open}>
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
      <View onLayout={onAnswersLayout}>
        <AnswerBar
          answering={answering}
          confirmation={confirmation}
          onMovePlant={onMovePlant}
          onTakeOut={onTakeOut}
          season={season}
          task={task}
        />
      </View>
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

function isObservation(templateId: string | undefined): boolean {
  return templateId !== undefined && (isStageObservation(templateId) || watchesFlowers(templateId));
}

function observedIn(
  cards: AnsweredCards,
  byId: ReadonlyMap<string, TaskCandidate>,
): (taskId: string) => boolean {
  return (taskId) => isObservation(cards[taskId]?.template_id ?? byId.get(taskId)?.template_id);
}

interface Settled {
  readonly head: string;
  readonly countLine: string;
}

function useObserved(season: Season): (taskId: string) => boolean {
  const { cards } = useRecord();
  const byId = useMemo(() => candidatesById(season), [season]);
  return observedIn(cards, byId);
}

function useSettled(screen: DayScreenModel, season: Season): Settled {
  const observed = useObserved(season);
  const stage = screen.stage;
  if (stage.kind !== 'list') return { head: '', countLine: screen.countLine };
  const seen = stage.rows.some((row) => row.answer === 'done' && observed(row.id));
  const total = stage.rows.length;
  return {
    head: settledHead(total, stage.allDone && !seen),
    countLine:
      seen && stage.first === null
        ? dayCountLine(0, total, false, stage.moreCount)
        : screen.countLine,
  };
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
  const observed = useObserved(opened.season);
  return (
    <>
      {rows.map((row) => {
        if (row.answer !== null) {
          return (
            <AnsweredTaskRow
              answer={row.answer}
              headline={row.headline}
              key={row.id}
              seen={observed(row.id)}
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
  readonly settledPlanters: PlanterLine | null;
  readonly planYear: PlanYearCall | null;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onPlanYear: (spaceId: string) => void;
  readonly onAnswerPlanters: (mark: ReadinessMark) => void;
  readonly onHideSetup: () => void;
}

interface DayViewProps {
  readonly screen: DayScreenModel;
  readonly day: DayHandle;
  readonly sheet: SeasonSheet | null;
  readonly units: UnitPreferences;
  readonly cards: SetupCards;
  readonly onOpenGarden: () => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly onResume: (spaceId: string) => void;
  readonly askAnswers: RestAskAnswers;
  readonly onMovePlant: (taskId: string) => void;
}

function SetupCardsView({
  planters,
  settledPlanters,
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
      {settledPlanters === null ? null : (
        <SettledPlanterLine line={settledPlanters} onOpenList={onOpenSetup} />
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
  header,
  notice,
  today,
  onOpenGarden,
  onResume,
}: {
  readonly screen: DayScreenModel;
  readonly header: React.JSX.Element;
  readonly notice: React.JSX.Element;
  readonly today: CalendarDay;
  readonly onOpenGarden: () => void;
  readonly onResume: (spaceId: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { paused } = screen;
  return (
    <>
      <ScrollView contentContainerStyle={styles.stage}>
        {header}
        <View style={styles.stageBody}>
          {notice}
          {paused.all ? (
            <Statement
              next={null}
              sentence={tasksPausedLine(paused.spaces.map(({ name }) => name))}
              today={today}
            />
          ) : (
            <Statement
              detail={screen.restReason}
              next={screen.next}
              sentence={REST_SENTENCE}
              today={today}
            />
          )}
          {paused.all ? null : <PausedNote paused={paused} />}
          <ClosedSowings lines={screen.closedSowings} />
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <ResumeButtons onResume={onResume} screen={screen} />
        <ChoiceButton label={GO_TO_GARDEN} onPress={onOpenGarden} />
      </View>
    </>
  );
}

function DayEnd({
  screen,
  settled,
  stage,
  filed,
  today,
  onMore,
}: {
  readonly screen: DayScreenModel;
  readonly settled: string;
  readonly stage: Extract<Stage, { readonly kind: 'list' }>;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
  readonly onMore: () => void;
}): React.JSX.Element {
  return (
    <>
      <FinishedStatement
        filed={filed}
        screen={screen}
        settled={settled}
        stage={stage}
        today={today}
      />
      {stage.moreCount === 0 ? null : (
        <ChoiceButton label={showMoreLabel(stage.moreCount)} onPress={onMore} />
      )}
    </>
  );
}

function FinishedStatement({
  screen,
  settled,
  stage,
  filed,
  today,
}: {
  readonly screen: DayScreenModel;
  readonly settled: string;
  readonly stage: Extract<Stage, { readonly kind: 'list' }>;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (stage.first !== null) return null;
  return (
    <View style={styles.finished}>
      <Statement
        detail={filed === null ? null : filedOnLine(filed, today)}
        next={stage.moreCount === 0 ? screen.next : null}
        sentence={finishedSentence(settled, stage.waitingCount)}
        today={today}
      />
    </View>
  );
}

interface Extent {
  readonly answersTop: number;
  readonly answersBottom: number;
  readonly viewport: number;
  readonly scrolled: number;
}

function offsetClearing(extent: Extent, clearance: number): number | null {
  const room = extent.viewport - clearance;
  if (clearance === 0 || extent.answersBottom - extent.answersTop > room) return null;
  if (extent.answersBottom <= extent.scrolled + room) return null;
  return Math.max(0, extent.answersBottom - room);
}

interface Band {
  readonly y: number;
  readonly height: number;
}

function useClearOfSnackbar(scroll: React.RefObject<ScrollView | null>): {
  readonly clearance: number;
  readonly onViewport: (event: LayoutChangeEvent) => void;
  readonly onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  readonly onOpenLayout: (event: LayoutChangeEvent) => void;
  readonly onAnswersLayout: (event: LayoutChangeEvent) => void;
} {
  const [edgeInWindow, setEdgeInWindow] = useState<number | null>(null);
  const clearance = useSnackbarClearance(edgeInWindow);
  const [openTop, setOpenTop] = useState(0);
  const [answers, setAnswers] = useState<Band>({ y: 0, height: 0 });
  const [viewport, setViewport] = useState(0);
  const scrolled = useRef(0);

  useEffect(() => {
    const answersTop = openTop + answers.y;
    const target = offsetClearing(
      {
        answersTop,
        answersBottom: answersTop + answers.height,
        viewport,
        scrolled: scrolled.current,
      },
      clearance,
    );
    if (target !== null) scroll.current?.scrollTo({ y: target, animated: true });
  }, [openTop, answers, viewport, clearance, scroll]);

  const onViewport = useCallback(
    (event: LayoutChangeEvent) => {
      setViewport(event.nativeEvent.layout.height);
      scroll.current?.getNativeScrollRef()?.measureInWindow((_x, y, _width, height) => {
        setEdgeInWindow(y + height);
      });
    },
    [scroll],
  );
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrolled.current = event.nativeEvent.contentOffset.y;
  }, []);
  const onOpenLayout = useCallback((event: LayoutChangeEvent) => {
    setOpenTop(event.nativeEvent.layout.y);
  }, []);
  const onAnswersLayout = useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    setAnswers({ y, height });
  }, []);

  return { clearance, onViewport, onScroll, onOpenLayout, onAnswersLayout };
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
  onResume,
  askAnswers,
  onMovePlant,
}: DayViewProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const [filed, setFiled] = useState<CalendarDay | null>(null);
  const stage = screen.stage;
  const settled = useSettled(screen, day.season);
  const scroll = useRef<ScrollView | null>(null);
  const clear = useClearOfSnackbar(scroll);
  const notice = <DayNotice askAnswers={askAnswers} cards={cards} day={day} screen={screen} />;
  const header = (
    <View style={styles.header}>
      <DateHeader
        date={screen.date}
        onOpenSeason={() => {
          setSeasonOpen(true);
        }}
        units={units}
        weather={screen.weather}
      />
      <GardenStrip onOpenPlant={onOpenPlant} pots={gardenStrip(gardenOf(day.season))} />
      <DayCount label={settled.countLine} />
    </View>
  );

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        {stage.kind === 'list' ? (
          <ScrollView
            contentContainerStyle={styles.list}
            onLayout={clear.onViewport}
            onScroll={clear.onScroll}
            ref={scroll}
            scrollEventThrottle={SCROLL_EVENT_MILLISECONDS}
          >
            {header}
            {notice}
            <PausedNote paused={screen.paused} />
            <ResumeButtons onResume={onResume} screen={screen} />
            <ClosedSowings lines={screen.closedSowings} />
            <DayList
              at={screen.at}
              onChoose={setChosen}
              onFiled={setFiled}
              onAnswersLayout={clear.onAnswersLayout}
              onLayout={clear.onOpenLayout}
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
              settled={settled.head}
              stage={stage}
              today={day.today}
            />
            <View style={{ height: clear.clearance }} />
          </ScrollView>
        ) : (
          <StillDay
            header={header}
            notice={notice}
            onOpenGarden={onOpenGarden}
            onResume={onResume}
            screen={screen}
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
      onResume={onResume}
      day={day}
      key={screen.date}
      cards={{
        planters: setupCard.onTasks ? planters : null,
        settledPlanters: setupCard.settled ? planterLine(gardenOf(day.season), units) : null,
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
