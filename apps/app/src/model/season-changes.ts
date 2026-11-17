import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  bedVolumeLitres,
  type CalendarDay,
  type ClimateCell,
  type Container,
  type ContainerDepthBand,
  type ContainerForm,
  type ContainerLengthBand,
  type Forecast,
  type GardenSpace,
  type GreenhouseHeating,
  type GreenhouseThermometer,
  type GreenhouseVentilation,
  type GrowLight,
  type Location,
  type Planting,
  planterSides,
  planterSizeOf,
  type PositiveInt,
  type ReadinessMark,
  type ShadeLevel,
  type SpacePurpose,
  type SupplyKind,
  takesRoom,
  withContainer,
  withContainerResting,
  withRestedWhileAway,
  withResting,
  withSupplyMark,
} from '@trellis/domain';
import { plantCountFor } from '@trellis/task-engine';

import type { WireSeededSeason } from './wire-season';

export interface ContainerRef {
  readonly spaceId: string;
  readonly containerId: string;
}

export interface PlantingRef {
  readonly spaceId: string;
  readonly plantingId: string;
}

function withSpaceRemade(
  wire: WireSeededSeason,
  spaceId: string,
  remake: (space: GardenSpace) => GardenSpace,
): WireSeededSeason {
  if (!wire.spaces.some((space) => space.id === spaceId)) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((space) => (space.id === spaceId ? remake(space) : space)),
  };
}

function withSpaceAnswer(
  wire: WireSeededSeason,
  spaceId: string,
  answer: Partial<GardenSpace>,
): WireSeededSeason {
  return withSpaceRemade(wire, spaceId, (space) => ({ ...space, ...answer }));
}

function containerIn(wire: WireSeededSeason, container: ContainerRef): Container | undefined {
  return wire.spaces
    .find((space) => space.id === container.spaceId)
    ?.containers.find((one) => one.id === container.containerId);
}

function plantingIn(wire: WireSeededSeason, planting: PlantingRef): Planting | undefined {
  return wire.spaces
    .find((space) => space.id === planting.spaceId)
    ?.plantings.find((one) => one.id === planting.plantingId);
}

/**
 * Replaces one container with what `remake` makes of it, in a new season even when `remake` changes
 * nothing.
 *
 * @returns the same season only when its space holds no such container
 */
function withContainerRemade(
  wire: WireSeededSeason,
  container: ContainerRef,
  remake: (container: Container) => Container,
): WireSeededSeason {
  if (containerIn(wire, container) === undefined) return wire;
  return withSpaceRemade(wire, container.spaceId, (space) => ({
    ...space,
    containers: space.containers.map((one) =>
      one.id === container.containerId ? remake(one) : one,
    ),
  }));
}

/**
 * Replaces one planting with what `remake` makes of it, in a new season even when `remake` changes
 * nothing.
 *
 * @returns the same season only when its space holds no such planting
 */
function withPlantingRemade(
  wire: WireSeededSeason,
  planting: PlantingRef,
  remake: (planting: Planting) => Planting,
): WireSeededSeason {
  if (plantingIn(wire, planting) === undefined) return wire;
  return withSpaceRemade(wire, planting.spaceId, (space) => ({
    ...space,
    plantings: space.plantings.map((one) => (one.id === planting.plantingId ? remake(one) : one)),
  }));
}

/**
 * Remakes a container, then recounts each planned planting in it whose count still matches what
 * the container held before.
 */
function withContainerRecounted(
  wire: WireSeededSeason,
  container: ContainerRef,
  remake: (before: Container) => Container,
): WireSeededSeason {
  const before = containerIn(wire, container);
  if (before === undefined) return wire;
  const remade = withContainerRemade(wire, container, remake);
  return withSpaceRemade(remade, container.spaceId, (space) =>
    recounted(space, before, wire.crops),
  );
}

export function withSpaceName(
  wire: WireSeededSeason,
  spaceId: string,
  name: string,
): WireSeededSeason {
  return withSpaceAnswer(wire, spaceId, { name });
}

