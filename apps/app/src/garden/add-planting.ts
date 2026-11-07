import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  capacityFor,
  containerFactsOf,
  containerSuitsCrop,
  plantCountFor,
  type CapacityBasis,
  type StartingRoute,
} from '@trellis/task-engine';
import {
  type CalendarDay,
  type ClimateCell,
  type Container,
  CONTAINER_KIND_NAMES,
  type GardenSpace,
  minutesAWeekOf,
  type Planting,
  positiveInt,
  type SpacePurpose,
  takesRoom,
  type TimeInvestment,
  uniformContainerKind,
  type UnitPreferences,
} from '@trellis/domain';

import type { HowFarAlong, StartingAnswer } from '../model/answers';
import { plantCount } from '../model/plant-count';
import { lengthIn } from './containers/size-bands';
import { indoorLightOf } from './light';
import {
  shortlistFor,
  type Shortlist,
  type ShortlistRow,
  type SpaceFacts,
  type Struggle,
} from './shortlist';
import { alongFor, routeFor } from './setup/starting-route';
import { plantsInsteadIn } from './conditions';
import { beginningOf } from './space';
import { inContainerCaption } from './copy';
import { containerStoodIn } from './naming';

const NOT_SAID: SpacePurpose = 'trying_it';

function suitedFor(space: GardenSpace, crop: CropRecord): readonly Container[] {
  return space.containers.filter((container) =>
    containerSuitsCrop(crop, containerFactsOf(container)),
  );
}

function hasRoomFor(space: GardenSpace, crop: CropRecord, container: Container): boolean {
  return capacityFor({ container, crop, sharing: cropsIn(space, container) + 1 }).count > 0;
}

function containerForCrop(space: GardenSpace, crop: CropRecord): Container | null {
  const roomy = suitedFor(space, crop).filter((container) => hasRoomFor(space, crop, container));
  const ranked = [...roomy].sort(
    (a, b) => depthGuessed(crop, a) - depthGuessed(crop, b) || roomOrder(space, a, b),
  );
  return ranked[0] ?? null;
}

export function containersFitting(
  space: GardenSpace,
  crops: readonly CropRecord[],
): readonly Container[] {
  const suited = space.containers.filter((container) =>
    crops.every(
      (crop) =>
        containerSuitsCrop(crop, containerFactsOf(container)) && hasRoomFor(space, crop, container),
    ),
  );
  const guessed = (container: Container): number =>
    crops.reduce((total, crop) => total + depthGuessed(crop, container), 0);
  return [...suited].sort((a, b) => guessed(a) - guessed(b) || roomOrder(space, a, b));
}

function depthGuessed(crop: CropRecord, container: Container): number {
  const needsDepth = crop.suitability.container_depth_min_cm !== undefined;
  return needsDepth && container.depth_cm === undefined ? 1 : 0;
}

function roomOrder(space: GardenSpace, a: Container, b: Container): number {
  const standing = plantsIn(space, a) - plantsIn(space, b);
  if (standing !== 0) return standing;
  return heldBy(b) - heldBy(a);
}

function plantsIn(space: GardenSpace, container: Container): number {
  return plantCount(space.plantings.filter((planting) => holdsRoomIn(planting, container)));
}

function holdsRoomIn(planting: Planting, container: Container): boolean {
  return planting.container_id === container.id && takesRoom(planting);
}

function heldBy(container: Container): number {
  return (container.volume_l ?? 0) * container.quantity;
}

function depthToSortBy(container: Container): number {
  return container.depth_cm ?? 0;
}

export function containerNameFor(space: GardenSpace, container: Container | null = null): string {
  if (container !== null) return CONTAINER_KIND_NAMES[container.kind];
  const only = uniformContainerKind(space.containers);
  if (only !== null) return CONTAINER_KIND_NAMES[only];
  const deepest = [...space.containers].sort((a, b) => depthToSortBy(b) - depthToSortBy(a))[0];
  return CONTAINER_KIND_NAMES[deepest?.kind ?? 'container'];
}

export function factsForSpace(
  space: GardenSpace,
  climate: ClimateCell,
  today: Date,
  container: Container | null = null,
): SpaceFacts {
  return {
    exposure: space.exposure,
    greenhouse: space.greenhouse,
    containers: (container === null ? space.containers : [container]).map(containerFactsOf),
    sunHours: space.sun_hours_estimate,
    light: indoorLightOf(space),
    climate,
    today,
  };
}

export interface SpaceShortlistInput {
  readonly space: GardenSpace;
  readonly catalogue: readonly CropRecord[];
  readonly climate: ClimateCell;
  readonly timeInvestment: TimeInvestment;
  readonly units: UnitPreferences;
  readonly today: Date;
  readonly container?: Container | null;
}

