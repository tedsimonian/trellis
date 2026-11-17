import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  type CalendarDay,
  type ClimateCell,
  type Container,
  type ContainerDepthBand,
  type ContainerLengthBand,
  type ContainerForm,
  bedVolumeLitres,
  type Forecast,
  type ForecastDay,
  type GardenSpace,
  type GreenhouseHeating,
  type GreenhouseThermometer,
  type GreenhouseVentilation,
  type HeldNote,
  type Location,
  type GrowLight,
  type Planting,
  planterSides,
  planterSizeOf,
  type PositiveInt,
  type RainFellReason,
  type RainMeasuredBy,
  type ReadinessMark,
  redrawn,
  type ShadeLevel,
  type SpacePurpose,
  type StageLookSaidNotYet,
  type SupplyKind,
  type TaskCandidate,
  type TimeInvestment,
  timeInvestmentForTimeBudgetChoice,
  weeklyTimeBudgetSchema,
  withContainer,
  withContainerResting,
  withRestedWhileAway,
  withResting,
  withSupplyMark,
  takesRoom,
} from '@trellis/domain';
import { plantCountFor, TEMPLATES_BY_ID, type SeededDay } from '@trellis/task-engine';

import { logFailure } from '../crash/log';
import { wireCard, type AnsweredCards } from './answered-cards';
import { calendarDayOfYear } from './calendar';
import {
  type WireCandidate,
  type WireReplan,
  type WireReplanAdded,
  type WireSeededDay,
  type WireSeededSeason,
} from './wire-season';

export type Spaces = readonly [GardenSpace, ...GardenSpace[]];

export interface Season {
  readonly spaces: Spaces;
  readonly crops: ReadonlyMap<string, CropRecord>;
  readonly climate: ClimateCell;
  readonly climateWarning: string | null;
  readonly forecast: Forecast;
  readonly timeInvestment: TimeInvestment | null;
  readonly replan: WireReplan | null;
  readonly days: readonly SeededDay[];
}

function reviveCandidate(wire: WireCandidate): TaskCandidate {
  return {
    ...wire,
    window_start: new Date(wire.window_start),
    window_end: new Date(wire.window_end),
  };
}

function reviveDay(wire: WireSeededDay): SeededDay {
  return {
    date: wire.date,
    released: wire.released.map(reviveCandidate),
    held: wire.held,
    heldByBudget: wire.heldByBudget,
    withdrawn: wire.withdrawn.map(reviveCandidate),
  };
}

function spacesOf(wire: WireSeededSeason): Spaces {
  const [first, ...rest] = wire.spaces;
  if (first === undefined) throw new Error('A season names no garden space.');
  return [first, ...rest];
}

export function candidatesById(season: Season): ReadonlyMap<string, TaskCandidate> {
  const byId = new Map<string, TaskCandidate>();
  for (const day of season.days) {
    for (const candidate of day.released) byId.set(candidate.id, candidate);
  }
  return byId;
}

export function cardsOf(season: Season, taskIds: readonly string[]): AnsweredCards {
  const byId = candidatesById(season);
  return Object.fromEntries(
    taskIds.flatMap((id) => {
      const card = byId.get(id);
      return card === undefined ? [] : [[id, wireCard(card)] as const];
    }),
  );
}

export function spaceIn(season: Season, spaceId: string): GardenSpace | null {
  return season.spaces.find((space) => space.id === spaceId) ?? null;
}

