import { endingControl, type EndingProblem, type EndingState } from '../../garden/ending';
import { PrimaryButton } from '../../ui/controls';
import { FailureCard, StandingFailure } from '../../message/statements';
import { StepFoot } from './step-foot';

export function FlowFoot({
  state,
  onFinish,
  onFailureGone = null,
}: {
  readonly state: EndingState;
  readonly onFinish: () => void;
  readonly onFailureGone?: (() => void) | null;
}): React.JSX.Element {
  const ending = endingControl(state);
  return (
    <>
      {ending.problem === null ? null : (
        <EndingCard onGone={onFailureGone} problem={ending.problem} />
      )}
      <StepFoot>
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
