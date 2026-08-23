import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  BACK,
  COULD_NOT_DO_THIS_TODAY,
  KNOW_IT_WORKED,
  LAST_OF_IT,
  TAB_LABELS,
  THE_FIGURES,
  WHY_NOW,
} from '../day/copy';
import { jobKey } from '../day/day';
import { taskDetail, type TaskDetail } from '../day/detail';
import { offersTheLastOfIt } from '../day/last-of-it';
import { candidatesById, type Season } from '../day/season';
import type { DayScreen } from '../day/state';
import { useAnswering, type Answering } from '../day/use-answering';
import { useDay } from '../day/use-day';
import { HIDE_THE_REASON } from '../garden/copy';
import { textStyle, useThemed } from '../theme';
import { BackControl } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { Disclosure, DisclosureButton, OutlineButton, PrimaryButton } from '../ui/controls';
import { DayPickerSheet } from '../ui/day-picker';
import { FiguresTable } from '../ui/figures-table';
import { useFootPadding } from '../ui/screen-edges';
import { WhenQuestion } from '../ui/when-question';
import { WindowBar } from '../ui/window-bar';
import { PROSE_MEASURE } from '../ui/prose';
import { MissingAnswerScreen } from './missing-answer-screen';

/**
 * The task detail view: where a gardener goes when the card is not enough.
 *
 * The card says the one thing to do. This says exactly how to do it, with every
 * figure the crop record holds behind that job, the reason it is being asked for
 * now, and what the gardener should be able to see if it worked. It is the only
 * screen in the product allowed to be long, and it is closed by default so it
 * never reads that way.
 *
 * **The order is fixed**, because a gardener who opened this screen has one
 * question and the answer to it is almost always a number: the headline, the
 * same window bar the card carries, the whole instruction, the figures, the two
 * explanations behind their own controls, what success looks like, the action,
 * and the way out. Nothing on this screen opens another screen; both disclosures
 * expand in place, so every part of a job is one tap away and one tap back.
 *
 * **The headline is byte for byte the card's.** It is set at `titleLarge`, in
 * the text family, which is where the design system's own card for this screen
 * sets it. The day's stage is the one surface that promotes a headline to the
 * serif, and it does that because the job is the subject of the whole screen
 * there; here the job is the subject of a document about it.
 *
 * **The action is the card's action, said in the job's own words.** It is the
 * same control doing the same thing: it asks the same question of a job answered
 * after its window closed and files the same answer, through `useAnswering`,
 * which is the one place that flow lives. What it does not share is the label.
 * The captain settled that on 2026-08-17, decision `task-detail-primary-label`:
 * the day card says "Done" and this says "I have sown them". `jobPrimaryLabel` in
 * `day/copy.ts` holds the wording and the reasoning; `day/detail.ts` reads it,
 * because the screen draws what that module decides.
 * Answering closes this screen, because the job it is about has been answered.
 *
 * **This screen pays the phone's own bottom inset itself.** The tab bar is not
 * drawn while it is up, so nothing else on the screen is reserving room for
 * Android's navigation, and a control that ended level with the last of the
 * content would end under it.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The bar over the surface. `.appbar` on the detail card carries nothing but
    // the way back: no title, because the headline three lines below it is the
    // title and drawing it twice would say the job is two jobs.
    bar: {
      alignItems: 'center',
      flexDirection: 'row',
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // The escape at the foot of the screen, which is the same answer the card's
    // quiet control gives. It stands clear of the primary above it rather than
    // under its edge.
    escape: {
      marginTop: tokens.space.xs,
    },
    headline: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    instruction: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.primary', scheme),
      marginTop: tokens.space.md,
    },
    // The one block the screen is drawn in: the bar and everything under it
    // take the same left edge and the same width, and it fills. The figures
    // table is the part that feels it most, because each row is a label and a
    // figure at opposite ends of the container. It is a row rather than a run,
    // so the prose measure deliberately does not reach it; what a two-ended row
    // does on a wide screen belongs to the design system.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // A panel title, at the step the Garden tab already sets one: a legend over
    // a block, muted, and never a heading that competes with the job's own.
    panelTitle: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginBottom: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    primary: {
      marginTop: tokens.space.lg,
    },
    // The reason, which is the second of the two disclosures. A hairline above
    // it is what separates the how from the why: they are two different
    // questions from two different gardeners, and the rule says so without a
    // heading over either.
    reason: {
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      marginTop: tokens.space.xs,
      paddingTop: tokens.space.sm,
    },
    scroll: {
      paddingHorizontal: tokens.layout.screenGutter,
    },
    success: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    window: {
      marginTop: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The figures, under their own legend, or nothing at all.
 *
 * A record that answered none of the questions draws no panel rather than an
 * empty one. A legend over nothing is the screen saying it has something it has
 * not got.
 */
