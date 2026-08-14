import { endingControl } from '../../onboarding/ending';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { PrimaryButton } from '../../ui/controls';
import { FailureCard } from '../../ui/statements';

/**
 * The one control that ends a flow, on both of the screens that end one.
 *
 * `onboarding/ending.ts` decides what it says and what is drawn above it; this
 * draws that and nothing else. One component rather than one per flow, because
 * the two endings are one `finish` and the state it can be in is the same state
 * either way.
 *
 * The card goes above the control and never under it, which is the placement
 * rule the whole product keeps: the control is the retry the message offers, and
 * a reason printed after it is a reason read too late.
 *
 * @param props.flow - The flow.
 */
export function FlowFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const ending = endingControl(flow.state);
  return (
    <>
      {ending.problem === null ? null : (
        <FailureCard heading={ending.problem.heading} sentence={ending.problem.sentence} />
      )}
      <PrimaryButton
        disabled={ending.disabled}
        label={ending.label}
        onPress={flow.finish}
        working={ending.working}
      />
    </>
  );
}
