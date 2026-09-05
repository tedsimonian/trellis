import type { UnitPreferences } from '@trellis/domain';

import type { FlowRoom } from '../entitlement/caps';
import { roomForAFirstGarden } from '../entitlement/caps';
import { CURRENT_ALLOWANCES } from '../entitlement/plan';
import type { CarriedAnswers } from '../onboarding/carry-over';
import type { EndingState } from '../onboarding/ending';
import { NEXT, stepCount } from '../onboarding/copy';
import { routesToAsk } from '../onboarding/route';
import {
  countsAsAStep,
  progressOf,
  stepOf,
  totalSteps,
  type OnboardingRoute,
} from '../onboarding/steps';
import { questionAt } from '../onboarding/questions';
import { fixedQuestionLine } from '../onboarding/what-is-fixed';
import { useOnboarding, type OnboardingHandle } from '../onboarding/use-onboarding';
import { Band } from '../ui/band';
import { PrimaryButton } from '../ui/controls';
import { OnboardingFrame } from '../ui/onboarding';
import {
  FoundFoot,
  FoundScreen,
  LiveFoot,
  LiveScreen,
  TownFoot,
  TownScreen,
} from './onboarding/place';
import { GrowingScreen, PlantsScreen, ShortlistScreen } from './onboarding/crops';
import { FixedFoot, FixedScreen } from './onboarding/fixed';
import { FlowFoot } from './onboarding/flow-foot';
import { NameScreen } from './onboarding/name';
import { RouteScreen } from './onboarding/route';
import { FacingFoot, FacingScreen, PurposeScreen, TimeFoot, TimeScreen } from './onboarding/plan';
import {
  GreenhouseScreen,
  GrowScreen,
  QuestionFoot,
  QuestionScreen,
  ReadBackFoot,
  ReadBackScreen,
} from './onboarding/space';

/**
 * The two flows that describe a garden space, in the one frame they share.
 *
 * Setting up is the seven steps between signing in and having a garden. Adding
 * a space is six of the same screens plus a name, because the two answers that
 * describe the gardener rather than a place are already known;
 * `garden-plot.html` calls that "six asked, two carried over".
 *
 * One screen and one frame, because that is what a flow is. The route decides
 * what goes on the stage and what goes in the foot, and the frame draws the way
 * back and the progress over both. `flow.ts` is the only thing that knows which
 * route follows which, and `steps.ts` is the only thing that knows how many
 * there are.
 *
 * The escape route behind the shortlist is drawn over the top of the shortlist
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
 * Whether step 3's current question is answered by counting rather than by
 * choosing.
 *
 * The one question of the five that is: how many of them, which the design
 * system's counting panel answers. A press on that panel records the count and
 * leaves the flow where it is, so it is the only question on this route that
 * needs a control under it.
 *
 * @param flow - The flow.
 * @returns True where the panel is what is on the display.
 */
function askedByCounting(flow: OnboardingHandle): boolean {
  const { answers, cursor } = flow.state;
  return questionAt(answers, cursor.question)?.answered.kind === 'count';
}

/**
 * Which screen each route draws.
 *
 * A table rather than a switch, and a `Record` over the route list rather than
 * a lookup with a fallback, so a route added to `steps.ts` without a screen
 * fails to typecheck instead of drawing the shortlist.
 */
