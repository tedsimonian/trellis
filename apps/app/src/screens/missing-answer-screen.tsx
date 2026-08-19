import { useEffect } from 'react';

import {
  noteMissingAnswer,
  statementForMissing,
  type MissingGardenAnswer,
} from '../garden/missing-answer';
import { PushedScreen } from '../ui/pushed-screen';
import { FailureCard } from '../ui/statements';

/**
 * What a screen pushed over the Garden tab draws when it has nothing to draw.
 *
 * `component-states.html`'s ruled late card on the frame every pushed screen is
 * already drawn in: the agent's own heading, the reason under it, and the way
 * back in the bar over both. Nothing here is a new component and nothing here
 * is a new colour.
 *
 * **No action under the card**, which is `GardenOutOfReachScreen`'s own rule
 * read the other way round: a failure card carries no action where the control
 * that would help is already on the screen, and here it is, in the bar. A
 * second control saying the same word as the chevron beside it would be two
 * ways out of one screen, which is what `PlanHeldScreen` declined for the same
 * reason. `MissingAnswer` in `ui/onboarding.tsx` is this card with that control
 * on it, and it is the right shape for a step of setting up, where the frame
 * carries a progress bar and a Next rather than a way back.
 *
 * **It says so in the log as well as on the screen.** The card is the
 * gardener's half and it never carries a reason they cannot act on; the line
 * beside it is the maintainer's half, and its absence is why three of these
 * routes drew a blank page through nine slices without anyone seeing it. The
 * effect fires on the answer rather than on every render, so a screen that
 * stands open does not fill a device log.
 *
 * @param props.missing - Which answer is absent, which decides both halves.
 * @param props.title - What the gardener pressed, in the bar. The same rule
 *        `PlanHeldScreen` follows: a screen says where it came from.
 * @param props.backLabel - What a screen reader says in place of the chevron.
 * @param props.onBack - The way back, which is the only way off this screen.
 */
export function MissingAnswerScreen({
  missing,
  title,
  backLabel,
  onBack,
}: {
  readonly missing: MissingGardenAnswer;
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
}): React.JSX.Element {
  const { heading, sentence } = statementForMissing(missing);
  useEffect(() => {
    noteMissingAnswer(missing);
  }, [missing]);
  return (
    <PushedScreen backLabel={backLabel} onBack={onBack} title={title}>
      <FailureCard heading={heading} sentence={sentence} />
    </PushedScreen>
  );
}
