import type { GardenCap } from '@trellis/domain';

import { BACK } from '../day/copy';
import { capHeading } from '../entitlement/copy';
import { Card } from '../ui/onboarding';
import { PushedScreen } from '../ui/pushed-screen';

/**
 * What the gardener gets instead of the six questions, when their plan holds no
 * more garden.
 *
 * **Nobody has reached it since 18 August 2026, and it is kept whole for the
 * day they do.** No plan is in force while the MVP is being tested, so no
 * ceiling is ever reached and neither route ever renders this. It is still
 * wired to both, and `screens/add-space-walkthrough.test.tsx` presses the real
 * add card with a plan put back behind the route, so the path to it stays
 * proved rather than assumed. `MVP_ALLOWANCES` in `@trellis/domain` is the
 * posture and `entitlement/plan.ts` is the one word that ends it.
 *
 * **The flow never starts.** A cap that fired on the last step would be six
 * answers taken and then refused, which is the worst version of this screen, so
 * the route asks `heldFromAddingASpace` before it builds a flow at all and every
 * one of the three ceilings is asked about rather than the space count alone: a
 * gardener with room for another space but no room for anything to put in it
 * would otherwise be stopped at question two.
 *
 * **One card and no action under it.** The way out is the back control in the
 * bar, and nothing else, for the reason `NoticeStrip` gives a refusal no button:
 * the answer is settled, and a control here would offer to ask the same question
 * again. It is the system's own card on the system's own canvas, drawn by the
 * same component the plant list draws its rows with, because the system
 * publishes no component for stating what a plan holds. See
 * `docs/design-requests/2026-08-13-reaching-a-cap.md`.
 *
 * The bar is titled with the thing the gardener pressed rather than with a word
 * about plans, because `garden-plot.html` calls that card `Add a space` and a
 * screen should say where it came from. So the title and the sentence are the
 * caller's, and only the heading is worked out here: two flows reach this screen
 * and each was opened by a different control.
 * `scenario-add-planting.html` follows the shape "without change" for its own
 * ceiling, which is what makes it one screen rather than two.
 *
 * @param props.title - What the gardener pressed, in the bar.
 * @param props.body - What the plan costs, said about the thing they pressed.
 * @param props.cap - Which ceiling stopped it, which decides what the card is
 *        headed with: the space itself, what would go in it, or what would grow.
 * @param props.ceiling - What the plan holds, which is the number in the heading.
 * @param props.onBack - The way back to the garden, unchanged.
 */
export function PlanHeldScreen({
  title,
  body,
  cap,
  ceiling,
  onBack,
}: {
  readonly title: string;
  readonly body: string;
  readonly cap: GardenCap;
  readonly ceiling: number;
  readonly onBack: () => void;
}): React.JSX.Element {
  return (
    <PushedScreen backLabel={BACK} onBack={onBack} title={title}>
      <Card body={body} heading={capHeading(cap, ceiling)} />
    </PushedScreen>
  );
}