export function withContainerLabel(
  wire: WireSeededSeason,
  container: ContainerRef,
  label: string,
): WireSeededSeason {
  return withContainerRemade(wire, container, (one) => ({ ...one, label }));
}

export interface ContainerSize {
  readonly depthCm: number | null;
  readonly depthBand: ContainerDepthBand | null;
  readonly lengthCm: number | null;
  readonly lengthBand: ContainerLengthBand | null;
  readonly widthCm: number | null;
  readonly widthBand: ContainerLengthBand | null;
  readonly volumeL: number | null;
}

/**
 * Gives a null answer no key at all, because a key that holds `undefined` still reads as answered.
 */
function fieldAnswered<Field extends keyof Container>(
  field: Field,
  answer: NonNullable<Container[Field]> | null,
): Partial<Container> {
  return answer === null ? {} : { [field]: answer };
}

export function withContainerSize(
  wire: WireSeededSeason,
  container: ContainerRef,
  size: ContainerSize,
): WireSeededSeason {
  const answered: Partial<Container> = {
    ...fieldAnswered('depth_cm', size.depthCm),
    ...fieldAnswered('depth_band', size.depthBand),
    ...fieldAnswered('length_cm', size.lengthCm),
    ...fieldAnswered('length_band', size.lengthBand),
    ...fieldAnswered('width_cm', size.widthCm),
    ...fieldAnswered('width_band', size.widthBand),
    ...fieldAnswered('volume_l', size.volumeL),
  };
  return withContainerRecounted(wire, container, (one) => ({ ...one, ...answered }));
}

type CropLookup = (slug: string) => CropRecord | undefined;

function recountedPlantings(
  space: GardenSpace,
  before: Container,
  after: Container,
  cropOf: CropLookup,
): Planting[] {
  const sharing = space.plantings.filter(
    (planting) => planting.container_id === after.id && takesRoom(planting),
  ).length;
  return space.plantings.map((planting) => {
    if (planting.container_id !== after.id || planting.status !== 'planned') return planting;
    const crop = cropOf(planting.crop_slug);
    if (planting.quantity !== plantCountFor({ container: before, crop, sharing })) return planting;
    return { ...planting, quantity: plantCountFor({ container: after, crop, sharing }) };
  });
}

function recounted(
  space: GardenSpace,
  before: Container,
  crops: Readonly<Record<string, CropRecord>>,
): GardenSpace {
  const after = space.containers.find((one) => one.id === before.id);
  if (after === undefined) return space;
  return { ...space, plantings: recountedPlantings(space, before, after, (slug) => crops[slug]) };
}

export interface PlantCountChange {
  readonly cropName: string;
  readonly from: number;
  readonly to: number;
}

export function plantCountChanges(
  space: GardenSpace,
  containerId: string,
  quantity: PositiveInt,
  crops: ReadonlyMap<string, CropRecord>,
): readonly PlantCountChange[] {
  const before = space.containers.find((one) => one.id === containerId);
  if (before === undefined) return [];
  const recounts = recountedPlantings(space, before, { ...before, quantity }, (slug) =>
    crops.get(slug),
  );
  const changes = space.plantings.flatMap((planting, index) =>
    countChangeOf(planting, recounts[index]?.quantity ?? planting.quantity, crops),
  );
  return [...changes.reduce(addedByCrop, new Map<string, PlantCountChange>()).values()];
}

function countChangeOf(
  before: Planting,
  to: number,
  crops: ReadonlyMap<string, CropRecord>,
): PlantCountChange[] {
  const cropName = crops.get(before.crop_slug)?.common_name;
  if (cropName === undefined || to === before.quantity) return [];
  return [{ cropName, from: before.quantity, to }];
}

function addedByCrop(
  byCrop: Map<string, PlantCountChange>,
  change: PlantCountChange,
): Map<string, PlantCountChange> {
  const counted = byCrop.get(change.cropName);
  if (counted === undefined) return byCrop.set(change.cropName, change);
  return byCrop.set(change.cropName, {
    cropName: change.cropName,
    from: counted.from + change.from,
    to: counted.to + change.to,
  });
}

