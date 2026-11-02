import { color, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text } from 'react-native';

import { endingControl, type EndingProblem, type EndingState } from '../../garden/ending';
import { PrimaryButton } from '../../ui/controls';
import { FailureCard, StandingFailure } from '../../message/statements';
import { textStyle, useThemed } from '../../ui/theme';
import { StepFoot } from './step-foot';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    hint: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export function FlowFoot({
  state,
  onFinish,
  onFailureGone = null,
}: {
  readonly state: EndingState;
  readonly onFinish: () => void;
  readonly onFailureGone?: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const ending = endingControl(state);
  return (
    <>
      {ending.problem === null ? null : (
        <EndingCard onGone={onFailureGone} problem={ending.problem} />
      )}
      <StepFoot>
        {ending.hint === null ? null : <Text style={styles.hint}>{ending.hint}</Text>}
        <PrimaryButton
          disabled={ending.disabled}
          label={ending.label}
          onPress={onFinish}
          working={ending.working}
        />
      </StepFoot>
    </>
  );
}

function EndingCard({
  problem,
  onGone,
}: {
  readonly problem: EndingProblem;
  readonly onGone: (() => void) | null;
}): React.JSX.Element {
  if (problem.standing) {
    return (
      <StandingFailure heading={problem.heading} hue={problem.hue} sentence={problem.sentence} />
    );
  }
  return (
    <FailureCard
      heading={problem.heading}
      hue={problem.hue}
      onGone={onGone}
      sentence={problem.sentence}
    />
  );
}
