import type { CropRecord } from '@trellis/crop-schema/pure';
import type { Container, GardenSpace, Planting } from '@trellis/domain';
import { capacityFor, type Capacity, type CapacityBasis } from '@trellis/task-engine';

import type { BandAppearance } from '../band';
import {
  crowdedHereLine,
  noCountForTheDepthLine,
  noCountForTheKindLine,
  noRoomHereLine,
  roomHereLine,
} from './copy';
import type { Garden } from './garden';
import { GROUP_FLOOR } from './group';

/**
 * Adding more plants to a group, and what that would do to the container.
 *
 * The captain's playtest of 11 September 2026 asked for "a button to 'add more'
 * instead of a plus and minus", and for the form behind it to "inform the user
 * if adding more may cause issues with the current container or not". So this is
 * the half the stepper could never do: the stepper moved a number, and nobody
 * anywhere said what the bed thought of it.
 *
 * **The judgement is `capacityFor` and never a second opinion.** That function
 * is the one place this product decides what a container can hold of a crop, and
 * the crop shortlist, the flow that moves a plant and the flow that adds one all
 * read it already. A form that counted the ground for itself would be a fifth
 * surface free to disagree with the other four about one bed.
 *
 * **A warning is not a refusal.** Two of the four conditions are hard gates and
 * two never refuse anything, and none of the four closes the control: the app
 * may say a container is too full and must still let the gardener plant in it,
 * which is the same rule `grow-anyway.ts` keeps at the other end of the season.
 * So every note this module can write is a sentence beside a live control, and
 * the two that name no figure say why they cannot rather than guessing at one.
 */

/**
 * What the form opens on.
 *
 * `GROUP_FLOOR` rather than a figure of its own, because it is the same number
 * read as a different question: the smallest group is one plant, and the
 * smallest thing a gardener can ask to add is one more. So the counted field on
 * this form stops where the counted field on the plant stopped, and adding
 * nought, which is not adding, is unreachable rather than refused.
 */
export const ADDING_OPENS_AT = GROUP_FLOOR;

/** What the form says about the container, and how that sentence is drawn. */
export interface AddMoreNote extends BandAppearance {
  /** The sentence itself. */
  readonly sentence: string;
}

/** The form, as a value. */
export interface AddMoreForm {
  /** The bed, which the write is made against. */
  readonly spaceId: string;
  /** The plant being added to. */
  readonly plantingId: string;
  /** The crop's own name, which the counted field names under its number. */
  readonly cropName: string;
  /** The bed's own name, for the line saying where this is. */
  readonly spaceName: string;
  /** What the gardener calls the thing in the bed, for that same line. */
  readonly containerLabel: string;
  /** How many stand there today. */
  readonly standing: number;
  /** How many more the gardener is asking for. */
  readonly adding: number;
  /** What the container makes of that. */
  readonly note: AddMoreNote;
}

/**
 * How many plantings share the container this one stands in.
 *
 * The same count `plantingsFor` makes when it writes a planting: a container is
 * divided between the crops standing in it, so three crops in one bed are three
 * thirds of it. The planting being added to is already one of them, so this is
 * the whole list rather than the list plus one.
 *
 * @param space - The bed.
 * @param containerId - The container.
 * @returns How many plantings stand in it.
 */
function sharingOf(space: GardenSpace, containerId: string): number {
  return space.plantings.filter((planting) => planting.container_id === containerId).length;
}

/**
 * What a hard gate says, or null where both of them pass.
 *
 * Both withhold the figure, which is `capacityFor`'s own rule about its count:
 * read `holdsTheCrop` beside it, and state the figure only where that is true. A
 * container the crop does not go in is still a container of some area, so the
 * arithmetic answers; stating it would be the product saying how many of
 * something fit somewhere it has just said the crop will not grow.
 *
 * The two are said apart rather than together because a gardener who can read
 * which of them is wrong can do something about one of them.
 *
 * @param capacity - What the container can hold of this crop.
 * @param cropName - The crop's own name.
 * @returns The note, or null.
 */