function Figures({ rows }: { readonly rows: TaskDetail['figures'] }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (rows.length === 0) return null;
  return (
    <>
      <Text style={styles.panelTitle}>{THE_FIGURES}</Text>
      <FiguresTable columns="answerLed" rows={rows} />
    </>
  );
}

/**
 * The two explanations, each behind its own closed control.
 *
 * The how and the why are two different questions from two different gardeners,
 * and the hairline between them is what says so without a heading over either.
 */
function Explanations({
  technique,
  whyNow,
}: {
  readonly technique: TaskDetail['technique'];
  readonly whyNow: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      {technique === null ? null : (
        <Disclosure closed={technique.question} open={technique.hide} text={technique.method} />
      )}
      {whyNow === null ? null : (
        <View style={styles.reason}>
          <Disclosure closed={WHY_NOW} open={HIDE_THE_REASON} text={whyNow} />
        </View>
      )}
    </>
  );
}

/** Everything between the app bar and the action, in the order the system fixes. */
function DetailBody({ detail }: { readonly detail: TaskDetail }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { task } = detail;

  return (
    <>
      <Text style={styles.headline}>{task.headline}</Text>
      {detail.bar === null ? null : (
        <View style={styles.window}>
          <WindowBar bar={detail.bar} />
        </View>
      )}
      <Text style={styles.instruction}>{detail.instruction}</Text>
      <Figures rows={detail.figures} />
      <Explanations technique={detail.technique} whyNow={detail.whyNow} />
      <Text style={styles.panelTitle}>{KNOW_IT_WORKED}</Text>
      <Text style={styles.success}>{task.success_criterion}</Text>
    </>
  );
}

/**
 * The action at the foot of the screen, which is the card's action in this job's
 * own words.
 *
 * The same primary component the card carries, the same question a job answered
 * after its window closed is asked, and the same quiet way out, all through the
 * one hook that files an answer. The label is the one thing that differs, and it
 * is handed down already decided.
 *
 * **The answer that ends a plant is on both surfaces, in the same words.** The
 * design system is explicit that the card and this screen are one action, so a
 * gardener who opened the job to read what it asks of them must be able to
 * finish it here rather than going back for a control that was on the other
 * screen. It stays the boundary control in both places; see `WorkingFooter` in
 * `screens/tasks-screen.tsx`.
 */
