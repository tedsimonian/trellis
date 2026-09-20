import { tokens } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { bandChoicesFor } from '../garden/band-choices';
import type { Question } from '../garden/questions';
import { ChoiceButton } from './controls';

const styles = StyleSheet.create({
  answers: {
    gap: tokens.space.xs,
    marginTop: tokens.space.md,
  },
});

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
