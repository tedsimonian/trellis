import { z } from 'zod';

import { NO_BREAK_SPACE } from './clock.js';
import { calendarDaySchema, positiveInt, positiveIntSchema, type CalendarDay } from './brands.js';

import {
  containerDepthBandSchema,
  containerKindSchema,
  containerLengthBandSchema,
  containerMaterialSchema,
  containerTypeSchema,
  exposureSchema,
  greenhouseHeatingSchema,
  greenhouseReadingKindSchema,
  greenhouseReadingSourceSchema,
  greenhouseShadingSchema,
  greenhouseStructureSchema,
  greenhouseThermometerSchema,
  greenhouseVentilationSchema,
  growLightSchema,
  growingMediumSchema,
  locationSourceSchema,
  plantingSourceSchema,
  plantingStatusSchema,
  readinessMarkSchema,
  shadeLevelSchema,
  spacePlacementSchema,
  spacePurposeSchema,
  stageKeySchema,
  supplyKindSchema,
  type ContainerKind,
  type ContainerType,
  type Exposure,
  type GreenhouseHeating,
  type GrowingMedium,
  type PlantingStatus,
  type ReadinessMark,
  type SupplyKind,
} from './generated/enums.js';
import { CUBIC_CM_PER_LITRE } from './units.js';

const DEGREES_IN_A_TURN = 360;

const MAX_PLAUSIBLE_SUN_HOURS = 24;

export const locationSchema = z.strictObject({
  label: z.string().min(1),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  timezone: z.string().min(1),
  country: z.string().length(2),
  admin1: z.string().min(1).optional(),
  source: locationSourceSchema,
});
export type Location = z.infer<typeof locationSchema>;

export const MEDIA_BY_CONTAINER_KIND: Readonly<Record<ContainerKind, readonly GrowingMedium[]>> = {
  plot: ['garden_soil', 'raised_bed_mix'],
  container: ['soilless_potting_mix'],
};

const FINAL_POSITION_BY_CONTAINER_KIND: Readonly<Record<ContainerKind, boolean>> = {
  plot: true,
  container: true,
};

export type ContainerForm = ContainerType;

export const CONTAINER_FORMS_BY_KIND: Readonly<Record<ContainerKind, readonly ContainerForm[]>> = {
  container: ['pot', 'tub', 'tray', 'grow_bag'],
  plot: ['ground', 'raised_bed'],
};

export function isFinalPosition(kind: ContainerKind): boolean {
  return FINAL_POSITION_BY_CONTAINER_KIND[kind];
}

export function canHoldAFinalPosition(
  containers: readonly { readonly kind: ContainerKind }[],
): boolean {
  return containers.length === 0 || containers.some((container) => isFinalPosition(container.kind));
}

export function standsInTheOutdoorForecast(exposure: Exposure): boolean {
  return exposure === 'outdoor';
}

export function facesTheOutdoorNight(exposure: Exposure): boolean {
  return exposure !== 'indoor';
}

export interface GrowingPlace {
  readonly exposure: Exposure;
  readonly greenhouse?: { readonly heating: GreenhouseHeating } | undefined;
}

export type FrostRegime = 'outdoor' | 'unheated_greenhouse' | 'all_year';

/**
 * Names the frost regime a space keeps. A heated greenhouse is timed all year, as indoors is, because a
 * heater is read as keeping the frost out. An unheated one keeps the outdoor frost dates, which the
 * glass moves.
 */
export function frostRegimeOf(place: GrowingPlace): FrostRegime {
  if (place.exposure === 'greenhouse') return greenhouseFrostRegimeOf(place.greenhouse);
  return place.exposure === 'outdoor' ? 'outdoor' : 'all_year';
}

function greenhouseFrostRegimeOf(glass: GrowingPlace['greenhouse']): FrostRegime {
  return glass === undefined || glass.heating === 'none' ? 'unheated_greenhouse' : 'all_year';
}

export function keepsAnOutdoorSeason(place: GrowingPlace): boolean {
  return frostRegimeOf(place) !== 'all_year';
}

export const GROWING_MEDIUM_NAMES: Readonly<Record<GrowingMedium, string>> = {
  garden_soil: 'garden soil',
  raised_bed_mix: 'raised bed mix',
  soilless_potting_mix: 'potting mix',
};

export const CONTAINER_KIND_NAMES: Readonly<Record<ContainerKind, string>> = {
  plot: 'a bed',
  container: 'a planter',
};

const CONTAINER_KIND_COUNTED: Readonly<
  Record<ContainerKind, { readonly one: string; readonly many: string }>
> = {
  plot: { one: 'bed', many: 'beds' },
  container: { one: 'planter', many: 'planters' },
};

const EITHER_KIND_COUNTED = { one: 'container', many: 'containers' } as const;

