import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { nearDayName } from '../day/calendar';
import type { CompletionDay } from '../day/completion';
import {
  LAST_OF_IT,
  LOOK_AT_THE_GARDEN,
  NOT_TODAY,
  REST_SENTENCE,
  countedLine,
  donePrimaryLabel,
  filedOnLine,
  finishedSentence,
} from '../day/copy';
import type { NextThing } from '../day/day';
import { offersTheLastOfIt } from '../day/last-of-it';
import type { Season } from '../day/season';
import type { DayScreen, Stage } from '../day/state';
import { confirmationOf, type Confirmation, type ConfirmationDegree } from '../day/confirmation';
import { useAnswering, type Answering } from '../day/use-answering';
import { useDay, type DayHandle } from '../day/use-day';
import { usePlanMoved } from '../day/use-plan-moved';
import { textStyle, useThemed } from '../theme';
import type { SeasonSheet } from '../season/sheet';
import { ContentBlock } from '../ui/block';
import {
  ChoiceButton,
  CountedLine,
  OutlineButton,
  PrimaryButton,
  QuietButton,
} from '../ui/controls';
import { DateHeader } from '../ui/date-header';
import { DayCount, DayProgress } from '../ui/day-progress';
import { DayPickerSheet } from '../ui/day-picker';
import { SeasonSheetView } from '../ui/season-sheet';
import { useTabBottomInset } from '../ui/screen-edges';
import { NoticeStrip, Statement } from '../ui/statements';
import { TaskCard } from '../ui/task-card';
import { WhenQuestion } from '../ui/when-question';

/**
 * The season screen, which is home.
 *
 * The app opens on one job, not a season. The day is a short stack worked
 * through one card at a time, it ends on a screen that says you are finished,
 * and the promise the screen makes is that if it is not on this screen, it does
 * not need you today.
 *
 * Four states fill the stage and the frame never moves between them: the header,
 * the progress row and the footer keep their positions in all of them, so the
 * screen does not reflow between days.
 *
 * **The count line and the after line are the day counting itself out loud.**
 * One sits under the progress row and says where in the day this job is, and
 * the other sits under the card and says how much is behind it. Together they
 * are what stops one-job-at-a-time being a screen that will not say how much
 * work there is; both are derived in `day/state.ts` from the same stack the
 * stage came from.
 *
 * **A job answered after its window has closed is asked when it happened.** The
 * question replaces the footer's controls rather than opening a dialog over
 * them, and the common case is one tap. Three days late is normal gardening, so
 * nothing here says overdue, nothing counts the days, and nothing forgives
 * anything: the record goes on the day the work happened, and the diary files it
 * there.
 *
 * **Two controls lead off the day and both lead to the same place.** The ringed
 * season control in the header is always there, and the counted line under the
 * footer is there whenever the day is holding anything back. Both open the
 * season sheet, which is the one surface that shows a whole season at once, and
 * the design system's own state machine has them call one handler.
 *
 * **The card is the way into the task detail view.** It is the only way in, and
 * it is the design system's own: the card carries the five things it has room
 * for and a tap opens the screen that carries everything else.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one block the whole day is drawn in: the bar, the pips, the count
    // line, the stage and the foot all take the same left edge and the same
    // width, so the screen reads as one column rather than as a bar over a
    // column. It fills the page, because the stage is what grows.
    block: {
      flex: 1,
    },
    // The line under the card, which is the other half of the count line above
    // the stage. `counted` is the one step the token document names for a line
    // that counts the day, and muted ink is what keeps it under the card rather
    // than beside it.
    after: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    // The footer. One primary action, one quiet one, and the counted line under
    // both of them and outside the stage.
    footer: {
      gap: tokens.touch.gap,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The stage. The card and the statements live directly on the canvas: no
    // container, and no card around the whole screen.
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

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The card on the stage: a question with its degrees, or a job that opens.
 *
 * A question leads nowhere, so it is drawn without the handler rather than with
 * one that opens nothing. The task detail view explains a job and offers the
 * same primary control as the card; a question has neither, and a card that
 * reported itself as a button and then did nothing would be exactly the control
 * this product refuses to draw.
 */