export function shortlistForSpace(input: SpaceShortlistInput): Shortlist {
  const container = input.container ?? null;
  return shortlistFor({
    catalogue: input.catalogue,
    facts: factsForSpace(input.space, input.climate, input.today, container),
    purpose: input.space.purpose ?? NOT_SAID,
    minutesAWeek: minutesAWeekOf(input.timeInvestment),
    depthOf: (centimetres) => lengthIn(centimetres, input.units),
    containerName: containerNameFor(input.space, container),
  });
}

interface NewPlantingInput {
  readonly space: GardenSpace;
  readonly crop: CropRecord;
  readonly struggle: Struggle | null;
  readonly today: CalendarDay;
  readonly othersArriving?: number;
  readonly route?: StartingRoute | null;
  readonly along?: HowFarAlong | null;
  readonly container: Container;
  readonly count?: number | undefined;
}

function sharingFor(input: NewPlantingInput, container: Container): number {
  const standing = input.space.plantings.filter((planting) =>
    holdsRoomIn(planting, container),
  ).length;
  return standing + (input.othersArriving ?? 0) + 1;
}

function plantingFor(input: NewPlantingInput): Planting {
  const { container } = input;
  return {
    id: `${input.space.id}-${input.crop.slug}-${input.today}`,
    container_id: container.id,
    crop_slug: input.crop.slug,
    quantity:
      input.count === undefined
        ? plantCountFor({ container, crop: input.crop, sharing: sharingFor(input, container) })
        : positiveInt(input.count),
    ...beginningOf({
      crop: input.crop,
      struggle: input.struggle,
      exposure: input.space.exposure,
      route: input.route ?? null,
      along: input.along ?? null,
      kind: container.kind,
      today: input.today,
    }),
    hardening_off_days_done: 0,
    planting_year_index: positiveInt(1),
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

export interface ChosenPlants {
  readonly plantings: readonly Planting[];
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly unplaced: readonly UnplacedPick[];
}

export type UnplacedReason = 'no_container_suits' | 'every_container_full';

export interface UnplacedPick {
  readonly crop: CropRecord;
  readonly reason: UnplacedReason;
}

function everyRowOf(shortlist: Shortlist): readonly ShortlistRow[] {
  return [...shortlist.offered, ...shortlist.fits, ...shortlist.struggles];
}

function cropsIn(space: GardenSpace, container: Container): number {
  return space.plantings.filter((planting) => holdsRoomIn(planting, container)).length;
}

interface PlacedPick {
  readonly row: ShortlistRow;
  readonly container: Container;
}

interface PlacedPicks {
  readonly placed: readonly PlacedPick[];
  readonly unplaced: readonly UnplacedPick[];
}

function unplacedReason(space: GardenSpace, crop: CropRecord): UnplacedReason {
  return suitedFor(space, crop).length > 0 ? 'every_container_full' : 'no_container_suits';
}

function placePicks(
  space: GardenSpace,
  picks: readonly string[],
  shortlist: Shortlist,
  chosen: Container | null = null,
): PlacedPicks {
  const rows = new Map(everyRowOf(shortlist).map((row) => [row.crop.slug, row]));
  const placed: PlacedPick[] = [];
  const unplaced: UnplacedPick[] = [];
  for (const slug of picks) {
    const row = rows.get(slug);
    if (row === undefined) continue;
    const container = chosen ?? containerForCrop(space, row.crop);
    if (container === null)
      unplaced.push({ crop: row.crop, reason: unplacedReason(space, row.crop) });
    else placed.push({ row, container });
  }
  return { placed, unplaced };
}

export function fullRowsIn(space: GardenSpace, shortlist: Shortlist): readonly string[] {
  return everyRowOf(shortlist)
    .filter(
      (row) =>
        containerForCrop(space, row.crop) === null &&
        unplacedReason(space, row.crop) === 'every_container_full',
    )
    .map((row) => row.crop.slug);
}

export function unplacedIn(
  space: GardenSpace,
  picks: readonly string[],
  shortlist: Shortlist,
  chosen: Container | null = null,
): readonly UnplacedPick[] {
  return placePicks(space, picks, shortlist, chosen).unplaced;
}

export interface CropRoom {
  readonly count: number;
  readonly basis: CapacityBasis;
  readonly container: Container;
}

export interface CropRoomInput {
  readonly space: GardenSpace;
  readonly picks: readonly string[];
  readonly shortlist: Shortlist;
  readonly container?: Container | null;
}

export function roomForPicks(input: CropRoomInput): ReadonlyMap<string, CropRoom> {
  const { space, picks, shortlist } = input;
  const chosen = input.container ?? null;
  const arriving = new Map<string, readonly string[]>();
  for (const pick of placePicks(space, picks, shortlist, chosen).placed) {
    const held = arriving.get(pick.container.id) ?? [];
    arriving.set(pick.container.id, [...held, pick.row.crop.slug]);
  }

  const room = new Map<string, CropRoom>();
  for (const row of everyRowOf(shortlist)) {
    const container = chosen ?? containerForCrop(space, row.crop);
    if (container === null) continue;
    const others = (arriving.get(container.id) ?? []).filter((slug) => slug !== row.crop.slug);
    const capacity = capacityFor({
      container,
      crop: row.crop,
      sharing: cropsIn(space, container) + others.length + 1,
    });
    if (!capacity.holdsTheCrop) continue;
    room.set(row.crop.slug, { count: capacity.count, basis: capacity.basis, container });
  }
  return room;
}

export interface PickedCount {
  readonly crop: CropRecord;
  readonly container: Container;
  readonly room: CropRoom | null;
  readonly suggested: number;
}

const FEWEST_PLANTS = 1;

export function countsFor(input: CropRoomInput): readonly PickedCount[] {
  const rooms = roomForPicks(input);
  const { space, picks, shortlist } = input;
  return placePicks(space, picks, shortlist, input.container ?? null).placed.map(
    ({ row, container }) => {
      const room = rooms.get(row.crop.slug) ?? null;
      return {
        crop: row.crop,
        container,
        room,
        suggested: Math.max(FEWEST_PLANTS, room?.count ?? 0),
      };
    },
  );
}

export interface ChosenPlantsInput {
  readonly space: GardenSpace;
  readonly picks: readonly string[];
  readonly shortlist: Shortlist;
  readonly today: CalendarDay;
  readonly routes?: readonly StartingAnswer[];
  readonly container?: Container | null;
  readonly counts?: ReadonlyMap<string, number>;
}

function arrivingIn(placed: readonly PlacedPick[]): ReadonlyMap<string, number> {
  const arriving = new Map<string, number>();
  for (const { container } of placed) {
    arriving.set(container.id, (arriving.get(container.id) ?? 0) + 1);
  }
  return arriving;
}

function startOf(input: ChosenPlantsInput, slug: string) {
  const routes = input.routes ?? [];
  return { route: routeFor(routes, slug), along: alongFor(routes, slug) };
}

function plantedPick(
  input: ChosenPlantsInput,
  pick: PlacedPick,
  arriving: ReadonlyMap<string, number>,
): Planting {
  const { row, container } = pick;
  return plantingFor({
    space: input.space,
    crop: row.crop,
    struggle: row.struggle ?? plantsInsteadIn(row.report),
    today: input.today,
    container,
    othersArriving: (arriving.get(container.id) ?? 1) - 1,
    ...startOf(input, row.crop.slug),
    count: input.counts?.get(row.crop.slug),
  });
}

export function plantingsFor(input: ChosenPlantsInput): ChosenPlants {
  const { space, picks, shortlist } = input;
  const { placed, unplaced } = placePicks(space, picks, shortlist, input.container ?? null);
  const arriving = arrivingIn(placed);
  const plantings = placed.map((pick) => plantedPick(input, pick, arriving));
  const crops = new Map(placed.map(({ row }) => [row.crop.slug, row.crop]));
  return { plantings, crops, unplaced };
}

export function namesOf(unplaced: readonly UnplacedPick[]): readonly string[] {
  return unplaced.map((pick) => pick.crop.common_name.toLowerCase());
}

export function fullNamesOf(unplaced: readonly UnplacedPick[]): readonly string[] {
  return namesOf(unplaced.filter((pick) => pick.reason === 'every_container_full'));
}

export function noPickHasRoom(
  picks: readonly string[],
  unplaced: readonly UnplacedPick[],
): boolean {
  return (
    picks.length > 0 &&
    unplaced.length === picks.length &&
    unplaced.every((pick) => pick.reason === 'every_container_full')
  );
}

function containerNamesByCrop(space: GardenSpace): ReadonlyMap<string, ReadonlySet<string>> {
  const names = new Map<string, Set<string>>();
  for (const planting of space.plantings.filter(takesRoom)) {
    const name = containerStoodIn(space, planting.container_id);
    if (name === null) continue;
    names.set(planting.crop_slug, (names.get(planting.crop_slug) ?? new Set()).add(name));
  }
  return names;
}

export function cropsHereBy(space: GardenSpace): ReadonlyMap<string, string> {
  return new Map(
    [...containerNamesByCrop(space)].map(([slug, names]) => [slug, inContainerCaption([...names])]),
  );
}
