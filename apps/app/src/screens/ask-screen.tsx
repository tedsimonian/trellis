import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Ask, AskAnswers } from '../garden/ask';
import { textStyle, useThemed } from '../theme';
import { ChoiceButton, PrimaryButton } from '../ui/controls';
import { CountAnswer } from '../ui/count-answer';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * One closed question, asked again about something the gardener already has.
 *
 * The drawing setting up already uses for a question of this shape, with the
 * step counter taken off and nothing else changed. `garden-space-settings.html`
 * asks for exactly that behind the sun row, and `garden-containers.html` asks
 * for the same behind a container's own size and count, so it is one component
 * rather than four: two wordings of one settled question is the drift this
 * system spends most of its rules preventing.
 *
 * The words are never written here. Every caller reads them out of the module
 * that already holds them, which is `onboarding/questions.ts` for the questions
 * themselves and `onboarding/bands.ts` for the four bands a size is given in.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The answers, at the gap the four questions put between two of them.
    answers: {
      gap: tokens.space.xs,
      paddingTop: tokens.space.md,
    },
    // The question, at the step the design system gives the one thing being
    // asked for. `Question` in `ui/onboarding.tsx` is not reused, for the reason
    // the purpose screen gives: it carries step 3's own top margin.
    ask: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
    },
    body: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      paddingTop: tokens.space.sm,
    },
    // The one sentence this screen adds, under the answers rather than over
    // them: it is why a gardener would come back here at all rather than
    // anything about the question.
    note: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      paddingTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The screen one of those questions is asked on.
 *
 * @param props.title - What the bar carries, which is the thing being answered about.
 * @param props.backLabel - The way back, which the caller names.
 * @param props.ask - The question and its answers.
 * @param props.onAnswer - What pressing an answer does.
 * @param props.onBack - The way back.
 */
export function AskScreen({
  title,
  backLabel,
  ask,
  onAnswer,
  onBack,
}: {
  readonly title: string;
  readonly backLabel: string;
  readonly ask: Ask;
  readonly onAnswer: (value: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <PushedScreen backLabel={backLabel} onBack={onBack} title={title}>
      <View>
        <Text style={styles.ask}>{ask.title}</Text>
        {ask.body === null ? null : <Text style={styles.body}>{ask.body}</Text>}
        <Answers answered={ask.answered} onAnswer={onAnswer} />
        {ask.note === null ? null : <Text style={styles.note}>{ask.note}</Text>}
      </View>
    </PushedScreen>
  );
}

/**
 * The answers to one of those questions: a list of controls, or the counting
 * panel with the verb that closes the screen under it.
 *
 * The same split setting up makes and drawn by the same component, because a
 * count asked again about a bed a gardener already has is the count question
 * they answered when they described it.
 *
 * @param props.answered - How the question is answered.
 * @param props.onAnswer - What recording an answer does.
 */
function Answers({
  answered,
  onAnswer,
}: {
  readonly answered: AskAnswers;
  readonly onAnswer: (value: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (answered.kind === 'count') return <CountedAnswer answered={answered} onAnswer={onAnswer} />;
  return (
    <View style={styles.answers}>
      {answered.options.map((option) => (
        <ChoiceButton
          key={option.value}
          label={option.label}
          leading
          onPress={() => {
            onAnswer(option.value);
          }}
          {...(answered.standing === null ? {} : { selected: answered.standing === option.value })}
        />
      ))}
    </View>
  );
}

/**
 * The counting panel, and the one control that records what it stands at.
 *
 * The count is held in this screen's own state rather than written per press,
 * because a press of the panel is not an answer yet: writing on every press
 * would put nine changes on the account on the way from one to ten, and the
 * account is where a garden really lives.
 *
 * No ceiling is passed, because nothing here caps what a gardener has: the panel
 * has a floor of one, and the only thing that may ever bound a count is the plan
 * the gardener is on. No plan sets one today.
 *
 * @param props.answered - The count as it stands, and the verb that records it.
 * @param props.onAnswer - What recording it does.
 */
function CountedAnswer({
  answered,
  onAnswer,
}: {
  readonly answered: Extract<AskAnswers, { readonly kind: 'count' }>;
  readonly onAnswer: (value: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [count, setCount] = useState(answered.standing);
  return (
    <>
      <CountAnswer count={count} kind={answered.counting} onCount={setCount} room={null} />
      <View style={styles.answers}>
        <PrimaryButton
          label={answered.confirm}
          onPress={() => {
            onAnswer(String(count));
          }}
        />
      </View>
    </>
  );
}
