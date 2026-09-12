import { endingControl, type EndingProblem, type EndingState } from '../../onboarding/ending';
import { PrimaryButton } from '../../ui/controls';
import { FailureCard, StandingFailure } from '../../ui/statements';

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
 * **Whether the card is let go of is the ending's answer too**, and since the
 * message surface landed on 11 September 2026 that is a second question rather
 * than a restatement of the first: a card drawn through `FailureCard` stands for
 * its own time, goes under a finger, and is gone for good once it has left. That
 * is right for the press that did not work and wrong for the bed's own sentence,
 * so this reads `problem.standing` rather than choosing.
 *
 * @param props.state - Where the flow stands, as its last control sees it.
 * @param props.onFinish - What pressing it does.
 * @param props.onFailureGone - What the flow drops once the message about a
 *        press that did not work has left, or null where it holds nothing.
 */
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
      <PrimaryButton
        disabled={ending.disabled}
        label={ending.label}
        onPress={onFinish}
        working={ending.working}
      />
    </>
  );
}

/**
 * The card above the control, as the kind of thing the ending says it is.
 *
 * The two names are one drawing and the whole of the difference is whether the
 * shell that lets a message go is wrapped around it, so which one is reached for
 * is invisible on the screen until somebody waits or pushes; see the split in
 * `ui/statements.tsx`.
 *
 * @param props.problem - What the ending says, and which kind of card it is.
 * @param props.onGone - What the caller drops once a message has left, or null.
 * @returns The card.
 */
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