function gateNote(capacity: Capacity, cropName: string): AddMoreNote | null {
  if (capacity.conditions.material === 'unmet') {
    return { hue: 'due', mark: 'alert', sentence: noCountForTheKindLine(cropName) };
  }
  if (capacity.conditions.depth === 'unmet') {
    return { hue: 'due', mark: 'alert', sentence: noCountForTheDepthLine(cropName) };
  }
  return null;
}

/** A container with nothing left, which is what a room of nought reads. */
const NO_ROOM_LEFT = 0;

/** The three figures a room sentence is written from. */
interface RoomRequest {
  /** How many more the container has ground for, which may be nought or less. */
  readonly room: number;
  /** What the group would stand at once the form is committed. */
  readonly total: number;
  /** How many more the gardener is asking for. */
  readonly adding: number;
}

/**
 * What the room left says, once both gates have passed.
 *
 * The room is what the container holds of this crop less what already stands
 * there, because `capacityFor` answers a total for this crop's share rather than
 * a remainder. The due hue and the alert are for a figure the gardener is about
 * to go past, and the resting hue and the leaf are for one they are not; neither
 * shuts anything.
 *
 * The basis is carried through rather than dropped, because a bare number says
 * how many and never why: `capacityFor` already answered which fact it counted
 * from, and this form is one of the two surfaces that states that count.
 *
 * @param request - The room left, the total and what is being added.
 * @param basis - Which fact `capacityFor` counted the container's room from.
 * @returns The note.
 */
function roomNote(request: RoomRequest, basis: CapacityBasis): AddMoreNote {
  const { room, total, adding } = request;
  if (room <= NO_ROOM_LEFT) {
    return { hue: 'due', mark: 'alert', sentence: noRoomHereLine(total, basis) };
  }
  if (adding > room) {
    return { hue: 'due', mark: 'alert', sentence: crowdedHereLine(room, total, basis) };
  }
  return { hue: 'rest', mark: 'leaf', sentence: roomHereLine(room, total, basis) };
}

/**
 * What the container makes of the gardener adding this many.
 *
 * @param container - The thing in the bed.
 * @param crop - The crop's own curated record.
 * @param planting - The plant being added to.
 * @param request - How many more, and how many plantings share the container.
 * @returns The note.
 */
function noteFor(
  container: Container,
  crop: CropRecord,
  planting: Planting,
  request: { readonly adding: number; readonly sharing: number },
): AddMoreNote {
  const capacity = capacityFor({ container, crop, sharing: request.sharing });
  const room = {
    room: capacity.count - planting.quantity,
    total: planting.quantity + request.adding,
    adding: request.adding,
  };
  return gateNote(capacity, crop.common_name) ?? roomNote(room, capacity.basis);
}

/**
 * The form, or null where the garden no longer holds the plant.
 *
 * Null rather than a throw, for the reason `plantDetail` answers null: the form
 * is a route, so it can be standing when the plant under it goes, and the caller
 * draws what it draws for a thing that is not here any more.
 *
 * @param space - The bed the plant stands in.
 * @param garden - The garden it belongs to.
 * @param plantingId - Which plant is being added to.
 * @param adding - How many more the gardener is asking for.
 * @returns The form, or null.
 */
export function addMoreForm(
  space: GardenSpace,
  garden: Garden,
  plantingId: string,
  adding: number,
): AddMoreForm | null {
  const planting = space.plantings.find((held) => held.id === plantingId);
  if (planting === undefined) return null;
  const container = space.containers.find((held) => held.id === planting.container_id);
  if (container === undefined) return null;
  const crop = garden.crops.get(planting.crop_slug);
  if (crop === undefined) return null;
  return {
    spaceId: space.id,
    plantingId,
    cropName: crop.common_name,
    spaceName: space.name,
    containerLabel: container.label,
    standing: planting.quantity,
    adding,
    note: noteFor(container, crop, planting, {
      adding,
      sharing: sharingOf(space, container.id),
    }),
  };
}
