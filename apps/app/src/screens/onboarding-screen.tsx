import type { UnitPreferences } from '@trellis/domain';

import { stepCount } from '../onboarding/copy';
import { TOTAL_STEPS, progressOf, stepOf, type OnboardingRoute } from '../onboarding/steps';
import { useOnboarding, type OnboardingHandle } from '../onboarding/use-onboarding';
import { OnboardingFrame } from '../ui/onboarding';
import {
  FoundFoot,
  FoundScreen,
  LiveFoot,
  LiveScreen,
  TownFoot,
  TownScreen,
} from './onboarding/place';
import { PlantsScreen, ShortlistFoot, ShortlistScreen } from './onboarding/crops';
import { FacingFoot, FacingScreen, PurposeScreen, TimeScreen } from './onboarding/plan';
import {
  GreenhouseScreen,
  GrowScreen,
  QuestionScreen,
  ReadBackFoot,
  ReadBackScreen,
} from './onboarding/space';

/**
 * Onboarding: the seven steps between signing in and having a garden.
 *
 * One screen and one frame, because that is what the flow is. The route decides
 * what goes on the stage and what goes in the foot, and the frame draws the way
 * back and the progress over both. `flow.ts` is the only thing that knows which
 * route follows which.
 *
 * The escape route behind the shortlist is drawn over the top of step seven
 * rather than as a step of its own, which is what the plant-list card calls it:
 * "the screen behind the escape route on every shortlist".
 */

/** What one route puts on the stage and in the foot. */
interface Stage {
  readonly body: React.JSX.Element;
  /** What sits under the stage, pinned, or null where the stage carries its own. */
  readonly foot: React.ReactNode;
  /** Whether the stage is a list, which scrolls from the top rather than centring. */
  readonly listed: boolean;
}

/** What one route is drawn from. */
type Draw = (flow: OnboardingHandle, units: UnitPreferences) => Stage;

/**
 * Which screen each route draws.
 *
 * A table rather than a switch, and a `Record` over the route list rather than
 * a lookup with a fallback, so a route added to `steps.ts` without a screen
 * fails to typecheck instead of drawing the shortlist.
 */
const DRAWN: Readonly<Record<OnboardingRoute, Draw>> = {
  Live: (flow) => ({
    body: <LiveScreen flow={flow} />,
    foot: <LiveFoot flow={flow} />,
    listed: false,
  }),
  Town: (flow) => ({
    body: <TownScreen flow={flow} />,
    foot: <TownFoot flow={flow} />,
    listed: false,
  }),
  Found: (flow) => ({
    body: <FoundScreen flow={flow} />,
    foot: <FoundFoot flow={flow} />,
    listed: false,
  }),
  Grow: (flow) => ({ body: <GrowScreen flow={flow} />, foot: null, listed: false }),
  Greenhouse: (flow) => ({ body: <GreenhouseScreen flow={flow} />, foot: null, listed: false }),
  Question: (flow, units) => ({
    body: <QuestionScreen flow={flow} units={units} />,
    foot: null,
    listed: false,
  }),
  ReadBack: (flow, units) => ({
    body: <ReadBackScreen flow={flow} units={units} />,
    foot: <ReadBackFoot flow={flow} />,
    listed: false,
  }),
  Facing: (flow) => ({
    body: <FacingScreen flow={flow} />,
    foot: <FacingFoot flow={flow} />,
    listed: false,
  }),
  Purpose: (flow) => ({ body: <PurposeScreen flow={flow} />, foot: null, listed: false }),
  Time: (flow) => ({ body: <TimeScreen flow={flow} />, foot: null, listed: false }),
  Shortlist: (flow, units) => ({
    body: <ShortlistScreen flow={flow} units={units} />,
    foot: <ShortlistFoot flow={flow} />,
    listed: true,
  }),
  Plants: (flow, units) => ({
    body: <PlantsScreen flow={flow} units={units} />,
    foot: null,
    listed: true,
  }),
};

/**
 * What goes on the stage.
 *
 * The plant list is drawn over whichever step the gardener was on rather than
 * being a step of its own, which is what the plant-list card calls it: "the
 * screen behind the escape route on every shortlist". So it is read off the same
 * table by name instead of from the cursor.
 *
 * @param flow - The flow.
 * @param units - The gardener's own units.
 * @returns The stage.
 */
function stage(flow: OnboardingHandle, units: UnitPreferences): Stage {
  const { cursor, plantsOpen } = flow.state;
  return DRAWN[plantsOpen ? 'Plants' : cursor.route](flow, units);
}

/**
 * The flow.
 *
 * @param props.units - The gardener's own units, which decide which band table
 *        an answer indexes and what every figure is written in.
 * @returns The screen the gardener is on.
 */
export function OnboardingScreen({
  units,
}: {
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const flow = useOnboarding(units);
  const { cursor, plantsOpen } = flow.state;
  const { body, foot, listed } = stage(flow, units);
  return (
    <OnboardingFrame
      count={stepCount(stepOf(cursor.route), TOTAL_STEPS)}
      foot={foot}
      listed={listed}
      onBack={
        plantsOpen
          ? () => {
              flow.openPlants(false);
            }
          : flow.back
      }
      progress={progressOf(cursor.route)}
    >
      {body}
    </OnboardingFrame>
  );
}
