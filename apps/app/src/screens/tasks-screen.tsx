import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { weekdayName } from '../day/calendar';
import {
  asksWhen,
  completionPicker,
  filedOn,
  type CompletionDay,
  type CompletionPicker,
} from '../day/completion';
import {
  ADD_A_NOTE,
  NOT_TODAY,
  REST_HEADING,
  REST_SENTENCE,
  countedLine,
  donePrimaryLabel,
  filedOnLine,
  finishedSentence,
} from '../day/copy';
import type { NextThing } from '../day/day';
import type { DayScreen, Stage } from '../day/state';
import { useDay } from '../day/use-day';
import type { AnswerDraft, CompletionSource } from '../record/answers';
import { useThemed } from '../theme';
import type { SeasonSheet } from '../season/sheet';
import { ChoiceButton, CountedLine, PrimaryButton, QuietButton } from '../ui/controls';
import { DateHeader } from '../ui/date-header';
import { DayProgress } from '../ui/day-progress';
import { DayPickerSheet } from '../ui/day-picker';
import { SeasonSheetView } from '../ui/season-sheet';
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
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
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

/** Which target an answer came from, which the record keeps and nothing reads yet. */
const SOURCE_OF: Readonly<Record<CompletionDay['kind'], CompletionSource>> = {
  'just-now': 'just-now',
  yesterday: 'yesterday',
  picked: 'picker',
};

