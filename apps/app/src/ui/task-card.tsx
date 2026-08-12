import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  STATUS_BASE_ROLE,
  STATUS_INK_ROLE,
  statusKicker,
  statusRole,
  weatherTag,
} from '../day/card';
import type { ConfirmationDegree } from '../day/confirmation';
import { freezingFigures, markFreezing } from '../day/frost';
import { overdueSentence, windowBar } from '../day/window';
import { textStyle, useScheme, useThemed } from '../theme';
import { ChoiceButton } from './controls';
import { elevation } from './elevation';
import { FrostMarkedText } from './frost';
import { Pressable } from './pressable';
import { StatusLine } from './status-line';
import { WindowBar } from './window-bar';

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
    // the 4dp status rule. Dashed because a question is not a job: the card is
    // stating that the record has a gap in it rather than that something is
    // due, and every other card in the product is solid.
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
    // The kicker over the headline on the day. The drawing sets ten under it and
    // the spacing scale's neighbouring step is eight, so the step wins: `space`
    // is the token document's own vocabulary for a gap and a card is not the
    // place to spend a value the system does not carry.
    kicker: {
      marginBottom: tokens.space.xs,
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
   * The answers to a question, or empty on every other card.
   *
   * `voice-confirmation.html` draws them inside the job card rather than in the
   * footer, so they are a state of this component rather than a component of
   * their own: "three 56dp controls stacked vertically with 8dp between them,
   * inside the task card on the day stage". `day/confirmation.ts` is what decides
   * there are two of them and what each one settles.
   */
  readonly degrees?: readonly ConfirmationDegree[];
  readonly onAnswer?: (degree: ConfirmationDegree) => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const onTheDay = surface === 'day';
  const role = statusRole(task, at);
  const asking = degrees.length > 0;
  // A question draws no window bar. Its own window is how long the gardener has
  // to answer, and the design system's confirmation card states it nowhere: what
  // the card is about is the job that has already been and gone, and a bar
  // counting down the question would be measuring the wrong thing.
  const bar = asking ? null : windowBar(task, at);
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
      {degrees.length === 0 ? null : (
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
      )}
      {bar === null ? (
        // A late job has no bar to draw, and on the day the kicker above the
        // headline has already said how many days past. Saying it twice on one
        // card would be the card arguing with itself.
        onTheDay ? null : (
          <Text style={[styles.status, { color: color(STATUS_INK_ROLE[role], scheme) }]}>
            {overdueSentence(task, at)}
          </Text>
        )
      ) : (
        <View style={styles.window}>
          {/* The kicker and the bar's legend answer the same question, and on
              the last day or two of a window they answer it with the same
              sentence. The kicker keeps it, because it is the line the eye
              reaches first. */}
          <WindowBar
            bar={bar}
            statedAbove={kicker?.phrase === bar.sentence}
            tag={weatherTag(task)}
          />
        </View>
      )}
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
