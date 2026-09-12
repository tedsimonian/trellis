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
  PUT_IT_SOMEWHERE_ELSE,
  REST_SENTENCE,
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
import type { Season } from '../day/season';
import type { Removal } from '../removal/ask';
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
import { usePlanMoved } from '../day/use-plan-moved';
import { useRestOffered } from '../day/use-rest-offered';
import type { ComingBack } from '../garden/coming-back';
import type { RestOffer } from '../garden/offer-to-rest';
import type { Notice } from '../notice';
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
    // `voice-is-it-finished.html` draws its two answers as a pair and then puts
    // `Not today` 4dp further down, which is the one place in this footer that
    // parts from the even stack: the pair are the two answers to the question
    // and the deferral is not a third.
    deferralUnderAPair: { marginTop: tokens.space.xs },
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
 * True where the card on the stage leads nowhere, which is every question.
 *
 * A question is drawn without the handler rather than with one that opens
 * nothing. The task detail view explains a job and offers the same primary
 * control as the card; a question has neither, and a card that reported itself
 * as a button and then did nothing would be exactly the control this product
 * refuses to draw.
 *
 * **All three of the engine's questions lead nowhere, and only one of them is
 * drawn as a gap in the record.** The question about a crop being finished and
 * the question about what a plant looks like both carry a real window and a real
 * status line, so each is an ordinary card in every way but this;
 * `day/finished.ts` and `day/confirmation.ts` say why they lead nowhere anyway.
 *
 * @param question - The question the job on the stage is, or null on work.
 * @param asksIfCropIsFinished - True where the job is the third of the three.
 * @returns True where the card opens nothing.
 */
function leadsNowhere(question: Confirmation | null, asksIfCropIsFinished: boolean): boolean {
  return asksIfCropIsFinished || question !== null;
}

/** The card on the stage: a question, or a job that opens the detail view. */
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
  /** True where the card is the way into the task detail view. */
  readonly opens: boolean;
  /**
   * The answers drawn inside the card, which is the question about a job alone.
   *
   * Empty on every other card, the other two questions included: theirs are in
   * the day's foot. `day/confirmation.ts` decides which of the two it is.
   */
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

/** The stage: a job, a confirmation, or the statement that there is no job. */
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
  /** True where the job on the stage is the question about a crop being finished. */
  readonly asksIfCropIsFinished: boolean;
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

/**
 * Everything the footer needs to hand one job over, which two components share.
 *
 * One type rather than two lists of the same twelve, because `FooterView`
 * forwards every one of them to `WorkingFooter` and a props list written twice
 * is a props list that drifts the first time either is edited.
 */
