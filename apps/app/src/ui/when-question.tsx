import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text } from 'react-native';

import { COMPLETION_DEGREES, type CompletionDay, type CompletionDegree } from '../day/completion';
import { WHEN_DID_YOU_DO_IT } from '../day/copy';
import { textStyle, useThemed } from '../theme';
import { ChoiceButton, ChoiceRow, PrimaryButton } from './controls';

const [PRIMARY_DEGREE, ...ALTERNATIVE_DEGREES] = COMPLETION_DEGREES;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    question: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      paddingBottom: tokens.space['2xs'],
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function WhenQuestion({
  onAnswer,
  onPickADay,
}: {
  readonly onAnswer: (answer: CompletionDay) => void;
  readonly onPickADay: () => void;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (PRIMARY_DEGREE === undefined) return null;

  const press =
    (degree: CompletionDegree): (() => void) =>
    () => {
      if (degree.answer === null) onPickADay();
      else onAnswer(degree.answer);
    };

  return (
    <>
      <Text style={styles.question}>{WHEN_DID_YOU_DO_IT}</Text>
      <PrimaryButton label={PRIMARY_DEGREE.label} onPress={press(PRIMARY_DEGREE)} />
      <ChoiceRow>
        {ALTERNATIVE_DEGREES.map((degree) => (
          <ChoiceButton key={degree.label} label={degree.label} onPress={press(degree)} />
        ))}
      </ChoiceRow>
    </>
  );
}