export function withContainerQuantity(
  wire: WireSeededSeason,
  container: ContainerRef,
  quantity: PositiveInt,
): WireSeededSeason {
  return withContainerRecounted(wire, container, (one) => ({ ...one, quantity }));
}

function planterRedrawnFor(container: Container, type: ContainerForm): Partial<Container> {
  const size = planterSizeOf(container);
  if (size === null) return {};
  const { length_cm, width_cm } = planterSides(size, type);
  return {
    length_cm,
    width_cm,
    ...(container.depth_cm === undefined
      ? {}
      : { volume_l: bedVolumeLitres(length_cm, width_cm, container.depth_cm) }),
  };
}

export function withContainerType(
  wire: WireSeededSeason,
  container: ContainerRef,
  type: ContainerForm,
): WireSeededSeason {
  return withContainerRecounted(wire, container, (one) => ({
    ...one,
    type,
    ...planterRedrawnFor(one, type),
  }));
}

export function withContainerFilled(
  wire: WireSeededSeason,
  container: ContainerRef,
  filled: boolean,
): WireSeededSeason {
  return withContainerRemade(wire, container, (one) => ({ ...one, already_filled: filled }));
}

/**
 * Rests a container from `since`, or wakes it when `since` is null.
 *
 * @returns the same season when the container is already so, because a new one would replan
 */
export function withContainerRested(
  wire: WireSeededSeason,
  container: ContainerRef,
  since: CalendarDay | null,
): WireSeededSeason {
  const before = containerIn(wire, container);
  if (before === undefined) return wire;
  const rested = withContainerResting(before, since);
  return rested === before ? wire : withContainerRemade(wire, container, () => rested);
}

export function withContainerAdded(
  wire: WireSeededSeason,
  spaceId: string,
  container: Container,
  growing: readonly Planting[],
  crops: ReadonlyMap<string, CropRecord>,
): WireSeededSeason {
  const space = wire.spaces.find((one) => one.id === spaceId);
  if (space === undefined) return wire;
  const added = withSpaceAnswer(wire, spaceId, {
    containers: [...space.containers, container],
    plantings: [...space.plantings, ...growing],
  });
  return { ...added, crops: { ...Object.fromEntries(crops), ...added.crops } };
}

export function withSpaceResting(
  wire: WireSeededSeason,
  spaceId: string,
  since: CalendarDay | null,
): WireSeededSeason {
  const space = wire.spaces.find((one) => one.id === spaceId);
  if (space === undefined) return wire;
  const rested = withResting(space, since);
  return rested === space
    ? wire
    : { ...wire, spaces: wire.spaces.map((one) => (one.id === spaceId ? rested : one)) };
}

export function withSpacesRestedWhileAway(
  wire: WireSeededSeason,
  spaceIds: readonly string[],
  on: CalendarDay,
): WireSeededSeason {
  const resting = new Set(spaceIds);
  const spaces = wire.spaces.map((one) =>
    resting.has(one.id) ? withRestedWhileAway(one, on) : one,
  );
  const moved = spaces.some((one, index) => one !== wire.spaces[index]);
  return moved ? { ...wire, spaces } : wire;
}

export function withRestOffered(
  wire: WireSeededSeason,
  spaceId: string,
  on: CalendarDay,
): WireSeededSeason {
  return withSpaceAnswer(wire, spaceId, { rest_offered_on: on });
}

export function withStillTending(
  wire: WireSeededSeason,
  spaceId: string,
  on: CalendarDay,
): WireSeededSeason {
  return withSpaceAnswer(wire, spaceId, { still_tending_said_on: on });
}

export function withSpacePurpose(
  wire: WireSeededSeason,
  spaceId: string,
  purpose: SpacePurpose,
): WireSeededSeason {
  return withSpaceAnswer(wire, spaceId, { purpose });
}

