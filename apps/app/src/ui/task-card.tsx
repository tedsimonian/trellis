import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  STATUS_BASE_ROLE,
  STATUS_INK_ROLE,
  statusKicker,
  statusRole,
  type StatusRole,
} from '../day/card';
import { isConfirmation, type ConfirmationDegree } from '../day/confirmation';
import { freezingFigures, markFreezing } from '../day/frost';
import { overdueLine, windowBar } from '../day/window';
import { textStyle, useScheme, useThemed } from '../theme';
import { ChoiceButton } from './controls';
import { elevation } from './elevation';
import { FrostMarkedText } from './frost';
import { Pressable } from './pressable';
import { StatusLine } from './status-line';
import { WindowBar } from './window-bar';
import { PROSE_MEASURE } from './prose';

/**
 * The task card.
 *
 * At most five things: a 4dp status rule, a headline, a body, one status line
 * and one window bar. A sixth element is how a card becomes a list. There is no
 * urgency badge, because kind and urgency are the same axis in this system and
 * the rule colour already says which kind of pressure the job is under.
 *
 * **Where the status line sits is the whole of the difference between the two
 * surfaces.** On the day it is a kicker above the headline, saying when the job
 * runs out, because the day hands over one job at a time and the gardener is
 * deciding whether this is the morning for it. In a list it stays under the
 * prose and appears only where a job is late, because a list is read for what
 * is in it rather than for when each row expires. `timeline-task-card.html`
 * draws the second and the prototype's own season screen draws the first.
 *
 * `onPress` is how the card becomes the way into the task detail view. Without
 * it the card is a View and a tap does nothing, which is what every surface
 * drawing a card outside the day wants.
 *
 * **A figure below freezing in the body takes the frost colour**, and the frost
 * glyph sits on the window bar's tag beside the word. The card needs the
 * gardener's unit settings for that and takes them as a prop: which figures are
 * below freezing is decided on the stored value, but where they sit in the
 * sentence depends on how they were written.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    // A card that sits above the canvas, which is the one elevation the day uses.
    // Separation is still a line and a tonal step: in the dark palette the step
    // between the card and the canvas is small, and the system says outright that
    // no component may depend on its shadow being visible. The padding is graded
    // rather than uniform, which is what stops the headline and the body reading
    // as two separate blocks.
    card: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
      // The half of the raised token this platform reads. See `elevation`.
      ...elevation('raised'),
    },
    // One step for every urgency, on either surface. Urgency 5 is told apart by
    // its rule colour and by the inline action, never by a larger headline, and
    // `actionTitle` is the action moment, which is a whole screen asking for one
    // thing and is not a surface this slice draws.
    //
    // Which step the two surfaces take is the captain's answer of 2026-08-11,
    // decision `job-headline-family`, which split the question by surface rather
    // than by family. A headline in a list stays in the text family, at the step
    // it was already drawn at.
    headline: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    // The other half of that answer. On the day one job is shown at a time and
    // that job is the subject of the whole screen, so the headline is the
    // narrative subject rather than an instruction in a list, and it takes the
    // serif step the day's stage is set in: `displayStage` at 28, which is what
    // the nine screen cards draw `.job h4` in.
    headlineOnTheDay: {
      ...textStyle('displayStage'),
      color: color('text.primary', scheme),
    },
    // The status rule. The heavy weight as a left border on the card itself,
    // which is the use the system names when it teaches that weight: the status
    // rule down the side of a card.
    rule: {
      borderLeftWidth: tokens.border.heavy,
    },
    // The confirmation's own box, which `voice-confirmation.html` draws as a
    // dashed 2dp border in `border.strong` in place of the solid hairline and
    // the 4dp status rule. Dashed because a question about a job is not a job:
    // the card is stating that the record has a gap in it rather than that
    // something is due, and every other card in the product is solid.
    //
    // The other of the two in the `observe.confirm` family does not take it.
    // Asking what a plant looks like is work with a real window, so
    // `voice-what-does-it-look-like.html` draws it as an ordinary card and puts
    // its answers in the day's foot; the box follows the answers, because a
    // dashed box with nothing in it would be the card promising a question it no
    // longer holds.
    questionRule: {
      borderColor: color('border.strong', scheme),
      borderLeftWidth: tokens.border.meaningful,
      borderStyle: 'dashed',
      borderWidth: tokens.border.meaningful,
    },
    // The degrees, stacked. The card's own gap of eight, which is the spacing
    // scale's xs step, and sixteen above them, which is md. Both are the
    // drawing's own figures and both land on the scale.
    degrees: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    // The kicker over the headline on the day. `component-status-line.html`
    // draws twelve under it, which is the spacing scale's sm step exactly.
    kicker: {
      marginBottom: tokens.space.sm,
    },
    status: {
      ...textStyle('bodyMedium'),
      marginTop: tokens.space.xs,
    },
    // Pressed, the card steps down the ink ramp rather than fading, for the same
    // reason every control here does: fading drops the contrast of the thing the
    // gardener is looking at, at the moment they are looking at it.
    cardPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    window: {
      marginTop: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The answers to a question, where the card is the one that draws them.
 *
 * Its own component so that `TaskCard` reads as the five things a card is,
 * rather than those five plus one of them assembled inline. Empty on every other
 * card, and empty on the question about a plant, whose answers are in the day's
 * foot; `day/confirmation.ts` decides which of the two a question is.
 *
 * @param props.degrees - The answers, in the order the day decided them.
 * @param props.onAnswer - What one of them being pressed hands back.
 */