function StageCard({
  task,
  at,
  units,
  confirmation,
  onOpenTask,
  onAnswerDegree,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly confirmation: Confirmation | null;
  readonly onOpenTask: (taskId: string) => void;
  readonly onAnswerDegree: (degree: ConfirmationDegree) => void;
}): React.JSX.Element {
  if (confirmation !== null) {
    return (
      <TaskCard
        at={at}
        degrees={confirmation.degrees}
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

/** The stage: a job, a confirmation, or the statement that there is no job. */
function StageView({
  stage,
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
  readonly at: Date;
  readonly next: NextThing | null;
  readonly filed: string | null;
  /**
   * Today, which the day a late answer was filed on and the next dated thing are
   * both named against. Neither is bounded to a week: the picker offers a
   * fortnight back and the season reaches to the autumn frost.
   */
  readonly today: string;
  /** Why nothing is needed, on a quiet day the app holds a reason for. */
  readonly restReason: string | null;
  readonly units: UnitPreferences;
  readonly onOpenTask: (taskId: string) => void;
  /** The question this job is, or null on ordinary work. */
  readonly confirmation: Confirmation | null;
  readonly onAnswerDegree: (degree: ConfirmationDegree) => void;
}): React.JSX.Element {
  if (stage.kind === 'working') {
    return (
      <StageCard
        at={at}
        confirmation={confirmation}
        onAnswerDegree={onAnswerDegree}
        onOpenTask={onOpenTask}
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

/**
 * The footer, which is a different pair of controls in each state.
 *
 * Working hands over one job with two ways to answer it, and both advance the
 * stack. A quiet day offers the garden at the weight of an invitation, because
 * there is no job on the screen and nothing on it may look like one, and the
 * garden is what `scenario-quiet-day.html` says the one control on it is for.
 */
function FooterView({
  stage,
  asking,
  asksDegrees,
  offersLastOfIt,
  windowClosed,
  onDone,
  onFinish,
  onDefer,
  onAnswerWhen,
  onPickADay,
  onOpenGarden,
}: {
  readonly stage: Stage;
  readonly asking: boolean;
  /**
   * True when the job on the stage is a question.
   *
   * The two degrees are drawn inside the card, which `voice-confirmation.html`
   * states outright, so the footer has nothing to offer beside them. A primary
   * here would be a third answer competing with the two real ones, and the quiet
   * one would be a deferral of a question that costs nothing to leave: the card
   * is explicit that missing a confirmation costs nothing except that the record
   * stays open. The card's own quiet control is the unsure route, which is a
   * photograph and is not built.
   */
  readonly asksDegrees: boolean;
  /**
   * True where the gardener can say this harvest was the last of it.
   *
   * Decided by `day/last-of-it.ts` off the crop's own record, never here: this
   * draws the control and holds no rule about which crops carry it.
   */
  readonly offersLastOfIt: boolean;
  /** True once the job on the stage is past its own window, which renames the primary. */
  readonly windowClosed: boolean;
  readonly onDone: () => void;
  readonly onFinish: () => void;
  readonly onDefer: () => void;
  readonly onAnswerWhen: (answer: CompletionDay) => void;
  readonly onPickADay: () => void;
  readonly onOpenGarden: () => void;
}): React.JSX.Element | null {
  if (stage.kind === 'working') {
    return (
      <WorkingFooter
        asking={asking}
        asksDegrees={asksDegrees}
        offersLastOfIt={offersLastOfIt}
        onAnswerWhen={onAnswerWhen}
        onDefer={onDefer}
        onDone={onDone}
        onFinish={onFinish}
        onPickADay={onPickADay}
        windowClosed={windowClosed}
      />
    );
  }
  if (stage.kind === 'rest')
    return <ChoiceButton label={LOOK_AT_THE_GARDEN} onPress={onOpenGarden} />;
  return null;
}

/**
 * The footer under a job: the question of which day, nothing, or the answers.
 *
 * **A harvest on a crop picked again and again carries a third.** The captain
 * settled on 20 August 2026 that the answer which ends a planting goes on the
 * card the gardener is already looking at rather than on a surface of its own,
 * and the three weights `component-controls.html` states are what hold it apart
 * from the other two: Done is the ink primary because it is what the screen is
 * asking for, "That was the last of it" is the boundary control because it is a
 * second true answer and not the expected one, and the deferral stays the quiet
 * one. Which jobs carry it is `day/last-of-it.ts`.
 */
function WorkingFooter({
  asking,
  asksDegrees,
  offersLastOfIt,
  windowClosed,
  onDone,
  onFinish,
  onDefer,
  onAnswerWhen,
  onPickADay,
}: {
  readonly asking: boolean;
  readonly asksDegrees: boolean;
  readonly offersLastOfIt: boolean;
  readonly windowClosed: boolean;
  readonly onDone: () => void;
  readonly onFinish: () => void;
  readonly onDefer: () => void;
  readonly onAnswerWhen: (answer: CompletionDay) => void;
  readonly onPickADay: () => void;
}): React.JSX.Element | null {
  if (asking) return <WhenQuestion onAnswer={onAnswerWhen} onPickADay={onPickADay} />;
  if (asksDegrees) return null;
  return (
    <>
      <PrimaryButton label={donePrimaryLabel(windowClosed)} onPress={onDone} />
      {offersLastOfIt ? <OutlineButton label={LAST_OF_IT} onPress={onFinish} /> : null}
      <QuietButton label={NOT_TODAY} onPress={onDefer} />
    </>
  );
}

/** What either sheet over the day needs, and nothing else. */
interface SheetsOverProps {
  readonly answering: Answering;
  /** True once one of the two controls that lead to the season has been pressed. */
  readonly seasonOpen: boolean;
  /** The whole season, or null until device storage has been read. */
  readonly sheet: SeasonSheet | null;
  readonly onCloseSeason: () => void;
}

/**
 * Whatever is currently over the day.
 *
 * Two sheets, and never both: the completion picker is reached from inside a
 * job and the season sheet from the header or the counted line, and answering a
 * job is what closes the picker. They are drawn together because a sheet
 * belongs to the screen rather than to any one control on it.
 */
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

/** Everything the drawn day needs, once the day itself is known to exist. */
interface DayViewProps {
  readonly screen: DayScreen;
  readonly day: DayHandle;
  readonly units: UnitPreferences;
  readonly onOpenGarden: () => void;
  readonly onOpenTask: (taskId: string) => void;
}

/** The job on the stage, or null in every other state. */
function taskOn(stage: Stage): Task | null {
  return stage.kind === 'working' ? stage.task : null;
}

/**
 * The question the job on the stage is, or null wherever there is not one.
 *
 * Beside `taskOn` because it answers the same shape of question about the same
 * stage, and derived once for the whole screen: the card draws the degrees, the
 * footer stands down for them, and answering files against the job underneath.
 *
 * @param stage - What the day is showing.
 * @param season - The gardener's season, which holds the job it asks about.
 * @param units - The two unit settings the subject's words are written in.
 * @returns The question, or null.
 */
function confirmationOn(stage: Stage, season: Season, units: UnitPreferences): Confirmation | null {
  const task = taskOn(stage);
  return task === null ? null : confirmationOf(task, season, units);
}

/**
 * Draws the whole screen from one reading of the day.
 *
 * Answering lives here rather than a layer up, because this is the first place
 * that has a day at all: the instant an answer is filed against is the day's
 * own, and a layer that had to cope with there being no day yet would have to
 * invent one.
 */
function DayView({
  screen,
  day,
  units,
  onOpenGarden,
  onOpenTask,
}: DayViewProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const [seasonOpen, setSeasonOpen] = useState(false);
  const onStage = taskOn(screen.stage);
  const confirmation = confirmationOn(screen.stage, day.season, units);
  const answering = useAnswering(onStage, screen.at, day.today, undefined, confirmation);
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
            <NoticeStrip notice={screen.notice} onRetry={day.retry} today={day.today} />
          )}
          <StageView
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
            asksDegrees={confirmation !== null}
            offersLastOfIt={offersTheLastOfIt(onStage, day.season)}
            onAnswerWhen={answering.answerWhen}
            onDefer={answering.defer}
            onDone={answering.done}
            onFinish={answering.finish}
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
        sheet={day.sheet}
      />
    </View>
  );
}

/**
 * The Tasks tab.
 *
 * @param props.units - The gardener's two unit settings.
 * @param props.onOpenGarden - Moves to the Garden tab, which the quiet day offers.
 * @param props.onOpenTask - Pushes the task detail view over this screen.
 */
export function TasksScreen({
  units,
  onOpenGarden,
  onOpenTask,
  showing,
}: {
  readonly units: UnitPreferences;
  readonly onOpenGarden: () => void;
  readonly onOpenTask: (taskId: string) => void;
  /**
   * Whether this is the screen in front of the gardener.
   *
   * The tab a gardener leaves stays mounted behind the one they went to, so a
   * screen that is drawn is not the same thing as a screen that is read. Only
   * the strip reads this, and only to write the plan-moved line down as said.
   */
  readonly showing: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const day = useDay(units);
  const screen = day.screen;
  // The one thing the strip does as well as say something. The line about a
  // rebuilt plan is said once, on the first day the day is seen after it, so
  // the day that draws it is the day that writes it down. See `use-plan-moved.ts`.
  usePlanMoved(screen?.notice ?? null, day.today, showing);

  // No skeleton, ever. The plan and the forecast are cached, so this screen
  // opens on the day it already had; the only read is what the gardener
  // answered, and it takes a frame.
  if (screen === null) return <View style={styles.page} />;

  return (
    <DayView
      day={day}
      onOpenGarden={onOpenGarden}
      onOpenTask={onOpenTask}
      screen={screen}
      units={units}
    />
  );
}