const DRAWN: Readonly<Record<OnboardingRoute, Draw>> = {
  Fixed: (flow) => ({
    body: <FixedScreen flow={flow} />,
    foot: <FixedFoot flow={flow} />,
    listed: false,
  }),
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
    // Four of the five questions are answered by choosing, and choosing is the
    // whole act, so those carry no foot at all. The count is answered by the
    // design system's counting panel, which records without moving on, so it is
    // the one that needs a way forward under it.
    foot: askedByCounting(flow) ? <QuestionFoot flow={flow} /> : null,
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
  Time: (flow) => ({
    body: <TimeScreen flow={flow} />,
    // The band is answered on a sheet, which records without moving on, so this
    // is the step that needs a way forward under it. It is the same argument
    // the counting panel above makes: no sheet in this product advances a flow.
    foot: <TimeFoot flow={flow} />,
    listed: false,
  }),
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
  Growing: (flow, units) => ({
    body: <GrowingScreen flow={flow} units={units} />,
    // The one overlay that needs a way forward under it. The escape route closes
    // itself the moment a crop is taken, because taking one is the whole of what
    // it is for; this list takes as many as the bed holds and a gardener who has
    // named them all has nothing left to press. It is drawn from nought names
    // too, so somebody who answered yes and then found the bed empty is not
    // stuck on it.
    foot: <PrimaryButton label={NEXT} onPress={flow.doneGrowing} />,
    listed: true,
  }),
  Route: (flow) => ({
    body: <RouteScreen flow={flow} />,
    foot: <RouteFoot flow={flow} />,
    listed: false,
  }),
  Name: (flow) => ({
    body: <NameScreen flow={flow} />,
    foot: <FlowFoot onFinish={flow.finish} state={endingStateOf(flow)} />,
    listed: false,
  }),
};

/**
 * What sits under the shortlist, which is not always the control that ends the
 * flow.
 *
 * It was, until how a crop is started became a question: on setting up the
 * shortlist was the last screen, so its own control planted the garden. A crop
 * the product could plan more than one route for now has a screen of its own
 * after it, so on those gardens the shortlist steps forward instead and the last
 * route question hands on to whatever ends the flow.
 *
 * Where nothing is left to ask this is exactly what it was, which is the common
 * case: a bed of radishes and lettuce has one route each.
 *
 * @param props.flow - The flow.
 */
function ShortlistFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  if (routesToAsk(flow.state.answers.routes).length === 0) {
    return <FlowFoot onFinish={flow.finish} state={endingStateOf(flow)} />;
  }
  return <PrimaryButton label={NEXT} onPress={flow.next} />;
}

/**
 * What sits under a route question, which is a control on the last of them only.
 *
 * Setting up ends on these, so the last one carries the control that ends every
 * flow; every other route question is answered by choosing, and choosing is the
 * whole act. Adding a bed ends on the name it asks for, so none of its route
 * questions carries one.
 *
 * Returning nothing rather than a shut control is the frame's own rule: it draws
 * no foot at all where a screen has none.
 *
 * @param props.flow - The flow.
 */
function RouteFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element | null {
  if (!flow.routeEndsTheFlow) return null;
  return <FlowFoot onFinish={flow.finish} state={endingStateOf(flow)} />;
}

/** Where a flow stands, as the one control that ends it sees it. */
function endingStateOf(flow: OnboardingHandle): EndingState {
  return { kind: flow.state.kind, picks: flow.state.answers.picks.length, phase: flow.state.phase };
}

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
  return DRAWN[overlay(flow) ?? flow.state.cursor.route](flow, units);
}

/**
 * The screen drawn over whichever step is up, or null where none is.
 *
 * Two screens are drawn this way and both are a list of crops opened from a
 * question and closed again: the escape route behind every shortlist, and what
 * is already growing in the container, which question six's second screen opens.
 * `steps.ts` holds the same pair, because neither is on the line the flow steps
 * along.
 *
 * @param flow - The flow.
 * @returns The overlay, or null.
 */
function overlay(flow: OnboardingHandle): OnboardingRoute | null {
  if (flow.state.plantsOpen) return 'Plants';
  if (flow.state.growingOpen) return 'Growing';
  return null;
}

/**
 * What the frame's back control does, or null where this screen has no way back.
 *
 * The captain's rule of 2026-08-12: a mark that promises a destination is drawn
 * only where the destination exists, and `OnboardingFrame` already documents a
 * null handler as "a screen with no way back". The first screen of a first
 * garden is that screen, and it had been drawing a chevron wired to `back`,
 * which moves focus and nothing else.
 *
 * The plant list is the one case where the control means something other than
 * the flow's own way back: it is drawn over whichever step is up, so its way
 * back is closing it.
 *
 * @param flow - The flow.
 * @returns What the control does, or null where there is no control.
 */
