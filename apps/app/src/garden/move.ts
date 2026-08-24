import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Container, GardenSpace, Planting } from '@trellis/domain';

import { containerSuitsCrop, type FactContainer } from '../onboarding/shortlist';
import {
  MOVE_IT_AND_EVERYTHING_FOLLOWS,
  NOTHING_HERE_LOOKS_RIGHT,
  whereIsItStandingLine,
  YOU_CAN_MOVE_IT_AGAIN,
} from './copy';

/**
 * Moving a plant from one container to another, from the card that asks for it.
 *
 * The captain's instruction of 24 August 2026: a gardener can swap containers
 * where a task asks for it. Containers were already editable in a space's own
 * settings; what was missing is moving a crop that is already growing, and doing
 * it from the job that calls for the move rather than by hand afterwards.
 *
 * Three families call for one and `MOVES_THE_PLANT_BY_FAMILY` is where that is
 * declared. Planting out takes a plant raised under cover and puts it in the bed
 * it will grow in, and the plan already knows the day. Potting on is the same
 * act one container earlier. Grafting joins a scion to a rootstock, after which
 * the one plant lives where the roots already are, so the destination there is a
 * container something is already standing in.
 *
 * **The product suggests and never gates**, which is the captain's standing
 * principle and the reason the list below has two shapes rather than one. Where
 * something in the bed suits the crop, only those are offered, judged by the
 * same two curated gates the shortlist and the add-a-plant flow already use:
 * whether the crop's record names that kind of container, and whether it is deep
 * enough. Where nothing suits, every container is offered and the screen says
 * plainly that none of them looks right, because a gardener standing over the
 * bed knows something the record does not.
 *
 * Asking `containerSuitsCrop` rather than a rule of its own is the point: three
 * surfaces now decide whether a container can hold a crop, and a fourth answer
 * would let them disagree about a bed the gardener can see.
 *
 * **A move is not destructive**, so it is not the confirmation screen. Nothing
 * is lost, the plant keeps its status, its stage, the day it was sown and every
 * answer given about it, and it can be moved again the next time a card asks. It
 * is the ordinary choice screen resting a bed already uses.
 *
 * Pure, and it draws nothing. `screens/move-screen.tsx` draws what this decides.
 */

/** One container as a destination, in the order the screen offers them. */
export interface MoveChoice {
  /** The container's own identifier, which is what the answer carries. */
  readonly containerId: string;
  /** What the gardener calls it, which is the label they wrote. */
  readonly label: string;
  /** Whether the plant is already standing in it. */
  readonly standing: boolean;
}

/** The whole of the move screen, in the order it is drawn. */
export interface MoveScreen {
  /** The question, which names the plant. */
  readonly question: string;
  /** The line under it, saying what the answer changes. */
  readonly body: string;
  /**
   * Why every container is offered, or null where the list is the suited ones.
   *
   * One slot rather than a flag, in the shape the resting screen's own reason
   * takes: it is drawn where it is there and nothing stands in its place where
   * it is not.
   */
  readonly reason: string | null;
  /** The destinations, in the space's own container order. */
  readonly choices: readonly MoveChoice[];
  /** The line under them, which is what makes a move safe to try. */
  readonly promise: string;
}

/**
 * The screen a card that moves a plant opens.
 *
 * The container the plant is already in is on the list and marked, rather than
 * left off: a gardener who opens this and finds the plant is where the product
 * already thought needs an answer to press, and pressing it changes nothing.
 *
 * @param space - The space the plant is in, which holds the containers.
 * @param planting - The plant being moved.
 * @param crop - The curated record behind it, which is what judges a container.
 * @param plantName - The crop in the gardener's own words, which the question names.
 * @returns The screen.
 */
export function moveScreen(
  space: GardenSpace,
  planting: Planting,
  crop: CropRecord,
  plantName: string,
): MoveScreen {
  const suited = space.containers.filter((container) =>
    containerSuitsCrop(crop, factOf(container)),
  );
  const nothingSuits = suited.length === 0;
  return {
    question: whereIsItStandingLine(plantName),
    body: MOVE_IT_AND_EVERYTHING_FOLLOWS,
    reason: nothingSuits ? NOTHING_HERE_LOOKS_RIGHT : null,
    choices: offered(space, planting, suited).map((container) => ({
      containerId: container.id,
      label: container.label,
      standing: container.id === planting.container_id,
    })),
    promise: YOU_CAN_MOVE_IT_AGAIN,
  };
}

/**
 * The containers the screen puts on the list, in the space's own order.
 *
 * Where nothing in the bed suits the crop, every container is offered and the
 * screen says so. Where something does, those are offered **and the one the
 * plant is standing in**, whether or not it suits: a list that left it off would
 * be a screen asking where a plant is standing while refusing to draw the answer,
 * and it would take the mark with it. A crop standing somewhere its own record
 * would not have chosen is an ordinary thing in a real garden, because the
 * gardener could always grow it anyway.
 *
 * @param space - The space, whose container order is the one drawn.
 * @param planting - The plant being moved.
 * @param suited - The containers the crop's own record would allow.
 * @returns The containers to offer.
 */
function offered(
  space: GardenSpace,
  planting: Planting,
  suited: readonly Container[],
): readonly Container[] {
  if (suited.length === 0) return space.containers;
  const allowed = new Set(suited.map((container) => container.id));
  return space.containers.filter(
    (container) => allowed.has(container.id) || container.id === planting.container_id,
  );
}

/** One container as the narrowing sees it. */
function factOf(container: Container): FactContainer {
  return { kind: container.kind, depthCm: container.depth_cm };
}