export function withSpaceSun(
  wire: WireSeededSeason,
  spaceId: string,
  hours: number | undefined,
  shade: ShadeLevel,
): WireSeededSeason {
  return withSpaceRemade(wire, spaceId, (space) => withSun(space, hours, shade));
}

/**
 * Sets a space's shade, and its sun hours where they were given. Unknown hours delete the key rather
 * than hold `undefined`, because `Object.keys`, `Object.hasOwn` and zod all still find a key that
 * holds `undefined`.
 */
function withSun(space: GardenSpace, hours: number | undefined, shade: ShadeLevel): GardenSpace {
  const said: GardenSpace = { ...space, shade_level: shade };
  if (hours !== undefined) return { ...said, sun_hours_estimate: hours };
  delete said.sun_hours_estimate;
  return said;
}

type GreenhouseFitted =
  | { readonly thermometer: GreenhouseThermometer }
  | { readonly ventilation: GreenhouseVentilation }
  | { readonly heating: GreenhouseHeating };

export type GardenFitting = GreenhouseFitted | { readonly growLight: GrowLight };

export function withFitting(
  wire: WireSeededSeason,
  spaceId: string,
  fitted: GardenFitting,
): WireSeededSeason {
  if ('growLight' in fitted) {
    return withSpaceAnswer(wire, spaceId, { grow_light: fitted.growLight });
  }
  const glass = wire.spaces.find((one) => one.id === spaceId)?.greenhouse;
  if (glass === undefined) return wire;
  return withSpaceAnswer(wire, spaceId, { greenhouse: fittedGlass(glass, fitted) });
}

type WireGreenhouse = NonNullable<WireSeededSeason['spaces'][number]['greenhouse']>;

function fittedGlass(glass: WireGreenhouse, fitted: GreenhouseFitted): WireGreenhouse {
  const next = { ...glass, ...fitted };
  if ('heating' in fitted && fitted.heating === 'none') delete next.heater_set_point_c;
  return next;
}

export function withPlantingCount(
  wire: WireSeededSeason,
  planting: PlantingRef,
  next: (count: number) => PositiveInt,
): WireSeededSeason {
  return withPlantingRemade(wire, planting, (one) => ({ ...one, quantity: next(one.quantity) }));
}

export function withSupplyMarked(
  wire: WireSeededSeason,
  planting: PlantingRef,
  supply: SupplyKind,
  mark: ReadinessMark,
): WireSeededSeason {
  return withPlantingRemade(wire, planting, (one) => withSupplyMark(one, supply, mark));
}

export function withPlantingMoved(
  wire: WireSeededSeason,
  planting: PlantingRef,
  destination: ContainerRef,
): WireSeededSeason {
  if (planting.spaceId === destination.spaceId) {
    return withPlantingRemade(wire, planting, (one) => withContainer(one, destination.containerId));
  }
  const moving = plantingIn(wire, planting);
  if (moving === undefined || containerIn(wire, destination) === undefined) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((space) => {
      if (space.id === planting.spaceId) {
        return {
          ...space,
          plantings: space.plantings.filter((one) => one.id !== planting.plantingId),
        };
      }
      if (space.id === destination.spaceId) {
        return {
          ...space,
          plantings: [...space.plantings, withContainer(moving, destination.containerId)],
        };
      }
      return space;
    }),
  };
}

export interface MovedPlace {
  readonly location: Location;
  readonly climate: ClimateCell;
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
}

export function withGardenPlace(wire: WireSeededSeason, place: MovedPlace): WireSeededSeason {
  return {
    ...wire,
    spaces: wire.spaces.map((space) => ({ ...space, location: place.location })),
    climate: place.climate,
    climateWarning: place.climateWarning,
    forecast: place.forecast,
  };
}

export function withPlanMovedSaid(wire: WireSeededSeason, today: CalendarDay): WireSeededSeason {
  const replan = wire.replan;
  if (replan?.saidOn !== null) return wire;
  return { ...wire, replan: { ...replan, saidOn: today } };
}
