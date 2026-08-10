import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text } from 'react-native';

import { COMPLETION_DEGREES, type CompletionDay, type CompletionDegree } from '../day/completion';
import { WHEN_DID_YOU_DO_IT } from '../day/copy';
import { textStyle, useThemed } from '../theme';
import { ChoiceButton, ChoiceRow, PrimaryButton } from './controls';

/**
 * The question a job answered after its window closed is asked.
 *
 * Three days late is normal gardening, so the question is about the record and
 * never about the gardener: nothing here says overdue, nothing counts the days
 * and nothing forgives anything. It replaces the footer's controls rather than
 * opening a dialog over them, which is what keeps the common case at one tap.
 *
 * The answers are degrees rather than a boolean, and no more of them than
 * `renderRule.confirmationMaxDegrees` allows. Every one is read from
 * `COMPLETION_DEGREES` rather than typed out here, so what this question draws
 * and what that ceiling is asserted against cannot come apart.
 */

/**
 * The primary degree, and the ones of equal weight below it.
 *
 * Split here rather than in `day/completion` because the split is a drawing
 * decision: the first answer covers the common case in one tap, so it takes the
 * system's primary height, and the rest are equal to each other and share one
 * row. Neither the order nor the count is decided here.
 */
const [PRIMARY_DEGREE, ...ALTERNATIVE_DEGREES] = COMPLETION_DEGREES;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The question, directly above its answers.
    question: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      paddingBottom: tokens.space['2xs'],
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Draws the question and its degrees.
 *
 * @param props.onAnswer - Files the day a degree names.
 * @param props.onPickADay - Opens the list, which is what a degree naming no day does.
 * @returns The question, or nothing at all where no degree is declared.
 */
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