export function containersNamed(kind: ContainerKind | null, count: number): string {
  const words = kind === null ? EITHER_KIND_COUNTED : CONTAINER_KIND_COUNTED[kind];
  return `${String(count)}${NO_BREAK_SPACE}${count === 1 ? words.one : words.many}`;
}

export function containerNoun(kind: ContainerKind): string {
  return CONTAINER_KIND_COUNTED[kind].one;
}

export function uniformContainerKind(
  containers: readonly { readonly kind: ContainerKind }[],
): ContainerKind | null {
  const first = containers[0];
  if (first === undefined) return null;
  return containers.every((container) => container.kind === first.kind) ? first.kind : null;
}

/**
 * Lists the growing media a container kind takes, among those a crop allows. A planter never takes
 * garden soil, which compacts in a pot and starves the roots of air.
 */
export function mediaForContainer(
  kind: ContainerKind,
  allowed: readonly GrowingMedium[],
): readonly GrowingMedium[] {
  return MEDIA_BY_CONTAINER_KIND[kind].filter((medium) => allowed.includes(medium));
}

export function isPlot(kind: ContainerKind): boolean {
  return kind === 'plot';
}

export function isPlanter(kind: ContainerKind): boolean {
  return kind === 'container';
}

export function bedVolumeLitres(lengthCm: number, widthCm: number, depthCm: number): number {
  return (lengthCm * widthCm * depthCm) / CUBIC_CM_PER_LITRE;
}

export function bedGrowingAreaCm2(container: {
  readonly kind: ContainerKind;
  readonly depth_cm?: number | undefined;
  readonly length_cm?: number | undefined;
  readonly width_cm?: number | undefined;
  readonly volume_l?: number | undefined;
  readonly quantity: number;
}): number | null {
  if (!isPlot(container.kind)) return null;
  const areaCm2 = growingAreaCm2Each(container);
  return areaCm2 === null ? null : areaCm2 * container.quantity;
}

export function growingAreaCm2Each(container: {
  readonly depth_cm?: number | undefined;
  readonly length_cm?: number | undefined;
  readonly width_cm?: number | undefined;
  readonly volume_l?: number | undefined;
}): number | null {
  const { depth_cm, length_cm, width_cm, volume_l } = container;
  return areaCm2Across(length_cm, width_cm) ?? areaCm2Over(volume_l, depth_cm);
}

function areaCm2Across(lengthCm: number | undefined, widthCm: number | undefined): number | null {
  if (lengthCm === undefined || widthCm === undefined) return null;
  return lengthCm * widthCm;
}

function areaCm2Over(volumeL: number | undefined, depthCm: number | undefined): number | null {
  if (volumeL === undefined || depthCm === undefined) return null;
  return (volumeL * CUBIC_CM_PER_LITRE) / depthCm;
}

export const containerSchema = z
  .strictObject({
    id: z.string().min(1),
    kind: containerKindSchema,
    type: containerTypeSchema.optional(),
    material: containerMaterialSchema.optional(),
    label: z.string().min(1),
    depth_cm: z.number().positive().optional(),
    depth_band: containerDepthBandSchema.optional(),
    length_cm: z.number().positive().optional(),
    length_band: containerLengthBandSchema.optional(),
    width_cm: z.number().positive().optional(),
    width_band: containerLengthBandSchema.optional(),
    volume_l: z.number().positive().optional(),
    growing_medium: growingMediumSchema.optional(),
    already_filled: z.boolean().optional(),
    resting_since: calendarDaySchema.optional(),
    quantity: positiveIntSchema,
  })
  .check((ctx) => {
    for (const side of ['depth', 'length', 'width'] as const) {
      if (ctx.value[`${side}_band`] === undefined || ctx.value[`${side}_cm`] !== undefined)
        continue;
      ctx.issues.push({
        code: 'custom',
        input: ctx.value,
        path: [`${side}_cm`],
        message: `A container answered a ${side} band states the ${side} that band means.`,
      });
    }
  })
  .refine(({ kind, type }) => type === undefined || CONTAINER_FORMS_BY_KIND[kind].includes(type), {
    path: ['type'],
    message: 'A container type belongs to its kind.',
  });
export type Container = z.infer<typeof containerSchema>;

export function isContainerResting(container: Pick<Container, 'resting_since'>): boolean {
  return container.resting_since !== undefined;
}

export function withContainerResting(container: Container, on: CalendarDay | null): Container {
  const next = on ?? undefined;
  if (container.resting_since === next) return container;
  if (next === undefined) return withoutTheKey(container, 'resting_since');
  return { ...container, resting_since: next };
}

