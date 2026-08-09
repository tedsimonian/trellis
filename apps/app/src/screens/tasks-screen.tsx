import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import {
  ADD_A_NOTE,
  DONE,
  NOT_TODAY,
  REST_HEADING,
  REST_SENTENCE,
  countedLine,
  finishedSentence,
} from '../day/copy';
import type { NextThing } from '../day/day';
import type { DayScreen, Stage } from '../day/state';
import { useDay } from '../day/use-day';
import { useThemed } from '../theme';
import { ChoiceButton, CountedLine, PrimaryButton, QuietButton } from '../ui/controls';
import { DateHeader } from '../ui/date-header';
import { DayProgress } from '../ui/day-progress';
import { NoticeStrip, Statement } from '../ui/statements';
import { TaskCard } from '../ui/task-card';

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
 * Two things are drawn here that the design system puts elsewhere, and both are
 * waiting on a surface this slice does not build. The Season control in the app
 * bar and the counted line both lead to the season sheet, which is the one
 * surface that shows a whole season at once; the counted line still states its
 * number, because that number is what stops holding work back from being a lie.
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

/** The stage: a job, a confirmation, or the statement that there is no job. */
function StageView({
  stage,
  at,
  next,
}: {
  readonly stage: Stage;
  readonly at: Date;
  readonly next: NextThing | null;
}): React.JSX.Element {
  if (stage.kind === 'working') return <TaskCard at={at} task={stage.task} />;
  if (stage.kind === 'finished') {
    return <Statement next={next} sentence={finishedSentence(stage.done, stage.heldBack)} />;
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
  onAnswer,
  onOpenDiary,
}: {
  readonly stage: Stage;
  readonly onAnswer: (answer: 'done' | 'not-today') => void;
  readonly onOpenDiary: () => void;
}): React.JSX.Element | null {
  if (stage.kind === 'working') {
    return (
      <>
        <PrimaryButton
          label={DONE}
          onPress={() => {
            onAnswer('done');
          }}
        />
        <QuietButton
          label={NOT_TODAY}
          onPress={() => {
            onAnswer('not-today');
          }}
        />
      </>
    );
  }
  if (stage.kind === 'rest') return <ChoiceButton label={ADD_A_NOTE} onPress={onOpenDiary} />;
  return null;
}

/**
 * Draws the whole screen from one reading of the day.
 *
 * @param props.screen - The day, as a value.
 * @param props.units - The gardener's two unit settings.
 * @param props.onAnswer - What answering the job on the stage does.
 * @param props.onRetry - What the failed state's one action does.
 * @param props.onOpenDiary - Where the quiet day's invitation leads.
 */
function DayView({
  screen,
  units,
  onAnswer,
  onRetry,
  onOpenDiary,
}: {
  readonly screen: DayScreen;
  readonly units: UnitPreferences;
  readonly onAnswer: (answer: 'done' | 'not-today') => void;
  readonly onRetry: () => void;
  readonly onOpenDiary: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const counted = countedLine(screen.heldBack);

  return (
    <View style={styles.page}>
      <DateHeader date={screen.date} units={units} weather={screen.weather} />
      <DayProgress segments={screen.progress} />
      <View style={styles.stage}>
        {screen.notice === null ? null : <NoticeStrip notice={screen.notice} onRetry={onRetry} />}
        <StageView at={screen.at} next={screen.next} stage={screen.stage} />
      </View>
      <View style={styles.footer}>
        <FooterView onAnswer={onAnswer} onOpenDiary={onOpenDiary} stage={screen.stage} />
        {counted === null ? null : <CountedLine label={counted} />}
      </View>
    </View>
  );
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
  const screen = day.screen;

  // No skeleton, ever. The plan and the forecast are cached, so this screen
  // opens on the day it already had; the only read is what the gardener
  // answered, and it takes a frame.
  if (screen === null) return <View style={styles.page} />;

  const stage = screen.stage;
  return (
    <DayView
      onAnswer={(answer) => {
        if (stage.kind === 'working') day.answer(stage.task.id, answer);
      }}
      onOpenDiary={onOpenDiary}
      onRetry={day.retry}
      screen={screen}
      units={units}
    />
  );
}
