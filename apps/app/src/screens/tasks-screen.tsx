import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { CalendarDay, Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { nearDayName } from '../model/calendar';
import type { CompletionDay } from '../day/completion';
import {
  LAST_OF_IT,
  LOOK_AT_THE_GARDEN,
  NOT_TODAY,
  PUT_IT_SOMEWHERE_ELSE,
  REST_SENTENCE,
  SOW_AGAIN,
  countedLine,
  donePrimaryLabel,
  FINISHED_ANSWERS,
  filedOnLine,
  finishedSentence,
} from '../day/copy';
import type { NextThing } from '../day/day';
import { asksIfFinished, takingOutAfter } from '../day/finished';
import { offersTheLastOfIt } from '../day/last-of-it';
import { moveOfferedBy } from '../day/moving';
import type { Season } from '../model/season';
import type { Removal } from '../model/what-goes';
import type { DayScreen, Stage } from '../day/state';
import {
  confirmationOf,
  degreesInTheFoot,
  degreesOnTheCard,
  type Confirmation,
  type ConfirmationDegree,
} from '../day/confirmation';
import { useAnswering, type Answering } from '../day/use-answering';
import { useDay, type DayHandle } from '../day/use-day';
import { useRestNotice } from '../garden/use-rest-notice';
import { useSeasonSheet } from '../season/use-sheet';
import { usePlanMoved } from '../day/use-plan-moved';
import { useRestOffered } from '../day/use-rest-offered';
import type { ComingBack } from '../model/coming-back';
import type { RestOffer } from '../model/rest-offer';
import type { Notice } from '../model/notice';
import { textStyle, useThemed } from '../ui/theme';
import type { SeasonSheet } from '../season/sheet';
import { ContentBlock } from '../ui/block';
import {
  ChoiceButton,
  CountedLine,
  OutlineButton,
  PrimaryButton,
  QuietButton,
} from '../ui/controls';
import { DateHeader } from '../day/date-header';
import { DayCount, DayProgress } from '../day/day-progress';
import { DayPickerSheet } from '../day/day-picker';
import { SeasonSheetView } from '../season/season-sheet';
import { useTabBottomInset } from '../ui/screen-edges';
import { Statement } from '../message/statements';
import { NoticeStrip } from '../garden/notice-strip';
import { TaskCard } from '../day/task-card';
import { WhenQuestion } from '../day/when-question';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    after: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    deferralUnderAPair: { marginTop: tokens.space.xs },
    question: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      paddingBottom: tokens.space['2xs'],
    },
    footer: {
      gap: tokens.touch.gap,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    stage: {
      alignItems: 'center',
      flexGrow: 1,
      gap: tokens.space.md,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.md,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function leadsNowhere(question: Confirmation | null, asksIfCropIsFinished: boolean): boolean {
  return asksIfCropIsFinished || question !== null;
}

function StageCard({
  task,
  at,
  units,
  opens,
  degrees,
  onOpenTask,
  onAnswerDegree,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly opens: boolean;
  readonly degrees: readonly ConfirmationDegree[];
  readonly onOpenTask: (taskId: string) => void;
  readonly onAnswerDegree: (degree: ConfirmationDegree) => void;
}): React.JSX.Element {
  if (!opens) {
    return (
      <TaskCard
        at={at}
        degrees={degrees}
        onAnswer={onAnswerDegree}
        surface="day"
        task={task}
        units={units}
      />
    );
  }
  return (
    <TaskCard
      at={at}
      onPress={() => {
        onOpenTask(task.id);
      }}
      surface="day"
      task={task}
      units={units}
    />
  );
}

function StageView({
  stage,
  asksIfCropIsFinished,
  at,
  next,
  filed,
  restReason,
  today,
  units,
  onOpenTask,
  confirmation,
  onAnswerDegree,
}: {
  readonly stage: Stage;
  readonly asksIfCropIsFinished: boolean;
  readonly at: Date;
  readonly next: NextThing | null;
  readonly filed: CalendarDay | null;
  readonly today: CalendarDay;
  readonly restReason: string | null;
  readonly units: UnitPreferences;
  readonly onOpenTask: (taskId: string) => void;
  readonly confirmation: Confirmation | null;
  readonly onAnswerDegree: (degree: ConfirmationDegree) => void;
}): React.JSX.Element {
  if (stage.kind === 'working') {
    return (
      <StageCard
        at={at}
        degrees={degreesOnTheCard(confirmation)}
        onAnswerDegree={onAnswerDegree}
        onOpenTask={onOpenTask}
        opens={!leadsNowhere(confirmation, asksIfCropIsFinished)}
        task={stage.task}
        units={units}
      />
    );
  }
  if (stage.kind === 'finished') {
    return (
      <Statement
        detail={filed === null ? null : filedOnLine(nearDayName(filed, today))}
        next={next}
        sentence={finishedSentence(stage.heldBack)}
        today={today}
      />
    );
  }
  return <Statement detail={restReason} next={next} sentence={REST_SENTENCE} today={today} />;
}

interface AnswerControls {
  readonly asking: boolean;
  readonly askingToSowAgain: boolean;
  readonly asksAboutAJob: boolean;
  readonly observationDegrees: readonly ConfirmationDegree[];
  readonly asksIfCropIsFinished: boolean;
  readonly offersLastOfIt: boolean;
  readonly offersMove: boolean;
  readonly windowClosed: boolean;
  readonly onDone: () => void;
  readonly onFinish: () => void;
  readonly onMove: () => void;
  readonly onFinished: () => void;
  readonly onMoreToCome: () => void;
  readonly onDefer: () => void;
  readonly onAnswerWhen: (answer: CompletionDay) => void;
  readonly onPickADay: () => void;
  readonly onAnswerDegree: (degree: ConfirmationDegree) => void;
  readonly onAnswerSowAgain: (sowAgain: boolean) => void;
}

function FooterView({
  stage,
  onOpenGarden,
  ...answers
}: AnswerControls & {
  readonly stage: Stage;
  readonly onOpenGarden: () => void;
}): React.JSX.Element | null {
  if (stage.kind === 'working') {
    return <WorkingFooter {...answers} />;
  }
  if (stage.kind === 'rest')
    return <ChoiceButton label={LOOK_AT_THE_GARDEN} onPress={onOpenGarden} />;
  return null;
}

function WorkingFooter({
  asking,
  askingToSowAgain,
  asksAboutAJob,
  asksIfCropIsFinished,
  observationDegrees,
  onAnswerDegree,
  onAnswerSowAgain,
  onAnswerWhen,
  onDefer,
  onFinished,
  onMoreToCome,
  onPickADay,
  ...work
}: AnswerControls): React.JSX.Element | null {
  if (asking) return <WhenQuestion onAnswer={onAnswerWhen} onPickADay={onPickADay} />;
  if (askingToSowAgain) return <SowAgainQuestion onAnswer={onAnswerSowAgain} />;
  if (asksAboutAJob) return null;
  if (observationDegrees.length > 0)
    return (
      <ObservationAnswers
        degrees={observationDegrees}
        onAnswer={onAnswerDegree}
        onDefer={onDefer}
      />
    );
  if (asksIfCropIsFinished)
    return (
      <FinishedAnswers onDefer={onDefer} onFinished={onFinished} onMoreToCome={onMoreToCome} />
    );
  return <WorkAnswers {...work} onDefer={onDefer} />;
}

function WorkAnswers({
  offersLastOfIt,
  offersMove,
  windowClosed,
  onDone,
  onFinish,
  onMove,
  onDefer,
}: {
  readonly offersLastOfIt: boolean;
  readonly offersMove: boolean;
  readonly windowClosed: boolean;
  readonly onDone: () => void;
  readonly onFinish: () => void;
  readonly onMove: () => void;
  readonly onDefer: () => void;
}): React.JSX.Element {
  return (
    <>
      <PrimaryButton label={donePrimaryLabel(windowClosed)} onPress={onDone} />
      {offersLastOfIt ? <OutlineButton label={LAST_OF_IT} onPress={onFinish} /> : null}
      {offersMove ? <OutlineButton label={PUT_IT_SOMEWHERE_ELSE} onPress={onMove} /> : null}
      <QuietButton label={NOT_TODAY} onPress={onDefer} />
    </>
  );
}

function SowAgainQuestion({
  onAnswer,
}: {
  readonly onAnswer: (sowAgain: boolean) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <Text style={styles.question}>{SOW_AGAIN.question}</Text>
      <PrimaryButton
        label={SOW_AGAIN.yes}
        onPress={() => {
          onAnswer(true);
        }}
      />
      <QuietButton
        label={SOW_AGAIN.no}
        onPress={() => {
          onAnswer(false);
        }}
      />
    </>
  );
}

function ObservationAnswers({
  degrees,
  onAnswer,
  onDefer,
}: {
  readonly degrees: readonly ConfirmationDegree[];
  readonly onAnswer: (degree: ConfirmationDegree) => void;
  readonly onDefer: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      {degrees.map((degree) => (
        <ChoiceButton
          key={degree.label}
          label={degree.label}
          onPress={() => {
            onAnswer(degree);
          }}
        />
      ))}
      <View style={styles.deferralUnderAPair}>
        <QuietButton label={NOT_TODAY} onPress={onDefer} />
      </View>
    </>
  );
}

function FinishedAnswers({
  onFinished,
  onMoreToCome,
  onDefer,
}: {
  readonly onFinished: () => void;
  readonly onMoreToCome: () => void;
  readonly onDefer: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <PrimaryButton label={FINISHED_ANSWERS.finished} onPress={onFinished} />
      <QuietButton label={FINISHED_ANSWERS.moreToCome} onPress={onMoreToCome} />
      <View style={styles.deferralUnderAPair}>
        <QuietButton label={NOT_TODAY} onPress={onDefer} />
      </View>
    </>
  );
}

interface SheetsOverProps {
  readonly answering: Answering;
  readonly seasonOpen: boolean;
  readonly sheet: SeasonSheet | null;
  readonly onCloseSeason: () => void;
}

function SheetsOver({
  answering,
  seasonOpen,
  sheet,
  onCloseSeason,
}: SheetsOverProps): React.JSX.Element {
  return (
    <>
      {answering.picker === null ? null : (
        <DayPickerSheet
          onDismiss={answering.dismissPicker}
          onPick={(date) => {
            answering.answerWhen({ kind: 'picked', date });
          }}
          picker={answering.picker}
        />
      )}
      {seasonOpen && sheet !== null ? (
        <SeasonSheetView onDismiss={onCloseSeason} sheet={sheet} />
      ) : null}
    </>
  );
}

interface DayViewProps {
  readonly screen: DayScreen;
  readonly day: DayHandle;
  readonly sheet: SeasonSheet | null;
  readonly units: UnitPreferences;
  readonly onOpenGarden: () => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly onOfferRest: (offer: RestOffer) => void;
  readonly onComingBack: (question: ComingBack) => void;
  readonly onMovePlant: (taskId: string) => void;
}

function taskOn(stage: Stage): Task | null {
  return stage.kind === 'working' ? stage.task : null;
}

function confirmationOn(
  stage: Stage,
  season: Season,
  units: UnitPreferences,
  today: CalendarDay,
): Confirmation | null {
  const task = taskOn(stage);
  return task === null ? null : confirmationOf(task, season, units, today);
}

function offerPress(notice: Notice, onOfferRest: (offer: RestOffer) => void): (() => void) | null {
  if (notice.kind !== 'offer') return null;
  const offer = notice.offer;
  return () => {
    onOfferRest(offer);
  };
}

function comingBackPress(
  notice: Notice,
  onComingBack: (question: ComingBack) => void,
): (() => void) | null {
  if (notice.kind !== 'comingBack') return null;
  const question = notice.comingBack;
  return () => {
    onComingBack(question);
  };
}

function DayView({
  screen,
  day,
  sheet,
  units,
  onOpenGarden,
  onOpenTask,
  onTakeOut,
  onOfferRest,
  onComingBack,
  onMovePlant,
}: DayViewProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const [seasonOpen, setSeasonOpen] = useState(false);
  const onStage = taskOn(screen.stage);
  const confirmation = confirmationOn(screen.stage, day.season, units, day.today);
  const answering = useAnswering(onStage, screen.at, day.today, undefined, confirmation);
  const aboutBeingFinished = asksIfFinished(onStage);
  const counted = countedLine(screen.heldBack, screen.heldBackHorizon);

  const openSeason = (): void => {
    setSeasonOpen(true);
  };

  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <DateHeader
          date={screen.date}
          onOpenSeason={openSeason}
          units={units}
          weather={screen.weather}
        />
        <DayProgress segments={screen.progress} />
        <DayCount label={screen.countLine} />
        <View style={styles.stage}>
          {screen.notice === null ? null : (
            <NoticeStrip
              notice={screen.notice}
              onComingBack={comingBackPress(screen.notice, onComingBack)}
              onOffer={offerPress(screen.notice, onOfferRest)}
              onRetry={day.retry}
              today={day.today}
            />
          )}
          <StageView
            asksIfCropIsFinished={aboutBeingFinished}
            at={screen.at}
            confirmation={confirmation}
            filed={answering.filed}
            next={screen.next}
            onAnswerDegree={answering.answerDegree}
            onOpenTask={onOpenTask}
            restReason={screen.restReason}
            stage={screen.stage}
            today={day.today}
            units={units}
          />
          {screen.afterLine === null ? null : <Text style={styles.after}>{screen.afterLine}</Text>}
        </View>
        <View style={styles.footer}>
          <FooterView
            asking={answering.asking}
            askingToSowAgain={answering.askingToSowAgain}
            asksAboutAJob={confirmation?.asks === 'job'}
            asksIfCropIsFinished={aboutBeingFinished}
            observationDegrees={degreesInTheFoot(confirmation)}
            offersLastOfIt={offersTheLastOfIt(onStage, day.season)}
            offersMove={moveOfferedBy(onStage, day.season) !== null}
            onAnswerDegree={answering.answerDegree}
            onAnswerSowAgain={answering.answerSowAgain}
            onAnswerWhen={answering.answerWhen}
            onDefer={answering.defer}
            onDone={answering.done}
            onFinish={answering.finish}
            onFinished={() => {
              answering.sayFinished();
              const takingOut = onStage === null ? null : takingOutAfter(onStage);
              if (takingOut !== null) onTakeOut(takingOut);
            }}
            onMove={() => {
              if (onStage !== null) onMovePlant(onStage.id);
            }}
            onMoreToCome={answering.sayMoreToCome}
            onOpenGarden={onOpenGarden}
            onPickADay={answering.pickADay}
            stage={screen.stage}
            windowClosed={answering.windowClosed}
          />
          {counted === null ? null : <CountedLine label={counted} onPress={openSeason} />}
        </View>
      </ContentBlock>
      <SheetsOver
        answering={answering}
        onCloseSeason={() => {
          setSeasonOpen(false);
        }}
        seasonOpen={seasonOpen}
        sheet={sheet}
      />
    </View>
  );
}

export function TasksScreen({
  units,
  onOpenGarden,
  onOpenTask,
  onTakeOut,
  onOfferRest,
  onComingBack,
  onMovePlant,
  showing,
}: {
  readonly units: UnitPreferences;
  readonly onOpenGarden: () => void;
  readonly onOpenTask: (taskId: string) => void;
  readonly onOfferRest: (offer: RestOffer) => void;
  readonly onComingBack: (question: ComingBack) => void;
  readonly onMovePlant: (taskId: string) => void;
  readonly onTakeOut: (removal: Removal) => void;
  readonly showing: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const day = useDay(units, useRestNotice());
  const sheet = useSeasonSheet(units);
  const screen = day.screen;
  usePlanMoved(screen?.notice ?? null, day.today, showing);
  useRestOffered(screen?.notice ?? null, day.today, showing);

  if (screen === null) return <View style={styles.page} />;

  return (
    <DayView
      day={day}
      onComingBack={onComingBack}
      onMovePlant={onMovePlant}
      onOfferRest={onOfferRest}
      onOpenGarden={onOpenGarden}
      onOpenTask={onOpenTask}
      onTakeOut={onTakeOut}
      screen={screen}
      sheet={sheet}
      units={units}
    />
  );
}
