import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useThemed } from '../theme';
import { ChoiceButton } from '../ui/controls';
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

/** One question, drawn. */
export interface Ask {
  /** The question itself, in the words the module that owns it asks it in. */
  readonly title: string;
  /** The line under it, or null where the question carries none. */
  readonly body: string | null;
  /** The answers, in that module's own order. */
  readonly options: readonly { readonly value: string; readonly label: string }[];
  /** The answer that stands, or null where nothing can honestly be marked. */
  readonly standing: string | null;
  /** A line under the answers, or null where the question adds none. */
  readonly note: string | null;
}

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
        <View style={styles.answers}>
          {ask.options.map((option) => (
            <ChoiceButton
              key={option.value}
              label={option.label}
              leading
              onPress={() => {
                onAnswer(option.value);
              }}
              {...(ask.standing === null ? {} : { selected: ask.standing === option.value })}
            />
          ))}
        </View>
        {ask.note === null ? null : <Text style={styles.note}>{ask.note}</Text>}
      </View>
    </PushedScreen>
  );
}