/** The stage: a job, a confirmation, or the statement that there is no job. */
function StageView({
  stage,
  at,
  next,
  filed,
  units,
}: {
  readonly stage: Stage;
  readonly at: Date;
  readonly next: NextThing | null;
  readonly filed: string | null;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  if (stage.kind === 'working')
    return <TaskCard at={at} surface="day" task={stage.task} units={units} />;
  if (stage.kind === 'finished') {
    return (
      <Statement
        detail={filed === null ? null : filedOnLine(weekdayName(filed))}
        next={next}
        sentence={finishedSentence(stage.done, stage.heldBack)}
      />
    );
  }
  return <Statement detail={REST_SENTENCE} next={next} sentence={REST_HEADING} />;
}

/**
 * The footer, which is a different pair of controls in each state.
 *
 * Working hands over one job with two ways to answer it, and both advance the
 * stack. A quiet day offers the diary at the weight of an invitation, because
 * there is no job on the screen and nothing on it may look like one.
 */
function FooterView({
  stage,
  asking,
  windowClosed,
  onDone,
  onDefer,
  onAnswerWhen,
  onPickADay,
  onOpenDiary,
}: {
  readonly stage: Stage;
  readonly asking: boolean;
  /** True once the job on the stage is past its own window, which renames the primary. */
  readonly windowClosed: boolean;
  readonly onDone: () => void;
  readonly onDefer: () => void;
  readonly onAnswerWhen: (answer: CompletionDay) => void;
  readonly onPickADay: () => void;
  readonly onOpenDiary: () => void;
}): React.JSX.Element | null {
  if (stage.kind === 'working') {
    if (asking) return <WhenQuestion onAnswer={onAnswerWhen} onPickADay={onPickADay} />;
    return (
      <>
        <PrimaryButton label={donePrimaryLabel(windowClosed)} onPress={onDone} />
        <QuietButton label={NOT_TODAY} onPress={onDefer} />
      </>
    );
  }
  if (stage.kind === 'rest') return <ChoiceButton label={ADD_A_NOTE} onPress={onOpenDiary} />;
  return null;
}

/** What either sheet over the day needs, and nothing else. */
interface SheetsOverProps {
  /** The bounded list of days, or null while nothing is being filed late. */
  readonly picker: CompletionPicker | null;
  readonly onPicked: (date: string) => void;
  readonly onDismissPicker: () => void;
  /** True once one of the two controls that lead to the season has been pressed. */
  readonly seasonOpen: boolean;
  /** The whole season, or null until device storage has been read. */
  readonly sheet: SeasonSheet | null;
  readonly onCloseSeason: () => void;
}

/** Everything the screen needs beyond the day itself. */
interface DayViewProps extends SheetsOverProps {
  readonly screen: DayScreen;
  readonly units: UnitPreferences;
  readonly onOpenSeason: () => void;
  readonly asking: boolean;
  readonly filed: string | null;
  readonly onDone: () => void;
  readonly onDefer: () => void;
  readonly onAnswerWhen: (answer: CompletionDay) => void;
  readonly onPickADay: () => void;
  readonly onRetry: () => void;
  readonly onOpenDiary: () => void;
}

/**
 * Whatever is currently over the day.
 *
 * Two sheets, and never both: the completion picker is reached from inside a
 * job and the season sheet from the header or the counted line, and answering a
 * job is what closes the picker. They are drawn together because a sheet
 * belongs to the screen rather than to any one control on it.
 */
function SheetsOver(props: SheetsOverProps): React.JSX.Element {
  return (
    <>
      {props.picker === null ? null : (
        <DayPickerSheet
          onDismiss={props.onDismissPicker}
          onPick={props.onPicked}
          picker={props.picker}
        />
      )}
      {props.seasonOpen && props.sheet !== null ? (
        <SeasonSheetView onDismiss={props.onCloseSeason} sheet={props.sheet} />
      ) : null}
    </>
  );
}

/** Draws the whole screen from one reading of the day. */
function DayView(props: DayViewProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { screen } = props;
  const counted = countedLine(screen.heldBack, screen.heldBackHorizon);

  return (
    <View style={styles.page}>
      <DateHeader
        date={screen.date}
        onOpenSeason={props.onOpenSeason}
        units={props.units}
        weather={screen.weather}
      />
      <DayProgress segments={screen.progress} />
      <View style={styles.stage}>
        {screen.notice === null ? null : (
          <NoticeStrip notice={screen.notice} onRetry={props.onRetry} />
        )}
        <StageView
          at={screen.at}
          filed={props.filed}
          next={screen.next}
          stage={screen.stage}
          units={props.units}
        />
      </View>
      <View style={styles.footer}>
        <FooterView
          asking={props.asking}
          onAnswerWhen={props.onAnswerWhen}
          onDefer={props.onDefer}
          onDone={props.onDone}
          onOpenDiary={props.onOpenDiary}
          onPickADay={props.onPickADay}
          stage={screen.stage}
          windowClosed={windowClosedOn(screen)}
        />
        {counted === null ? null : <CountedLine label={counted} onPress={props.onOpenSeason} />}
      </View>
      <SheetsOver {...props} />
    </View>
  );
}

/** The job on the stage, or null in every other state. */
function taskOn(stage: Stage): Task | null {
  return stage.kind === 'working' ? stage.task : null;
}

/**
 * Whether the job on the stage is already past its own window.
 *
 * It is the same question the footer asks before it files an answer, so it is
 * the same function: the label on the primary and what pressing it does must
 * never disagree about where the job is.
 */
function windowClosedOn(screen: DayScreen): boolean {
  const task = taskOn(screen.stage);
  return task !== null && asksWhen(task, screen.at);
}

/**
 * The Tasks tab.
 *
 * @param props.units - The gardener's two unit settings.
 * @param props.onOpenDiary - Moves to the Diary tab, which the quiet day offers.
 */
export function TasksScreen({
  units,
  onOpenDiary,
}: {
  readonly units: UnitPreferences;
  readonly onOpenDiary: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const day = useDay(units);
  const [asking, setAsking] = useState(false);
  const [picking, setPicking] = useState(false);
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [filed, setFiled] = useState<string | null>(null);
  const screen = day.screen;

  // No skeleton, ever. The plan and the forecast are cached, so this screen
  // opens on the day it already had; the only read is what the gardener
  // answered, and it takes a frame.
  if (screen === null) return <View style={styles.page} />;

  const task = taskOn(screen.stage);

  const file = (answer: CompletionDay): void => {
    if (task === null) return;
    const effectiveOn = filedOn(answer, day.today);
    const draft: AnswerDraft = {
      answer: 'done',
      taskId: task.id,
      effectiveOn,
      answeredOn: day.today,
      source: SOURCE_OF[answer.kind],
    };
    day.answer(draft);
    setAsking(false);
    setPicking(false);
    // The consequence, made visible. It is stated only when the day it was filed
    // on is not today, because on today it would be saying nothing.
    setFiled(effectiveOn === day.today ? null : effectiveOn);
  };

  return (
    <DayView
      asking={asking}
      filed={filed}
      onAnswerWhen={file}
      onDefer={() => {
        if (task === null) return;
        day.answer({ answer: 'not-today', taskId: task.id, answeredOn: day.today });
        setAsking(false);
        setFiled(null);
      }}
      onDismissPicker={() => {
        setPicking(false);
      }}
      onDone={() => {
        if (task === null) return;
        // The question is only asked once the window has closed. A job finished
        // inside its window is filed on today and never asked, because asking
        // would make being on time cost more than being late.
        if (asksWhen(task, screen.at)) setAsking(true);
        else file({ kind: 'just-now' });
      }}
      onCloseSeason={() => {
        setSeasonOpen(false);
      }}
      onOpenDiary={onOpenDiary}
      onOpenSeason={() => {
        setSeasonOpen(true);
      }}
      onPickADay={() => {
        setPicking(true);
      }}
      onPicked={(date) => {
        file({ kind: 'picked', date });
      }}
      onRetry={day.retry}
      picker={picking && task !== null ? completionPicker(task, day.today) : null}
      screen={screen}
      seasonOpen={seasonOpen}
      sheet={day.sheet}
      units={units}
    />
  );
}