function backControl(flow: OnboardingHandle): (() => void) | null {
  if (flow.state.plantsOpen) {
    return () => {
      flow.openPlants(false);
    };
  }
  // Back off the growing list is back to the question that opened it, with the
  // yes still marked, rather than on to the read-back: the way forward is the
  // control at its own foot. Nothing named is lost by it, for the reason a tick
  // survives the escape route closing.
  if (flow.state.growingOpen) {
    return () => {
      flow.openGrowing(false);
    };
  }
  return flow.hasWayBack ? flow.back : null;
}

/**
 * The frame both flows are drawn in.
 *
 * @param props.flow - The flow, whichever one it is.
 * @param props.units - The gardener's own units.
 * @returns The screen the gardener is on.
 */
function FlowScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const { kind, cursor } = flow.state;
  const { body, foot, listed } = stage(flow, units);
  // The plant list is drawn over whichever step is up, so it takes that step's
  // own counter; every other screen takes its own. A screen that asks nothing
  // takes none at all, which is why both halves of the counter are nullable.
  const counted = countsAsAStep(cursor.route);
  const stays = fixedQuestionLine(cursor.route);
  return (
    <OnboardingFrame
      count={counted ? stepCount(stepOf(kind, cursor.route), totalSteps(kind)) : null}
      foot={foot}
      listed={listed}
      onBack={backControl(flow)}
      progress={counted ? progressOf(kind, cursor.route) : null}
    >
      {stays === null || overlay(flow) !== null ? null : (
        <Band hue="rest" mark="question" sentence={stays} />
      )}
      {body}
    </OnboardingFrame>
  );
}

/**
 * Setting up: the seven steps between signing in and having a garden.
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
  // A first garden has spent none of what the plan holds, so the whole of it is
  // this flow's to describe. It still has a ceiling: a gardener who tells the
  // product about eight beds on their first morning would otherwise build a
  // garden the plan cannot hold and have it taken off them afterwards.
  const flow = useOnboarding({
    units,
    kind: 'first-garden',
    carried: null,
    // No place to join. A first garden is written whole by `create_garden`,
    // which mints the place it names.
    gardenCell: null,
    room: roomForAFirstGarden(CURRENT_ALLOWANCES),
  });
  return <FlowScreen flow={flow} units={units} />;
}

/**
 * Adding a space: the same screens, with the account's own answers already in.
 *
 * A screen pushed over the Garden tab rather than a destination, so the way
 * back off its first question is the way out of adding a space at all. See
 * `navigation.tsx`, which is what pushes it.
 *
 * @param props.units - The gardener's own units.
 * @param props.carried - Where they live and how much time they have.
 * @param props.gardenCell - The cell the place the account holds this garden at
 *        sits in, so a bed in the same city joins it and a bed somewhere else
 *        is written with a place of its own.
 * @param props.room - What the plan has not already spent on the garden this
 *        space is joining, worked out by the route that pushes this screen
 *        because that is where the garden is.
 * @param props.onLeave - What backing out of the first question does.
 * @param props.onFinished - What finishing does, once the space is written.
 * @returns The screen the gardener is on.
 */
export function AddSpaceScreen({
  units,
  carried,
  gardenCell,
  room,
  onLeave,
  onFinished,
}: {
  readonly units: UnitPreferences;
  readonly carried: CarriedAnswers;
  readonly gardenCell: string | null;
  readonly room: FlowRoom;
  readonly onLeave: () => void;
  readonly onFinished: () => void;
}): React.JSX.Element {
  const flow = useOnboarding({
    units,
    kind: 'another-space',
    carried,
    gardenCell,
    room,
    onLeave,
    onFinished,
  });
  return <FlowScreen flow={flow} units={units} />;
}
