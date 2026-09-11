import { endingControl, type EndingState } from '../../onboarding/ending';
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
 * a reason printed after it is a reason read too late. Which rule it is drawn
 * with is the ending's own answer rather than a choice made here, because a bed
 * that cannot hold what was ticked is a fact about the garden rather than
 * something that went wrong.
 *
 * @param props.state - Where the flow stands, as its last control sees it.
 * @param props.onFinish - What pressing it does.
 */
export function FlowFoot({
  state,
  onFinish,
}: {
  readonly state: EndingState;
  readonly onFinish: () => void;
}): React.JSX.Element {
  const ending = endingControl(state);
  return (
    <>
      {ending.problem === null ? null : (
        <FailureCard
          heading={ending.problem.heading}
          hue={ending.problem.hue}
          sentence={ending.problem.sentence}
        />
      )}
      <PrimaryButton
        disabled={ending.disabled}
        label={ending.label}
        onPress={onFinish}
        working={ending.working}
      />
    </>
  );
}