function DetailFooter({
  answering,
  label,
  offersLastOfIt,
}: {
  readonly answering: Answering;
  /** What the primary says, from `TaskDetail`. */
  readonly label: string;
  /** True where the gardener can say this harvest was the last of it. */
  readonly offersLastOfIt: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (answering.asking) {
    return (
      <View style={styles.primary}>
        <WhenQuestion onAnswer={answering.answerWhen} onPickADay={answering.pickADay} />
      </View>
    );
  }
  return (
    <>
      <View style={styles.primary}>
        <PrimaryButton label={label} onPress={answering.done} />
      </View>
      {offersLastOfIt ? (
        <View style={styles.primary}>
          <OutlineButton label={LAST_OF_IT} onPress={answering.finish} />
        </View>
      ) : null}
      <View style={styles.escape}>
        <DisclosureButton label={COULD_NOT_DO_THIS_TODAY} onPress={answering.defer} />
      </View>
    </>
  );
}

/** The bounded list of days a late job can be filed on, or nothing. */
function PickerOver({ answering }: { readonly answering: Answering }): React.JSX.Element | null {
  if (answering.picker === null) return null;
  return (
    <DayPickerSheet
      onDismiss={answering.dismissPicker}
      onPick={(date) => {
        answering.answerWhen({ kind: 'picked', date });
      }}
      picker={answering.picker}
    />
  );
}

/** One job the day is still asking for, with the two instants it settled on. */
interface JobOnTheDay {
  readonly task: Task;
  readonly at: Date;
  /** The instant an answer given here is judged against. `DayScreen.answeringAt`. */
  readonly answeringAt: Date;
}

/**
 * The job the day is still asking for that this screen was opened on, or null.
 *
 * **The card behind the null makes a claim about the day, so the question asked
 * here has to be a question about the day.** Its sentence is "the day I am
 * holding now does not carry it", and anything narrower than the day makes that
 * false while the day behind the screen is still handing the gardener the job:
 * the stage is only the first unanswered job, the stack behind the stage is
 * capped at `dayMaxCards`, and a candidate identifier is keyed on the day the
 * engine generated it. Each of those is a cheaper check, and none of them
 * answers the question the sentence asks.
 *
 * So the two things it reads are the two the repository already owns for those
 * questions. `jobsOn` in `day/day.ts` is what a day is still asking for, ordered
 * and uncapped and with both readings of the answer log already taken; the day
 * hands it down through `useDay` rather than this screen assembling a second
 * reading of one day. `jobKey` is what tells one job from another across days,
 * which the counted line and the season sheet already read, so a job re-issued
 * tomorrow morning under a new identifier is recognised as the same work.
 *
 * A season that no longer holds the opened identifier at all has no key to
 * compare against, and the honest answer there is that the day has moved on.
 *
 * @param season - The season the day was built from.
 * @param openJobs - Every job that day is still asking for.
 * @param taskId - The job the card handed over.
 * @returns The day's own reading of that job, or null.
 */
function theDayStillCarries(
  season: Season,
  openJobs: readonly Task[],
  taskId: string,
): Task | null {
  const opened = candidatesById(season).get(taskId);
  if (opened === undefined) return null;
  const key = jobKey(opened);
  return openJobs.find((task) => jobKey(task) === key) ?? null;
}

/**
 * What this screen has in front of it, which is one of three things.
 *
 * **`reading` and `moved-on` are two different absences and drawing them alike
 * is the defect this answer exists to end.** The day is read from device storage
 * and takes a frame, and that frame is the canvas: nothing is known yet, so
 * there is nothing honest to say. The day having moved on from the job is not
 * that at all. The app's one clock reads again when the app comes back to the
 * gardener's hand and when the phone's calendar turns over, either of which
 * rebuilds the day with no answer filed and so with nothing to close this screen
 * with. It drew the same empty canvas until 23 August 2026, and the bar went
 * with it: no heading, no words and no drawn way off, with the tab bar hidden
 * because a screen is pushed. That is the shape `MissingAnswerScreen` was built
 * for on 19 August in the Garden stack.
 *
 * **Which of the two it is comes from the day and never from the stage**; see
 * `theDayStillCarries` above for the whole of that. The job it hands back is the
 * day's own reading of the work rather than the one the card was drawn from, so
 * a job re-issued this morning is answered against the candidate this morning
 * released.
 *
 * The job answered on this screen is neither absence: `useAnswering` files the
 * answer and closes the screen in one handler, so React commits the pop and the
 * rebuilt day together and this is never asked in between.
 *
 * Both instants travel with the job rather than being read again, because every
 * figure of time on this screen has to come out of the same reading the card
 * behind it came out of. They are two readings of one clock and not two clocks:
 * `at` is the day being drawn and `answeringAt` is the day being lived, and the
 * screen draws with the first and answers with the second.
 *
 * @param screen - The day, or null until device storage has been read.
 * @param season - The season that day was built from.
 * @param openJobs - Every job that day is still asking for, or null while reading.
 * @param taskId - The job the card handed over.
 * @returns The job, or which of the two absences this is.
 */
function jobInFront(
  screen: DayScreen | null,
  season: Season,
  openJobs: readonly Task[] | null,
  taskId: string,
): JobOnTheDay | Absence {
  if (screen === null || openJobs === null) return 'reading';
  const task = theDayStillCarries(season, openJobs, taskId);
  return task === null ? 'moved-on' : { task, at: screen.at, answeringAt: screen.answeringAt };
}

/**
 * Which of the two ways this screen can have no job in front of it.
 *
 * A string union rather than null, so the two can never be folded back into one
 * answer by a later edit: the whole defect was that they already had been.
 */
type Absence = 'reading' | 'moved-on';

/** What the drawn screen needs, once the job behind it is known to exist. */
interface TaskInFullProps extends JobOnTheDay {
  /** The season the job came out of, which the figures table reads. */
  readonly season: Season;
  /** Today, as the phone's own calendar states it, which an answer is filed against. */
  readonly today: string;
  readonly units: UnitPreferences;
  readonly onClose: () => void;
}

/**
 * The screen itself, drawn against a job that exists.
 *
 * Separate from the component below so that the question of whether there is a
 * job at all is asked once, in one place, and never again on the way down. A
 * screen that carried a job which might be absent would answer it at every
 * figure it drew.
 */
function TaskInFull({
  task,
  at,
  answeringAt,
  season,
  today,
  units,
  onClose,
}: TaskInFullProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const answering = useAnswering(task, answeringAt, today, onClose);

  // The screen's own gap under the last control, above whatever the phone
  // reserves for its own navigation. The tab bar is not drawn here, so this is
  // the only thing paying that inset. See `useFootPadding`.
  const footPadding = useFootPadding(tokens.space.lg);
  // Built once and read twice: the body draws from it and the primary at the
  // foot takes its words from it, and the two are one decision about one job.
  const detail = taskDetail(season, task, at, units);

  return (
    <View style={styles.page}>
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          <BackControl label={BACK} onPress={onClose} />
        </View>
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: footPadding }]}>
          <DetailBody detail={detail} />
          <DetailFooter
            answering={answering}
            label={detail.primaryLabel}
            offersLastOfIt={offersTheLastOfIt(task, season)}
          />
        </ScrollView>
      </ContentBlock>
      <PickerOver answering={answering} />
    </View>
  );
}

/**
 * The task detail view.
 *
 * @param props.taskId - The job this screen is about, which the card handed over.
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 * @param props.onClose - The way back to the day.
 */
export function TaskDetailScreen({
  taskId,
  units,
  onClose,
}: {
  readonly taskId: string;
  readonly units: UnitPreferences;
  readonly onClose: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const day = useDay(units);
  const inFront = jobInFront(day.screen, day.season, day.openJobs, taskId);

  // The canvas, for the one frame device storage takes. Nothing is known yet, so
  // a card saying the day has moved on would be a claim about a day nobody has
  // read.
  if (inFront === 'reading') return <View style={styles.page} />;

  // The day really has moved on, and the gardener is told so on the frame every
  // pushed screen is drawn in, with the way back in the bar over it.
  if (inFront === 'moved-on') {
    return (
      <MissingAnswerScreen
        backLabel={BACK}
        missing="job"
        onBack={onClose}
        title={TAB_LABELS.tasks}
      />
    );
  }

  return (
    <TaskInFull
      answeringAt={inFront.answeringAt}
      at={inFront.at}
      onClose={onClose}
      season={day.season}
      task={inFront.task}
      today={day.today}
      units={units}
    />
  );
}