export const greenhouseProfileSchema = z.strictObject({
  structure: greenhouseStructureSchema,
  heating: greenhouseHeatingSchema,
  heater_set_point_c: z.number().optional(),
  ventilation: greenhouseVentilationSchema,
  shading: greenhouseShadingSchema,
  thermometer: greenhouseThermometerSchema,
  glazing_layers: positiveIntSchema.optional(),
  floor_area_m2: z.number().positive().optional(),
});
export type GreenhouseProfile = z.infer<typeof greenhouseProfileSchema>;

export const greenhouseReadingSchema = z.strictObject({
  kind: greenhouseReadingKindSchema,
  value: z.number(),
  observed_at: z.string().min(1),
  source: greenhouseReadingSourceSchema,
});

export const supplyMarkSchema = z.strictObject({
  supply: supplyKindSchema,
  mark: readinessMarkSchema,
});

export const jobDoneSchema = z.strictObject({
  template_id: z.string().min(1),
  on: calendarDaySchema,
});
export type JobDone = z.infer<typeof jobDoneSchema>;

export const stageLookSaidNotYetSchema = z.strictObject({
  stage_key: stageKeySchema,
  on: calendarDaySchema,
  past_longest_stay: z.number().int().nonnegative().default(0),
});
export type StageLookSaidNotYet = z.infer<typeof stageLookSaidNotYetSchema>;

export const plantingSchema = z.strictObject({
  id: z.string().min(1),
  container_id: z.string().min(1),
  crop_slug: z.string().min(1),
  cultivar: z.string().min(1).optional(),
  quantity: positiveIntSchema,
  source: plantingSourceSchema,
  status: plantingStatusSchema,
  current_stage_key: stageKeySchema,
  stage_entered_on: calendarDaySchema,
  started_on: calendarDaySchema.optional(),
  raised_under_cover: z.boolean().optional(),
  hardening_off_days_done: z.number().int().nonnegative().default(0),
  last_hardened_off_on: calendarDaySchema.optional(),
  hardening_run_days: z.number().int().positive().optional(),
  hardening_hours_shown: z.number().int().positive().optional(),
  last_watered_on: calendarDaySchema.optional(),
  shade_up_until: calendarDaySchema.optional(),
  empty_handed_pickings: z.number().int().nonnegative().default(0),
  still_picking_said_on: calendarDaySchema.optional(),
  ended_said_on: calendarDaySchema.optional(),
  ended_on: calendarDaySchema.optional(),
  ended_on_seen: z.literal(true).optional(),
  last_clear_night: calendarDaySchema.optional(),
  ending_awaits_answer: z.literal(true).optional(),
  kept_growing_on: calendarDaySchema.optional(),
  frost_nights_kept: z.array(calendarDaySchema).optional(),
  frost_cover_unchecked: z.array(calendarDaySchema).optional(),
  look_said_not_yet: stageLookSaidNotYetSchema.optional(),
  planting_year_index: positiveIntSchema.default(positiveInt(1)),
  supply_marks: z.array(supplyMarkSchema).default([]),
  jobs_done: z.array(jobDoneSchema).default([]),
});
export type Planting = z.infer<typeof plantingSchema>;

const TAKES_ROOM_BY_STATUS: Readonly<Record<PlantingStatus, boolean>> = {
  planned: true,
  active: true,
  overwintering: true,
  dormant: true,
  harvested: false,
  failed: false,
  removed: false,
};

export function takesRoom(planting: Pick<Planting, 'status'>): boolean {
  return TAKES_ROOM_BY_STATUS[planting.status];
}

const ENDED_STATUSES: ReadonlySet<PlantingStatus> = new Set(['harvested', 'failed', 'removed']);

export function hasEnded(status: PlantingStatus): boolean {
  return ENDED_STATUSES.has(status);
}

export function readinessMarkFor(planting: Planting, supply: SupplyKind): ReadinessMark {
  return planting.supply_marks.find((row) => row.supply === supply)?.mark ?? 'not_said';
}

export function jobDoneOn(planting: Planting, templateId: string): CalendarDay | null {
  return planting.jobs_done.find((row) => row.template_id === templateId)?.on ?? null;
}

export function withJobDone(planting: Planting, templateId: string, on: CalendarDay): Planting {
  if (jobDoneOn(planting, templateId) !== null) return planting;
  return {
    ...planting,
    jobs_done: [...planting.jobs_done, { template_id: templateId, on }],
  };
}

export function withWatering(planting: Planting, on: CalendarDay): Planting {
  if (planting.last_watered_on !== undefined && on <= planting.last_watered_on) return planting;
  return { ...planting, last_watered_on: on };
}

export function withShadeUp(planting: Planting, until: CalendarDay): Planting {
  if (planting.shade_up_until !== undefined && until <= planting.shade_up_until) return planting;
  return { ...planting, shade_up_until: until };
}