export function seasonFromWire(wire: WireSeededSeason): Season {
  return {
    spaces: spacesOf(wire),
    crops: new Map(Object.entries(wire.crops)),
    climate: wire.climate,
    climateWarning: wire.climateWarning,
    forecast: wire.forecast,
    timeInvestment: wire.timeInvestment,
    replan: wire.replan,
    days: wire.days.map(reviveDay),
  };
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

export function withSpaceName(
  wire: WireSeededSeason,
  spaceId: string,
  name: string,
): WireSeededSeason {
  return withSpaceAnswer(wire, spaceId, { name });
}

export function withContainerLabel(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  label: string,
): WireSeededSeason {
  return withContainerAnswer(wire, spaceId, containerId, { label });
}

function withContainerAnswer(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  answer: Partial<Container>,
): WireSeededSeason {
  const held = wire.spaces.find((one) => one.id === spaceId);
  if (held?.containers.some((one) => one.id === containerId) !== true) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((one) =>
      one.id === spaceId
        ? {
            ...one,
            containers: one.containers.map((container) =>
              container.id === containerId ? { ...container, ...answer } : container,
            ),
          }
        : one,
    ),
  };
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

function depthAnswered(depthCm: number | null): Partial<Container> {
  return depthCm === null ? {} : { depth_cm: depthCm };
}

export function withContainerSize(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  size: ContainerSize,
): WireSeededSeason {
  const sized = withContainerAnswer(wire, spaceId, containerId, {
    ...depthAnswered(size.depthCm),
    ...(size.depthBand === null ? {} : { depth_band: size.depthBand }),
    ...(size.lengthCm === null ? {} : { length_cm: size.lengthCm }),
    ...(size.lengthBand === null ? {} : { length_band: size.lengthBand }),
    ...(size.widthCm === null ? {} : { width_cm: size.widthCm }),
    ...(size.widthBand === null ? {} : { width_band: size.widthBand }),
    ...(size.volumeL === null ? {} : { volume_l: size.volumeL }),
  });
  const before = wire.spaces
    .find((one) => one.id === spaceId)
    ?.containers.find((one) => one.id === containerId);
  if (before === undefined) return sized;
  return withSpaceRemade(sized, spaceId, (space) =>
    recounted(space, before, containerId, wire.crops),
  );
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
  containerId: string,
  crops: Readonly<Record<string, CropRecord>>,
): GardenSpace {
  const after = space.containers.find((one) => one.id === containerId);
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
  spaceId: string,
  containerId: string,
  quantity: PositiveInt,
): WireSeededSeason {
  const counted = withContainerAnswer(wire, spaceId, containerId, { quantity });
  const before = wire.spaces
    .find((one) => one.id === spaceId)
    ?.containers.find((one) => one.id === containerId);
  if (before === undefined) return counted;
  return withSpaceRemade(counted, spaceId, (space) =>
    recounted(space, before, containerId, wire.crops),
  );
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
  spaceId: string,
  containerId: string,
  type: ContainerForm,
): WireSeededSeason {
  const before = wire.spaces
    .find((one) => one.id === spaceId)
    ?.containers.find((one) => one.id === containerId);
  if (before === undefined) return wire;
  const typed = withContainerAnswer(wire, spaceId, containerId, {
    type,
    ...planterRedrawnFor(before, type),
  });
  return withSpaceRemade(typed, spaceId, (space) =>
    recounted(space, before, containerId, wire.crops),
  );
}

export function withContainerFilled(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  filled: boolean,
): WireSeededSeason {
  return withContainerAnswer(wire, spaceId, containerId, { already_filled: filled });
}

export function withWireContainerResting(
  wire: WireSeededSeason,
  spaceId: string,
  containerId: string,
  since: CalendarDay | null,
): WireSeededSeason {
  const held = wire.spaces.find((one) => one.id === spaceId);
  const container = held?.containers.find((one) => one.id === containerId);
  if (container === undefined) return wire;
  const rested = withContainerResting(container, since);
  if (rested === container) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((one) =>
      one.id === spaceId
        ? {
            ...one,
            containers: one.containers.map((each) => (each.id === containerId ? rested : each)),
          }
        : one,
    ),
  };
}

export function withContainerAdded(
  wire: WireSeededSeason,
  spaceId: string,
  container: Container,
  growing: readonly Planting[],
  crops: ReadonlyMap<string, CropRecord>,
): WireSeededSeason {
  const held = wire.spaces.find((one) => one.id === spaceId);
  if (held === undefined) return wire;
  const added = withSpaceAnswer(wire, spaceId, {
    containers: [...held.containers, container],
    plantings: [...held.plantings, ...growing],
  });
  return { ...added, crops: { ...Object.fromEntries(crops), ...added.crops } };
}

export function withSpaceResting(
  wire: WireSeededSeason,
  spaceId: string,
  since: CalendarDay | null,
): WireSeededSeason {
  const held = wire.spaces.find((one) => one.id === spaceId);
  if (held === undefined) return wire;
  const rested = withResting(held, since);
  return rested === held
    ? wire
    : { ...wire, spaces: wire.spaces.map((one) => (one.id === spaceId ? rested : one)) };
}

export function withWireRestedWhileAway(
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
  spaceId: string,
  plantingId: string,
  next: (count: number) => PositiveInt,
): WireSeededSeason {
  const space = wire.spaces.find((held) => held.id === spaceId);
  if (space?.plantings.some((planting) => planting.id === plantingId) !== true) return wire;
  return {
    ...wire,
    spaces: wire.spaces.map((held) =>
      held.id === spaceId
        ? {
            ...held,
            plantings: held.plantings.map((planting) =>
              planting.id === plantingId
                ? { ...planting, quantity: next(planting.quantity) }
                : planting,
            ),
          }
        : held,
    ),
  };
}

