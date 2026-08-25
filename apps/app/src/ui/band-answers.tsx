import { tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { bandChoicesFor } from '../onboarding/band-choices';
import type { Question } from '../onboarding/questions';
import { useThemed } from '../theme';
import { ChoiceButton } from './controls';

/**
 * The answers to a question about a space that is answered from a list.
 *
 * The one drawing of it, read by setting up's step 3 and by the three questions
 * a container joining a bed is described in, for the reason
 * `ui/purpose-choices.tsx` is one drawing: two copies of a closed question is
 * how two surfaces come to disagree about the same shape, and these two are
 * deliberately the same shape, because a container joining a bed is described
 * in the words setting up describes the first one in.
 *
 * It decides nothing. `onboarding/questions.ts` says which questions there are,
 * `onboarding/band-choices.ts` turns one into its answers in the gardener's own
 * units, and this draws them.
 */

function createStyles(_scheme: ColorScheme) {
  return StyleSheet.create({
    // The answers, at the gap step 3 puts between two of them, held off the
    // question by the step both callers already held them off it by.
    answers: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Those answers, drawn.
 *
 * @param props.question - The question being asked.
 * @param props.units - The gardener's two settings, which pick the band table.
 * @param props.standing - The answer already given, as the identity it was
 *        offered under, or the empty string where nothing has been said. A
 *        string rather than the stored value, because a band is stored as its
 *        own identifier and a count as a number, and the mark is the same
 *        comparison either way.
 * @param props.onAnswer - What pressing one does.
 */
export function BandAnswers({
  question,
  units,
  standing,
  onAnswer,
}: {
  readonly question: Question;
  readonly units: UnitPreferences;
  readonly standing: string;
  readonly onAnswer: (value: string) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.answers}>
      {bandChoicesFor(question, units).map((option) => (
        <ChoiceButton
          key={option.value}
          label={option.label}
          onPress={() => {
            onAnswer(option.value);
          }}
          selected={standing === option.value}
        />
      ))}
    </View>
  );
}
