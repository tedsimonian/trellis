import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { Task, UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import { statusRole, weatherTag, type StatusRole } from '../day/card';
import { freezingFigures, markFreezing } from '../day/frost';
import { overdueSentence, windowBar } from '../day/window';
import { textStyle, useScheme, useThemed } from '../theme';
import { elevation } from './elevation';
import { FrostMarkedText } from './frost';
import { Pressable } from './pressable';
import { WindowBar } from './window-bar';

/**
 * The task card.
 *
 * At most five things: a 4dp status rule, a headline, a body, one status line
 * and one window bar. A sixth element is how a card becomes a list. There is no
 * urgency badge, because kind and urgency are the same axis in this system and
 * the rule colour already says which kind of pressure the job is under.
 *
 * Four of the five are here. The fifth is the inline action urgency 5 carries,
 * and it is missing on purpose: its destination is the task detail view, which
 * is not drawn yet. The card body is what the gardener reads until that screen
 * exists, which is what the engine writes it for.
 *
 * `onPress` is how the card becomes the way into that screen. Without it the
 * card is a View and a tap does nothing, which is what every surface drawing a
 * card today wants.
 *
 * **A figure below freezing in the body takes the frost colour**, and the frost
 * glyph sits on the window bar's tag beside the word. The card needs the
 * gardener's unit settings for that and takes them as a prop: which figures are
 * below freezing is decided on the stored value, but where they sit in the
 * sentence depends on how they were written.
 */

/** The colour role each status hue fills its rule with. */
const RULE_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.base',
  cold: 'status.cold.base',
  due: 'status.due.base',
  growth: 'status.growth.base',
  rest: 'status.rest.base',
};

/** The colour role each status hue writes its overdue sentence in. */
const INK_ROLE: Readonly<Record<StatusRole, Parameters<typeof color>[0]>> = {
  late: 'status.late.ink',
  cold: 'status.cold.ink',
  due: 'status.due.ink',
  growth: 'status.growth.ink',
  rest: 'status.rest.ink',
};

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
    // The status rule. A 4dp left border on the card itself, which is what the
    // system specifies now that the app is on the New Architecture.
    rule: {
      borderLeftWidth: tokens.layout.statusRuleWidth,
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
}: {
  readonly task: Task;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly surface?: TaskCardSurface;
  readonly onPress?: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const role = statusRole(task, at);
  const bar = windowBar(task, at);
  const box = [styles.card, styles.rule, { borderLeftColor: color(RULE_ROLE[role], scheme) }];

  const content = (
    <>
      <Text style={surface === 'day' ? styles.headlineOnTheDay : styles.headline}>
        {task.headline}
      </Text>
      <FrostMarkedText
        runs={markFreezing(task.card_body, freezingFigures(task, units))}
        style={styles.body}
      />
      {bar === null ? (
        <Text style={[styles.status, { color: color(INK_ROLE[role], scheme) }]}>
          {overdueSentence(task, at)}
        </Text>
      ) : (
        <View style={styles.window}>
          <WindowBar bar={bar} tag={weatherTag(task)} />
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