export function withSupplyMarked(
  wire: WireSeededSeason,
  spaceId: string,
  plantingId: string,
  supply: SupplyKind,
  mark: ReadinessMark,
): WireSeededSeason {
  const spaces = wire.spaces.map((held) =>
    held.id === spaceId ? { ...held, plantings: held.plantings.map(marked) } : held,
  );
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };

  function marked(planting: Planting): Planting {
    return planting.id === plantingId ? withSupplyMark(planting, supply, mark) : planting;
  }
}

function withPlantingMoved(
  wire: WireSeededSeason,
  spaceId: string,
  plantingId: string,
  containerId: string,
): WireSeededSeason {
  const spaces = wire.spaces.map((held) =>
    held.id === spaceId ? { ...held, plantings: held.plantings.map(moved) } : held,
  );
  return spaces.every((space, at) => space === wire.spaces[at]) ? wire : { ...wire, spaces };

  function moved(planting: Planting): Planting {
    return planting.id === plantingId ? withContainer(planting, containerId) : planting;
  }
}

export function withPlantingMovedToSpace(
  wire: WireSeededSeason,
  fromSpaceId: string,
  plantingId: string,
  toSpaceId: string,
  containerId: string,
): WireSeededSeason {
  if (fromSpaceId === toSpaceId)
    return withPlantingMoved(wire, fromSpaceId, plantingId, containerId);
  const planting = wire.spaces
    .find((held) => held.id === fromSpaceId)
    ?.plantings.find((held) => held.id === plantingId);
  const destination = wire.spaces.find((held) => held.id === toSpaceId);
  if (planting === undefined) return wire;
  if (destination?.containers.some((container) => container.id === containerId) !== true) {
    return wire;
  }
  return {
    ...wire,
    spaces: wire.spaces.map((held) => {
      if (held.id === fromSpaceId) {
        return { ...held, plantings: held.plantings.filter((one) => one.id !== plantingId) };
      }
      if (held.id === toSpaceId) {
        return { ...held, plantings: [...held.plantings, withContainer(planting, containerId)] };
      }
      return held;
    }),
  };
}

export function storedSeasonFrom(raw: unknown): WireSeededSeason {
  if (typeof raw !== 'object' || raw === null) throw new Error('A stored season is not an object.');
  return liftedSeason(raw as Readonly<Record<string, unknown>>);
}

function liftedSeason(stored: Readonly<Record<string, unknown>>): WireSeededSeason {
  const wire = {
    ...withoutTheBand(stored),
    timeInvestment: liftedInvestment(stored),
    replan: liftedReplan(stored['replan']),
    forecast: liftedForecast(stored['forecast']),
  } as WireSeededSeason;
  const dropped: string[] = [];
  const lifted = {
    ...wire,
    spaces: wire.spaces.map(liftedSpace),
    days: wire.days.map((day) => liftedDay(day, dropped)),
  };
  reportDropped(dropped);
  seasonFromWire(lifted);
  return lifted;
}

function liftedInvestment(stored: Readonly<Record<string, unknown>>): TimeInvestment | null {
  const said = stored['timeInvestment'] as TimeInvestment | null | undefined;
  return said ?? investmentForStoredBand(stored['timeBudget']);
}

function investmentForStoredBand(band: unknown): TimeInvestment | null {
  const said = weeklyTimeBudgetSchema.safeParse(band);
  return said.success ? timeInvestmentForTimeBudgetChoice(said.data) : null;
}

function liftedForecast(stored: unknown): unknown {
  const forecast = stored as Readonly<Record<string, unknown>>;
  return { ...forecast, recent_rain: forecast['recent_rain'] ?? [] };
}

function withoutTheBand(stored: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const rest = { ...stored };
  delete rest['timeBudget'];
  return rest;
}

const STORED_CARDS_WITH_NO_TEMPLATE = 'stored cards were dropped';

/**
 * Keeps the stored candidates whose template this build ships. Any other is a stale row rather than
 * a card, so it is dropped, and the next save writes it out of storage for good.
 *
 * @param dropped - collects the template id of each candidate dropped, for one log line
 */
function stillInTheCatalogue(
  candidates: readonly WireCandidate[],
  dropped: string[],
): readonly WireCandidate[] {
  return candidates.filter((candidate) => {
    if (TEMPLATES_BY_ID.has(candidate.template_id)) return true;
    dropped.push(candidate.template_id);
    return false;
  });
}

