import { useEffect } from 'react';

import {
  hueForMissing,
  noteMissingAnswer,
  statementForMissing,
  type MissingAnswerCase,
} from '../missing-answer';
import { PushedScreen } from '../ui/pushed-screen';
import { StandingFailure } from '../ui/statements';

/**
 * What a screen pushed over a tab draws when it has nothing to draw.
 *
 * `component-states.html`'s ruled card on the frame every pushed screen is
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
 * **The hue comes off the case and never off the caller.** Four of the five
 * absences are the app admitting it cannot show something, so they are ruled in
 * the rust of a failure; the fifth is the day moving on from a job, which is
 * time passing rather than anything going wrong, and it takes the unconfirmed
 * status's slate. `missing-answer.ts` holds that table, so the card and the log
 * line read one decision and a sixth absence cannot arrive half-answered.
 *
 * **It says so in the log as well as on the screen.** The card is the
 * gardener's half and it never carries a reason they cannot act on; the line
 * beside it is the maintainer's half, and its absence is why three of these
 * routes drew a blank page through nine slices without anyone seeing it. The
 * effect fires on the answer rather than on every render, so a screen that
 * stands open does not fill a device log.
 *
 * @param props.missing - Which answer is absent, which decides all three halves.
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
  readonly missing: MissingAnswerCase;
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
      {/* Standing, because this card is the screen. Every pushed screen that
          reaches this one has nothing else to draw, so a card that took itself
          away after a few seconds would leave the bar, the way back and an empty
          canvas under them, which is the blank page this module exists to end. */}
      <StandingFailure heading={heading} hue={hueForMissing(missing)} sentence={sentence} />
    </PushedScreen>
  );
}
