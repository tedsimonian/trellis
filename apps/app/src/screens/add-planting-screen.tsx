import type {
  ClimateCell,
  Container,
  GardenSpace,
  TimeInvestment,
  UnitPreferences,
} from '@trellis/domain';

import { BACK } from '../day/copy';
import { namesOf } from '../garden/add-planting';
import { useAddPlanting, type AddPlantingHandle } from '../garden/use-add-planting';
import { growingHere } from '../garden/growing-here';
import type { PlantGroup } from '../garden/group';
import { PlantsList } from '../ui/garden/plants-list';
import { PushedScreen } from '../ui/pushed-screen';
import { PlantsBody, ShortlistBody, type NarrowingProps } from './onboarding/crops';
import { FlowFoot } from './onboarding/flow-foot';
import { RouteBody } from './onboarding/route';

/**
 * One question, asked on the space the gardener is already looking at.
 *
 * `scenario-add-planting.html` is the whole of it, and its own count of what is
 * new here is one control and one screen: everything else is a surface this
 * product already draws. So this file composes rather than draws. The narrowing
 * and the screen behind its escape route are setting up's own, computed for a
 * bed that already has plants in it part way through a season; what is already
 * growing is the space's own plant list, which the chip row it replaced on
 * 11 September 2026 was standing in for; the control at the foot is the one that
 * ends every flow; and the frame is the one every pushed screen takes.
 *
 * **No step counter, and the absence is the point.** "One question makes no
 * promise to keep, and a bar reading 1 of 1 is a progress bar that has never not
 * been full." So the counter comes off, exactly as it comes off the purpose
 * screen, and the app bar the screen is pushed under carries the way back.
 *
 * **The space is named in the bar** for the reason the purpose screen names it:
 * the question says *this bed*, and in a garden that holds seven that sentence
 * is ambiguous on its own.
 */

/** Everything the screen needs that is not a handler. */
export interface AddPlantingScreenProps {
  /** The space the plants are going into, which the bar is titled with. */
  readonly space: GardenSpace;
  /**
   * The container they are going into, or null where the flow chooses one.
   *
   * Which of the two ways in the gardener took, and nothing else; see the same
   * field on `AddPlantingOptions` for what each of them means.
   */
  readonly container: Container | null;
  /** The cell the season was planned against, after the terrain guard. */
  readonly climate: ClimateCell;
  /** What the gardener said they would give. */
  readonly timeInvestment: TimeInvestment;
  /** The gardener's own units, which every figure in a reason is written in. */
  readonly units: UnitPreferences;
  /** How many more plantings the plan holds, or null where it sets no ceiling. */
  readonly roomLeft: number | null;
  /** What is already growing here, in the order the gardener planted it. */
  readonly groups: readonly PlantGroup[];
  /**
   * Today's soil reading off the season's own forecast, or null where it has none.
   *
   * The season is already on the screen this one is pushed over, so the reading
   * is carried in rather than fetched: a second read of the same day's weather
   * would be a second answer to how warm the ground is.
   */
  readonly soilTemperatureC: number | null;
  /** What landing back on the space does, which both ways out call. */
  readonly onLeave: () => void;
  /**
   * What opening one of the plants already growing here does.
   *
   * The captain asked for it on 11 September 2026, in the same breath as asking
   * for that section to be recognisable at all: "make the items clickable and
   * have them bring you to the correct plant view." It is required rather than
   * nullable, because `AddPlanting` and `Plant` are both on the Garden stack, so
   * every surface that can reach this screen can reach that one.
   */
  readonly onOpenPlant: (plantingId: string) => void;
}

/**
 * The one screen between the control and the garden.
 *
 * @param props - The space, what it is planned against, and the two ways out.
 */
export function AddPlantingScreen(props: AddPlantingScreenProps): React.JSX.Element {
  const flow = useAddPlanting({
    space: props.space,
    container: props.container,
    climate: props.climate,
    timeInvestment: props.timeInvestment,
    units: props.units,
    roomLeft: props.roomLeft,
    soilTemperatureC: props.soilTemperatureC,
    onFinished: props.onLeave,
  });
  const back = flow.backFromRoute;
  return (
    <PushedScreen
      backLabel={BACK}
      foot={footOf(flow)}
      listed
      onBack={() => {
        // Three ways off this screen and each undoes exactly the last thing the
        // gardener did: a route question steps back through the questions, the
        // escape route is drawn over the shortlist so the way back off it is
        // closing it, and the shortlist itself leaves the flow.
        if (back !== null) back();
        else if (flow.plantsOpen) flow.openPlants(false);
        else props.onLeave();
      }}
      title={props.space.name}
    >
      <Body flow={flow} props={props} />
    </PushedScreen>
  );
}

/**
 * The control at the foot, which two of the three bodies do not have one.
 *
 * A route question is answered by pressing one of its own choices, so there is
 * nothing for a control at the foot to do; the escape route has never had one.
 *
 * This is the one of the three flows that hands the foot a way to drop what it
 * is holding, because it is the one that holds anything: the other two carry no
 * ticks the bed cannot place, so a spent failed phase on either of them
 * suppresses nothing and is cleared by the next answer the gardener gives.
 *
 * @param flow - The flow.
 * @returns The control, or nothing.
 */
function footOf(flow: AddPlantingHandle): React.JSX.Element | null {
  if (flow.plantsOpen || flow.routeAsked !== null) return null;
  return (
    <FlowFoot
      onFailureGone={flow.failureGone}
      onFinish={flow.finish}
      state={{
        kind: 'a-plant-here',
        picks: flow.picks.length,
        cannotPlace: namesOf(flow.cannotPlace),
        phase: flow.phase,
      }}
    />
  );
}

/**
 * Whichever of the three the gardener is looking at.
 *
 * @param input - The flow and what the screen was opened with.
 * @returns The body.
 */
function Body(input: {
  readonly flow: AddPlantingHandle;
  readonly props: AddPlantingScreenProps;
}): React.JSX.Element {
  const { flow, props } = input;
  if (flow.routeAsked !== null) {
    return <RouteBody asked={flow.routeAsked} onChoose={flow.chooseRoute} />;
  }
  const narrowing = narrowingFrom(flow, props);
  return flow.plantsOpen ? <PlantsBody {...narrowing} /> : <ShortlistBody {...narrowing} />;
}

/**
 * The flow's own state, in the shape the narrowing draws from.
 *
 * What is already growing is carried in as a node, which is the card's own
 * instruction: "carried on to the screen under the line. Not a new component,
 * and not a fourth group on the escape-route screen." It was the space's own
 * chip row until 11 September 2026 and it is the space's own plant list now,
 * which is the same rule followed to the drawing the Garden tab really draws:
 * the chips carried no heading, so nothing said what they were, and no press, so
 * the plant a gardener could see could not be opened.
 *
 * @param flow - The flow.
 * @param props - What the screen was opened with.
 * @returns Everything the narrowing reads.
 */
function narrowingFrom(flow: AddPlantingHandle, props: AddPlantingScreenProps): NarrowingProps {
  return {
    shortlist: flow.shortlist,
    climate: props.climate,
    today: flow.today,
    picks: flow.picks,
    roomLeft: props.roomLeft,
    room: flow.room,
    onToggle: flow.toggle,
    onSeeEverything: () => {
      flow.openPlants(true);
    },
    onGrow: flow.grow,
    growing: (
      <PlantsList onOpenPlant={props.onOpenPlant} plants={growingHere(props.space, props.groups)} />
    ),
  };
}