interface AnswerControls {
  readonly asking: boolean;
  /**
   * True when the job on the stage is the question about a job.
   *
   * Its two degrees are drawn inside the card, which `voice-confirmation.html`
   * states outright, so the footer has nothing to offer beside them. A primary
   * here would be a third answer competing with the two real ones, and the quiet
   * one would be a deferral of a question that costs nothing to leave: the card
   * is explicit that missing a confirmation costs nothing except that the record
   * stays open. The card's own quiet control is the unsure route, which is a
   * photograph and is not built.
   *
   * It reads the question rather than the presence of degrees, because the other
   * of the two questions in the `observe.confirm` family carries degrees too and
   * draws them here.
   */
  readonly asksAboutAJob: boolean;
  /**
   * The answers to the question about what a plant looks like, or none.
   *
   * They are in the footer, where every other card's answers are, because that
   * question is work with a real window rather than a gap in the record.
   * `day/confirmation.ts` decides which question is which and holds the words.
   */
  readonly observationDegrees: readonly ConfirmationDegree[];
  /**
   * True where the job on the stage is the question about a crop being finished.
   *
   * It carries its own two answers instead of the ordinary trio, which is why
   * this is a state of the footer rather than another control in it. Decided by
   * `day/finished.ts` off the family the template belongs to, never here.
   */
  readonly asksIfCropIsFinished: boolean;
  /**
   * True where the gardener can say this harvest was the last of it.
   *
   * Decided by `day/last-of-it.ts` off the crop's own record, never here: this
   * draws the control and holds no rule about which crops carry it.
   */
  readonly offersLastOfIt: boolean;
  /**
   * True where the job on the stage moves the plant to another container.
   *
   * Decided by `day/moving.ts` off the family the template belongs to, never
   * here: this draws the control and holds no rule about which cards carry it.
   * It never coincides with `offersLastOfIt`, because the families that move a
   * plant and the family that is picked again and again are different families.
   */
  readonly offersMove: boolean;
  /** True once the job on the stage is past its own window, which renames the primary. */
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
  asksAboutAJob,
  asksIfCropIsFinished,
  observationDegrees,
  onAnswerDegree,
  onAnswerWhen,
  onDefer,
  onFinished,
  onMoreToCome,
  onPickADay,
  ...work
}: AnswerControls): React.JSX.Element | null {
  if (asking) return <WhenQuestion onAnswer={onAnswerWhen} onPickADay={onPickADay} />;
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

/**
 * The ordinary trio, which is what a card asks for when it is asking for work.
 *
 * Its own component so that `WorkingFooter` stays a list of which state the
 * footer is in, rather than that list plus one state drawn inline.
 */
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

/**
 * The footer under the question about what a plant looks like.
 *
 * Both answers are choice controls rather than a primary and a quiet one,
 * because neither of them is the answer the screen is asking for: the gardener
 * is being asked to go and look, and what they come back with is a fact about
 * the plant rather than a job done or not done. `component-controls.html` puts
 * exactly that on the choice control, and the pair `day/confirmation.ts` holds
 * is drawn in its own order rather than reordered here.
 *
 * `Not today` sits under both in the same 4dp step the other pair takes, and for
 * the same reason: the two answers are the answers and the deferral is not a
 * third. It costs the gardener nothing, because the engine asks again when the
 * window it set runs out.
 */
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

/**
 * The footer under the question about a crop being finished.
 *
 * `voice-is-it-finished.html` draws it as a pair and then the deferral: the ink
 * primary is the answer the screen is asking for, the quiet one beside it is the
 * answer that leaves everything as it was, and `Not today` under both is the
 * deferral every card in this product carries.
 *
 * It replaces the ordinary trio rather than adding to it, because there is no
 * `Done` to give: the job is going out to look, and *It is finished* and *There
 * is more to come* are the two things the gardener can come back and say. It is
 * the footer rather than the card, unlike a confirmation's degrees, because that
 * is where the card draws it, and because this job carries a real window and a
 * real status line and is an ordinary card in every other way.
 */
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
  readonly onTakeOut: (removal: Removal) => void;
  /** Pushes the screen the offer band opens, which asks about one bed. */
  readonly onOfferRest: (offer: RestOffer) => void;
  /** Pushes the screen the coming-back band opens, which asks about one bed. */
  readonly onComingBack: (question: ComingBack) => void;
  /** Pushes the screen that asks where a plant the job moved is standing now. */
  readonly onMovePlant: (taskId: string) => void;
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
 * What pressing the strip does, which is nothing on six of the eight bands.
 *
 * The offer is one of the two that open a screen, and the bed it opens it about
 * is named on the notice itself rather than looked up again: the band and the
 * screen behind it have to be about one bed, and a second reading of which bed
 * is owed an offer could answer differently on the frame after it was drawn.
 *
 * @param notice - What the strip is saying.
 * @param onOfferRest - What the offer band opens.
 * @returns The press, or null.
 */
function offerPress(notice: Notice, onOfferRest: (offer: RestOffer) => void): (() => void) | null {
  if (notice.kind !== 'offer') return null;
  const offer = notice.offer;
  return () => {
    onOfferRest(offer);
  };
}

/**
 * The same again for the band that asks about a bed the product rested.
 *
 * The question travels on the notice for the reason the offer does: the band and
 * the screen behind it have to name one bed, and the words the gardener pressed
 * are the words they should arrive at.
 *
 * @param notice - What the strip is saying.
 * @param onComingBack - What the coming-back band opens.
 * @returns The press, or null.
 */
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
  onTakeOut,
  onOfferRest,
  onComingBack,
  onMovePlant,
}: DayViewProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const [seasonOpen, setSeasonOpen] = useState(false);
  const onStage = taskOn(screen.stage);
  const confirmation = confirmationOn(screen.stage, day.season, units);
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
            asksAboutAJob={confirmation?.asks === 'job'}
            asksIfCropIsFinished={aboutBeingFinished}
            observationDegrees={degreesInTheFoot(confirmation)}
            offersLastOfIt={offersTheLastOfIt(onStage, day.season)}
            offersMove={moveOfferedBy(onStage, day.season) !== null}
            onAnswerDegree={answering.answerDegree}
            onAnswerWhen={answering.answerWhen}
            onDefer={answering.defer}
            onDone={answering.done}
            onFinish={answering.finish}
            onFinished={() => {
              answering.sayFinished();
              // The second question, and it is a second question rather than the
              // app refusing to believe the first answer: a gardener who leaves a
              // bolted crop standing for the seed says yes here and no there, and
              // both answers are correct. `voice-is-it-finished.html` states it,
              // and taking a plant out is destructive, so it goes through the one
              // confirmation every destructive act in this product goes through.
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
  onTakeOut,
  onOfferRest,
  onComingBack,
  onMovePlant,
  showing,
}: {
  readonly units: UnitPreferences;
  readonly onOpenGarden: () => void;
  readonly onOpenTask: (taskId: string) => void;
  /** Pushes the screen the offer band opens, which asks about one bed. */
  readonly onOfferRest: (offer: RestOffer) => void;
  /**
   * Pushes the screen the coming-back band opens, which asks about one bed.
   *
   * A second door of the same shape rather than a widening of the one above,
   * because the two bands carry different things and open different screens.
   */
  readonly onComingBack: (question: ComingBack) => void;
  /**
   * Pushes the screen that asks where a plant the job moved is standing now.
   *
   * Passed in for the reason every other route is: no screen in this app knows
   * it is in a navigator. It carries the job's own identifier rather than the
   * plant, because the screen behind it reads the day again to find out which
   * plant that job is about and whether it still moves one.
   */
  readonly onMovePlant: (taskId: string) => void;
  /**
   * Opens the confirmation over this screen, about one plant.
   *
   * The one door this screen has into the destructive surface, and it is the
   * fourth caller of it rather than a second pattern. Passed in for the reason
   * every other route is: no screen in this app knows it is in a navigator.
   */
  readonly onTakeOut: (removal: Removal) => void;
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
  // The same thing again for the offer band, and the reason it is separate is
  // that the two write different fields on different rows: one is the season's
  // own note that the plan-moved line was said, and this is a date on one bed.
  useRestOffered(screen?.notice ?? null, day.today, showing);

  // No skeleton, ever. The plan and the forecast are cached, so this screen
  // opens on the day it already had; the only read is what the gardener
  // answered, and it takes a frame.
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
      units={units}
    />
  );
}