export function withEmptyHandedRun(planting: Planting, run: number): Planting {
  if (planting.empty_handed_pickings === run) return planting;
  return { ...planting, empty_handed_pickings: run };
}

export function withMorePickingToCome(planting: Planting, on: CalendarDay): Planting {
  if (planting.still_picking_said_on !== undefined && on <= planting.still_picking_said_on)
    return planting;
  return { ...planting, still_picking_said_on: on, empty_handed_pickings: 0 };
}

export function withContainer(planting: Planting, containerId: string): Planting {
  if (planting.container_id === containerId) return planting;
  return { ...planting, container_id: containerId };
}

export function withSupplyMark(
  planting: Planting,
  supply: SupplyKind,
  mark: ReadinessMark,
): Planting {
  if (readinessMarkFor(planting, supply) === mark) return planting;
  const others = planting.supply_marks.filter((row) => row.supply !== supply);
  return { ...planting, supply_marks: [...others, { supply, mark }] };
}

const spaceShapeSchema = z.strictObject({
  id: z.string().min(1),
  name: z.string().min(1),
  exposure: exposureSchema,
  placement: spacePlacementSchema,
  purpose: spacePurposeSchema.optional(),
  location: locationSchema,
  aspect_degrees: z.number().min(0).max(DEGREES_IN_A_TURN).optional(),
  has_window: z.boolean().optional(),
  sun_hours_estimate: z.number().min(0).max(MAX_PLAUSIBLE_SUN_HOURS).optional(),
  shade_level: shadeLevelSchema,
  grow_light: growLightSchema,
  greenhouse: greenhouseProfileSchema.optional(),
  greenhouse_readings: z.array(greenhouseReadingSchema).default([]),
  resting_since: calendarDaySchema.optional(),
  rest_offered_on: calendarDaySchema.optional(),
  still_tending_said_on: calendarDaySchema.optional(),
  rested_while_away_on: calendarDaySchema.optional(),
  containers: z.array(containerSchema),
  plantings: z.array(plantingSchema).default([]),
});

type RefinedSpace = z.infer<typeof spaceShapeSchema>;

export const gardenSpaceSchema = spaceShapeSchema.superRefine((space, ctx) => {
  checkGreenhouseProfilePresence(space, ctx);
  checkPlantingContainers(space, ctx);
});
export type GardenSpace = z.infer<typeof gardenSpaceSchema>;

function checkGreenhouseProfilePresence(space: RefinedSpace, ctx: z.RefinementCtx): void {
  const message = greenhouseProfileProblem(
    space.exposure === 'greenhouse',
    space.greenhouse !== undefined,
  );
  if (message !== null) ctx.addIssue({ code: 'custom', path: ['greenhouse'], message });
}

function greenhouseProfileProblem(isGreenhouse: boolean, hasProfile: boolean): string | null {
  if (isGreenhouse === hasProfile) return null;
  return isGreenhouse
    ? 'A greenhouse space must carry a greenhouse profile. Without one the engine cannot tell whether the greenhouse is heated, and guessing is the failure that kills plants.'
    : 'Only a greenhouse space may carry a greenhouse profile.';
}

function checkPlantingContainers(space: RefinedSpace, ctx: z.RefinementCtx): void {
  const containerIds = new Set(space.containers.map((container) => container.id));
  for (const [index, planting] of space.plantings.entries()) {
    if (!containerIds.has(planting.container_id)) {
      ctx.addIssue({
        code: 'custom',
        path: ['plantings', index, 'container_id'],
        message: `No container "${planting.container_id}" in this space.`,
      });
    }
  }
}

export function isResting(space: Pick<GardenSpace, 'resting_since'>): boolean {
  return space.resting_since !== undefined;
}

export function withResting<T extends GardenSpace>(space: T, on: CalendarDay | null): T {
  const next = on ?? undefined;
  const answered = wasRestedWhileAway(space) ? withoutTheKey(space, 'rested_while_away_on') : space;
  if (answered.resting_since === next) return answered;
  if (next === undefined) return withoutTheKey(answered, 'resting_since');
  return { ...answered, resting_since: next };
}

export function wasRestedWhileAway(space: Pick<GardenSpace, 'rested_while_away_on'>): boolean {
  return space.rested_while_away_on !== undefined;
}

export function withRestedWhileAway<T extends GardenSpace>(space: T, on: CalendarDay): T {
  if (isResting(space)) return space;
  return { ...space, resting_since: on, rested_while_away_on: on };
}

/**
 * Drops a key rather than setting it to undefined. Under `exactOptionalPropertyTypes` a key set to
 * undefined is not absent, and a strict schema refuses it.
 */
function withoutTheKey<T extends object>(source: T, key: string): T {
  return Object.fromEntries(Object.entries(source).filter(([name]) => name !== key)) as T;
}