function CardAnswers({
  degrees,
  onAnswer,
}: {
  readonly degrees: readonly ConfirmationDegree[];
  readonly onAnswer: ((degree: ConfirmationDegree) => void) | undefined;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (degrees.length === 0) return null;
  return (
    <View style={styles.degrees}>
      {degrees.map((degree) => (
        <ChoiceButton
          key={degree.label}
          label={degree.label}
          onPress={() => {
            onAnswer?.(degree);
          }}
        />
      ))}
    </View>
  );
}

/**
 * What sits under the prose: the window bar, a closed window's sentence, or none.
 *
 * Three states rather than two, and the third became reachable on 31 August
 * 2026. The bar is withheld for the two questions `isConfirmation` names and the
 * gate is the family rather than the urgency: it is true of the
 * `observe.confirm` family and of nothing else, so the question about whether a
 * crop is finished, which is the `end_of_life` family, keeps its bar:
 * `voice-is-it-finished.html` says so outright, that "it takes a real window, a
 * real status line, a real window bar and a real place in the day's stack". A
 * confirmation is about a job that has already been and gone, so a bar counting
 * down the question would be measuring the wrong thing, and the observation's
 * bar is withheld on a measurement `voice-what-does-it-look-like.html` states in
 * its own words: "With the bar, the longest question on a frost day overflows
 * the floor stage by 59dp and by 93 with a three-line headline. Without it,
 * both fall to 13 and 47, and at 412 this arrangement overflows by nothing at
 * all in all eight of its cases there, where six of the eight overflow with the
 * bar." The same card refuses the urgency reading by name: "The task card was
 * read as giving an urgency 3 card no bar, and it gives no such thing: its
 * urgency table names what each rung adds to the card below it, and both of
 * that card's own drawn urgency 3 specimens carry a full window bar with ends,
 * a spent hatch and a legend."
 * Before that the only bar-less card in a list was one whose window had closed,
 * so the sentence could be stated wherever the bar was absent; stating it over a
 * question with four days left would be the card inventing a deadline it has
 * just refused to draw, which is what `overdueLine` answers null for.
 *
 * @param props.task - The released task.
 * @param props.at - The instant the day is being drawn at.
 * @param props.onTheDay - True on the day, where the kicker carries the deadline.
 * @param props.role - The status hue, which writes the sentence.
 * @param props.kickerPhrase - What the kicker above already said, or null.
 */
function CardFoot({
  task,
  at,
  onTheDay,
  role,
  kickerPhrase,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly onTheDay: boolean;
  readonly role: StatusRole;
  readonly kickerPhrase: string | null;
}): React.JSX.Element | null {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const bar = isConfirmation(task) ? null : windowBar(task, at);
  if (bar !== null) {
    return (
      <View style={styles.window}>
        {/* The kicker and the bar's legend answer the same question, and on the
            last day or two of a window they answer it with the same sentence.
            The kicker keeps it, because it is the line the eye reaches first. */}
        <WindowBar bar={bar} statedAbove={kickerPhrase === bar.sentence} />
      </View>
    );
  }
  // A late job has no bar to draw, and on the day the kicker above the headline
  // has already said how many days past. Saying it twice on one card would be
  // the card arguing with itself.
  const late = onTheDay ? null : overdueLine(task, at);
  if (late === null) return null;
  return (
    <Text style={[styles.status, { color: color(STATUS_INK_ROLE[role], scheme) }]}>{late}</Text>
  );
}

/**
 * Which surface a card is on.
 *
 * `day` is the season screen, where one job is shown at a time. `elsewhere` is
 * every list of cards, such as the jobs under a space.
 */
export type TaskCardSurface = 'day' | 'elsewhere';

/**
 * Draws one task card at the size the surface it is on hands it over at.
 *
 * `surface` is the whole of that difference and nothing else reads it. It
 * defaults to `elsewhere`, because a card in a list is the common case and a
 * caller that says nothing is drawing one: the day is the single surface that
 * shows one job on its own, and it says so.
 *
 * @param props.task - The released task, already written in the gardener's units.
 * @param props.at - The instant the day is being drawn at.
 * @param props.units - The gardener's two unit settings, which the body was written in.
 * @param props.surface - Which surface the card is on, which decides its headline step.
 * @param props.onPress - Where the card leads, or nothing where it leads nowhere.
 */
export function TaskCard({
  task,
  at,
  units,
  surface = 'elsewhere',
  onPress,
  degrees = [],
  onAnswer,
}: {
  readonly task: Task;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly surface?: TaskCardSurface;
  readonly onPress?: () => void;
  /**
   * The answers to the question about a job, or empty on every other card.
   *
   * `voice-confirmation.html` draws that one question's answers inside the card
   * rather than in the footer, so they are a state of this component rather than
   * a component of their own: "three 56dp controls stacked vertically with 8dp
   * between them, inside the task card on the day stage". `day/confirmation.ts`
   * is what decides there are two of them and what each one settles.
   *
   * The engine's other two questions leave this empty and draw their answers in
   * the day's foot, which is where every other card's answers are. Which of them
   * a question is decides where the answers go, and it is decided once, in
   * `day/confirmation.ts`.
   */
  readonly degrees?: readonly ConfirmationDegree[];
  readonly onAnswer?: (degree: ConfirmationDegree) => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const onTheDay = surface === 'day';
  const role = statusRole(task, at);
  const asking = degrees.length > 0;
  const kicker = onTheDay ? statusKicker(task, at) : null;
  const box = asking
    ? [styles.card, styles.questionRule]
    : [styles.card, styles.rule, { borderLeftColor: color(STATUS_BASE_ROLE[role], scheme) }];

  const content = (
    <>
      {kicker === null ? null : (
        <View style={styles.kicker}>
          <StatusLine mark={kicker.mark} phrase={kicker.phrase} role={kicker.role} />
        </View>
      )}
      <Text style={onTheDay ? styles.headlineOnTheDay : styles.headline}>{task.headline}</Text>
      <FrostMarkedText
        runs={markFreezing(task.card_body, freezingFigures(task, units))}
        style={styles.body}
      />
      <CardAnswers degrees={degrees} onAnswer={onAnswer} />
      <CardFoot
        at={at}
        kickerPhrase={kicker?.phrase ?? null}
        onTheDay={onTheDay}
        role={role}
        task={task}
      />
    </>
  );

  // A View where the card leads nowhere, rather than a Pressable with no
  // handler. A target that answers nothing is the one thing worse than no
  // target: it reports itself to a screen reader as a button.
  if (onPress === undefined) return <View style={box}>{content}</View>;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [box, pressed && styles.cardPressed]}
    >
      {content}
    </Pressable>
  );
}
