import { tokens } from '@trellis/design-tokens';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { BACK_FROM_RESTING } from '../garden/copy';
import type { RestAnswer, RestingScreen as RestingScreenState } from '../garden/resting';
import { textStyle, useThemed } from '../theme';
import { ChoiceButton } from '../ui/controls';
import { Question } from '../ui/onboarding';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * Whether the product is planning for one bed, asked as two answers.
 *
 * `garden-paused-space.html` draws it, in the shape the daily message already
 * uses for a question with exactly two answers: the question at the top in
 * `actionTitle`, the line under it, two choice controls with the standing answer
 * marked, and the promise under them.
 *
 * **Two answers and no switch anywhere**, which is this system's rule rather
 * than this screen's: nothing in the product draws a toggle, and the mark on the
 * answer that stands is an outline and a tick rather than colour alone.
 *
 * **Nothing is confirmed**, and the card names the reason: the four callers of
 * `component-confirm-destructive.html` are acts that cannot be undone, and a
 * screen that asks *are you sure* about something reversible teaches a gardener
 * to press through the ones that are not. One press on the same row undoes this.
 *
 * The same screen serves the offer the product raises after a month of silence,
 * with two sentences of its own and neither answer marked. Which of the two it
 * is drawing is `garden/resting.ts`'s decision and not this file's.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The two controls, at the gap the card draws between them.
    answers: {
      gap: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
    // The line under the answers, and the line the offer adds under its own
    // evidence. Both are the quiet ink at `bodyMedium`, which is what the card
    // draws for the words that stand around a question rather than ask it.
    quiet: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      paddingTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The screen the resting row opens, and the screen the offer opens.
 *
 * @param props.title - What the gardener calls the bed, which the bar carries.
 * @param props.state - What `restingScreen` or `restOfferScreen` decided.
 * @param props.onAnswer - What a press does, which is to fold that answer in.
 * @param props.onBack - The way back.
 */
export function RestingScreen({
  title,
  state,
  onAnswer,
  onBack,
}: {
  readonly title: string;
  readonly state: RestingScreenState;
  readonly onAnswer: (answer: RestAnswer) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen backLabel={BACK_FROM_RESTING} listed onBack={onBack} title={title}>
      <View>
        <Question body={state.body} title={state.question} />
        {state.reason === null ? null : <Text style={styles.quiet}>{state.reason}</Text>}
        <View style={styles.answers}>
          {state.choices.map((choice) => (
            <ChoiceButton
              key={choice.answer}
              label={choice.label}
              leading
              onPress={() => {
                onAnswer(choice.answer);
              }}
              // Absent rather than false where nothing has been answered, so the
              // offer draws two plain controls: a screen the product raised
              // marking one of them would be putting words in the gardener's
              // mouth. `selected={false}` is a different claim, which is that
              // this answer is one of a set and is not the one that stands.
              {...(state.standing === null ? {} : { selected: state.standing === choice.answer })}
            />
          ))}
        </View>
        <Text style={styles.quiet}>{state.promise}</Text>
      </View>
    </PushedScreen>
  );
}