function reportDropped(dropped: readonly string[]): void {
  if (dropped.length === 0) return;
  const templates = [...new Set(dropped)].join(', ');
  logFailure(STORED_CARDS_WITH_NO_TEMPLATE, `${String(dropped.length)} from ${templates}`);
}

function liftedDay(day: WireSeededDay, dropped: string[]): WireSeededDay {
  const withdrawn = (day as { withdrawn?: readonly WireCandidate[] }).withdrawn ?? [];
  return {
    ...day,
    held: day.held.map(liftedHeld),
    released: stillInTheCatalogue(day.released, dropped),
    withdrawn: stillInTheCatalogue(withdrawn, dropped),
  };
}

function liftedHeld(note: HeldNote): HeldNote {
  return note.reason.kind === 'rain_fell'
    ? liftedRainFell(note, note.reason)
    : liftedSowingOpens(note);
}

function liftedRainFell(note: HeldNote, reason: RainFellReason): HeldNote {
  const { measured_by: stored, ...rest } = reason as Omit<RainFellReason, 'measured_by'> & {
    readonly measured_by?: RainMeasuredBy;
  };
  return { ...note, reason: { ...rest, measured_by: stored ?? 'forecast' } };
}

function liftedSowingOpens(note: HeldNote): HeldNote {
  const reason = note.reason as HeldNote['reason'] & { readonly last_sowing_on?: CalendarDay };
  if (reason.kind !== 'sowing_opens' || reason.last_sowing_on === undefined) return note;
  const { last_sowing_on, ...rest } = reason;
  return {
    ...note,
    reason: { ...rest, indoors: null, outdoors: { opens_on: reason.opens_on, last_sowing_on } },
  };
}

function liftedSpace(space: GardenSpace): GardenSpace {
  return {
    ...space,
    containers: space.containers.map(redrawn),
    plantings: space.plantings.map(liftedPlanting),
  };
}

function liftedPlanting(planting: Planting): Planting {
  const lifted = { ...planting, jobs_done: storedJobs(planting) };
  const said = planting.look_said_not_yet as
    | (Omit<StageLookSaidNotYet, 'past_longest_stay'> & { readonly past_longest_stay?: number })
    | undefined;
  if (said === undefined) return lifted;
  return {
    ...lifted,
    look_said_not_yet: { ...said, past_longest_stay: said.past_longest_stay ?? 0 },
  };
}

function storedJobs(planting: Planting): Planting['jobs_done'] {
  return (planting as { jobs_done?: Planting['jobs_done'] }).jobs_done ?? [];
}

function liftedReplan(stored: unknown): WireReplan | null {
  if (typeof stored !== 'object' || stored === null) return null;
  const held = stored as Readonly<Record<string, unknown>>;
  return {
    saidOn: liftedSaidOn(held),
    movedJobs: held['movedJobs'] as number,
    added: (held['added'] ?? ONE_SPACE) as WireReplanAdded,
  };
}

function liftedSaidOn(held: Readonly<Record<string, unknown>>): CalendarDay | null {
  return (held['saidOn'] ?? held['on'] ?? null) as CalendarDay | null;
}

const ONE_SPACE: WireReplanAdded = { noun: 'space', count: 1 };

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

export function dayOf(season: Season, date: CalendarDay): SeededDay | null {
  return season.days.find((day) => day.date === date) ?? null;
}

export function weatherOf(season: Season, date: CalendarDay): ForecastDay | null {
  return season.forecast.days.find((day) => day.date === date) ?? null;
}

export type JobPlace = Pick<TaskCandidate, 'garden_space_id'>;

export function placeOf(season: Season, job: JobPlace): string | null {
  return spaceIn(season, job.garden_space_id)?.name ?? null;
}

export function lastForecastDateBy(season: Season, date: CalendarDay): CalendarDay | null {
  return season.forecast.days.findLast((day) => day.date <= date)?.date ?? null;
}

export interface SeasonPosition {
  readonly daysLeft: number;
}

export function seasonPosition(season: Season, date: CalendarDay): SeasonPosition {
  const climate = season.climate;
  const whole = climate.growing_season_days;
  const today = calendarDayOfYear(date);
  if (today === null) return { daysLeft: whole };
  const toFrost = climate.first_autumn_frost.p50_day_of_year - today;
  return { daysLeft: Math.min(Math.max(toFrost, 0), whole) };
}
