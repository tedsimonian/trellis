import {
  addDays,
  assertNever,
  BASE_URGENCY_BY_FAMILY,
  calendarOf,
  type CalendarDay,
  type Container,
  differenceInDays,
  endOfLastDay,
  type Exposure,
  facesTheOutdoorNight,
  HEADLINE_MAX_CHARS,
  type ForecastDay,
  type ForecastSpan,
  rainBefore,
  RECENT_RAIN_DAYS,
  REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY,
  WATER_NEED_EVAPOTRANSPIRATION_SCALE_RANGE,
  formatIsoDate,
  formatMeasurement,
  COLD_TENDER_PLANT_OUT_MIN_NIGHT_C,
  OUTDOOR_TENDER_PLANT_OUT_FROST_FLOOR_C,
  OUTDOOR_TENDER_PLANT_OUT_NIGHTS,
  FROST_BAND_LOOKAHEAD_DAYS,
  FROST_TOLERANCE_VALUES,
  type FrostAnsweredDay,
  type FrostBand,
  type FreezeKilledTolerance,
  type FrostTolerance,
  frostWasAnswered,
  type GardenSpace,
  type GreenhouseProfile,
  GROWING_MEDIUM_NAMES,
  HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C,
  FORECAST_HORIZON_DAYS,
  HEAT_RUN_LOOKAHEAD_DAYS,
  type HeldReason,
  isResting,
  keepsAnOutdoorSeason,
  lastDayHasPassed,
  lastUsableDate,
  type MeasurementUnit,
  parseIsoDate,
  type PinchStyle,
  type Planting,
  type SlotValue,
  SOIL_TEMPERATURE_DEPTH_CM,
  SOWING_LOOKAHEAD_DAYS,
  ACQUISITION_LEAD_DAYS,
  type SowingOpensReason,
  type SowingRange,
  type StageAction,
  containerBaseName,
  containerInASentence,
  hasAPlainName,
  type StageKey,
  type SupportRequired,
  standsInTheOutdoorForecast,
  type Task,
  type TaskCandidate,
  type TaskFamily,
  type TooLateToCropReason,
  type Urgency,
  WINDOW_BOUNDS_BY_FAMILY,
  takesRoom,
  MILLISECONDS_PER_HOUR,
  HOURS_PER_DAY,
  DAYS_PER_WEEK,
} from '@trellis/domain';
import {
  fieldConfidence,
  type CropHeat,
  type CropRecord,
  type CropStage,
  type CuratedRange,
  type GreenhouseTarget,
} from '@trellis/crop-schema/pure';

import {
  acquisitionDates,
  collectSupplyNeeds,
  type AcquisitionDates,
  type SupplyNeed,
} from './acquire.js';
import { capacityFor, plantsPerContainerFor } from './capacity.js';
import { windowFor, windowWithinBand, type BandedWindow } from './window-band.js';
import { plantsStillInTime, sowingShutNote, withFallbackPlants } from './fallback-plants.js';
import { confirmationsDue, type ConfirmationRequest } from './confirm.js';
import { frostNightPhrase } from './frost-night.js';
import {
  consistencyFaultPhraseAtStage,
  consistencyFaultsAtStage,
  firstRipenessCue,
  namePhrase,
  ripenessDetail,
} from './crop-copy.js';
import {
  passDay,
  resolvePlantings,
  type GenerationContext,
  type ResolvedPlanting,
} from './context.js';
import { observationsDue, type ObservationRequest } from './observe.js';
import { hardeningCheckInTemplateId } from './hardening-check-in.js';
import { hardensOffIn, plantOutFields } from './planting-out.js';
import {
  harvestTakesTheWholePlant,
  stageBeforePlantingOut,
  standingOn,
  wasRaisedUnderCover,
} from './stage.js';
import {
  firstOutdoorSowingWindow,
  hardeningOffOpens,
  type IndoorSowWindow,
  lastOutdoorSowingWindow,
  lastSowingThatMatures,
  plantOutDate,
  readyToMoveIndoorsOn,
  type SowWindow,
  seasonQueryIn,
  sowingQueryIn,
} from './dates.js';
import { askIfFinished, carriesOverBetweenSeasons, type FinishedTriggers } from './finished.js';
import { lastPlantingOutThatCrops, tooLateToCrop, tooLateWords } from './late-planting.js';
import { TOO_LATE_TEMPLATE_ID } from './too-late-notice.js';
import {
  directSowWindowFor,
  indoorSowWindowFor,
  sowingRouteFor,
  sowingOverForTheYear,
  standsInAFinalPosition,
} from './closed-sowing.js';
import {
  dateOfFirstAutumnFrost,
  isAnAutumnNight,
  isFrostyNight,
  PROTECTIVE_FROST_BANDS,
} from './frost-anchor.js';
import { sowingOutlookFor, type SowingSpan } from './sowing-outlook.js';
import { acquireRuleId, standsInForSlot } from './supply.js';
import { containerKey, cropInContainerKey, plantingsWateredWith } from './subject.js';
import { shadeStandingUntil } from './shade.js';
import {
  lastWateredAcross,
  mixDepthCm,
  PLANTING_IDS_SLOT,
  planterCadenceDays,
  plantingIdsWateredBy,
} from './watering.js';
import { silencingField } from './confidence.js';
import {
  hardeningChain,
  hardeningRunNeedsCheckingIn,
  hardeningSchedule,
  plantOutHasSlid,
  projectedPlantingOut,
  type HardeningChain,
  type HardeningStep,
} from './hardening.js';
import {
  brightness,
  callsForVenting,
  firstToSuffer,
  greenhouseProfileOf,
  hasReadableThermometer,
  heaterCoversNight,
  isUnheated,
  lastDayOfTheVentingSpell,
  ventingIsManual,
  type VentCeiling,
} from './greenhouse.js';
import { firstHeatRun, type HeatRun } from './heat-run.js';
import { sowDirectFields, sowIndoorFields } from './sowing-confidence.js';
import {
  DEFAULT_HARVEST_TEMPLATE,
  familyOf,
  HARVEST_ROUND_TEMPLATE,
  HARVEST_TEMPLATE_BY_CATEGORY,
  HEAT_TEMPLATE_BY_RESPONSE,
  heatReliefSteps,
  lastDayTemplateOf,
} from './templates.js';

const GENERAL_VEGETABLE_WATER_MM_PER_WEEK = 25.4;

const FROST_URGENCY_BY_BAND: Readonly<Record<'elevated' | 'high', Urgency>> = {
  high: 5,
  elevated: 4,
};

export function frostUrgencyForBand(band: FrostBand): Urgency | null {
  return band === 'high' || band === 'elevated' ? FROST_URGENCY_BY_BAND[band] : null;
}

const HEAT_INTERRUPT_LEAD_DAYS = 1;

const HEAT_URGENCY_IMMINENT: Urgency = 5;

const HEAT_URGENCY_APPROACHING: Urgency = 4;

const OBSERVATION_URGENCY: Urgency = 3;

const NOTHING_SAID_ABOUT_THAT_NIGHT = "the forecast didn't say if that night would be frosty";

const NOTHING_SAID_ABOUT_TONIGHT = "the forecast didn't say if tonight would be frosty";

export interface HeldCandidate {
  readonly family: TaskFamily;
  readonly crop_slug: string;
  readonly planting_id: string;
  readonly reason: string;
  readonly said: string | null;
  readonly note: HeldReason | null;
  readonly about_day: string | null;
}

interface HoldDecision {
  readonly reason: string;
  readonly note: HeldReason | null;
  readonly said: string | null;
}

export interface GenerationResult {
  readonly candidates: readonly TaskCandidate[];
  readonly held: readonly HeldCandidate[];
}

interface Builder {
  readonly context: GenerationContext;
  readonly candidates: TaskCandidate[];
  readonly held: HeldCandidate[];
  readonly watering: DueWatering[];
  waterSlot: number | null;
}

interface DueWatering {
  readonly item: ResolvedPlanting;
  readonly family: WateringFamily;
  readonly facts: WaterFacts;
  readonly inAPlanter: boolean;
  readonly resting?: true;
}

type WateringFamily = 'water.outdoor' | 'water.indoor' | 'water.greenhouse';

function stated(context: GenerationContext, value: number, unit: MeasurementUnit): string {
  return formatMeasurement({ value, unit }, context.units);
}

function todaysForecast(context: GenerationContext): ForecastDay | undefined {
  return context.forecast.days.on(context.today);
}

function weatherRowKey(context: GenerationContext, date: string): string {
  return `cell:${context.forecast.cell_key}:${date}`;
}

function candidateId(
  context: GenerationContext,
  plantingId: string,
  family: TaskFamily,
  variant = '',
): string {
  return `${context.space.id}:${plantingId}:${family}${variant}:${formatIsoDate(context.at)}`;
}

function stageFor(crop: CropRecord, stageKey: string): CropStage | undefined {
  return crop.stages.find((stage) => stage.stage_key === stageKey);
}

function greenhouseTargetFor(crop: CropRecord, stageKey: string): GreenhouseTarget | undefined {
  return crop.greenhouse.targets.find((target) => target.stage_key === stageKey);
}

function stageWanting(crop: CropRecord, planting: Planting, action: StageAction): CropStage | null {
  if (planting.status !== 'active') return null;
  const stage = stageFor(crop, planting.current_stage_key);
  return stage?.actions.includes(action) === true ? stage : null;
}

function containerLabel(context: GenerationContext, containerId: string): string {
  const container = context.space.containers.find((held) => held.id === containerId);
  return container === undefined ? containerId : containerInASentence(container);
}

function push(
  builder: Builder,
  candidate: Omit<TaskCandidate, 'id' | 'garden_space_id' | 'urgency' | 'subject_task_id'> & {
    urgency?: Urgency;
    subject_task_id?: string;
  },
  variant = '',
): void {
  const { context } = builder;
  builder.candidates.push({
    ...candidate,
    id: candidateId(context, candidate.planting_id ?? 'space', candidate.family, variant),
    garden_space_id: context.space.id,
    urgency: candidate.urgency ?? BASE_URGENCY_BY_FAMILY[candidate.family],
    subject_task_id: candidate.subject_task_id ?? null,
  });
}

interface HoldFacts {
  readonly note?: HeldReason | null;
  readonly aboutDay?: string | null;
  readonly said?: string | null;
}

interface HoldWords {
  readonly reason: string;
  readonly said: string | null;
}

function forTheLogAlone(reason: string): HoldWords {
  return { reason, said: null };
}

function hold(
  builder: Builder,
  family: TaskFamily,
  item: ResolvedPlanting,
  reason: string,
  facts: HoldFacts = {},
): void {
  builder.held.push({
    family,
    crop_slug: item.crop.slug,
    planting_id: item.planting.id,
    reason,
    said: facts.said ?? null,
    note: facts.note ?? null,
    about_day: facts.aboutDay ?? null,
  });
}

function sowingWindowName(context: GenerationContext): string {
  return context.space.exposure === 'greenhouse'
    ? 'greenhouse sowing window'
    : 'outdoor sowing window';
}

function sowDirectHold(
  context: GenerationContext,
  window: SowWindow,
  soil: number | null,
  minimum: number | undefined,
  ranges: SowingRanges | null,
): HoldDecision | null {
  if (differenceInDays(passDay(context), window.opens) > SOWING_LOOKAHEAD_DAYS) {
    return sowingOpensHold(context, window, ranges);
  }
  return coldSoilHold(context, soil, minimum);
}

function sowingOpensHold(
  context: GenerationContext,
  window: SowWindow,
  ranges: SowingRanges | null,
): HoldDecision {
  const anchor = window.lateAnchored
    ? ', which is the date nine years in ten have finished frosting rather than the average'
    : '';
  return {
    reason: `the ${sowingWindowName(context)} opens on ${formatIsoDate(window.opens)}${anchor}`,
    note: sowingOpensNote(window.opens, ranges),
    said: null,
  };
}

function coldSoilHold(
  context: GenerationContext,
  soil: number | null,
  minimum: number | undefined,
): HoldDecision | null {
  if (soil === null || minimum === undefined || soil >= minimum) return null;
  return {
    reason: `soil temperature ${stated(context, soil, 'C')} is below the ${stated(context, minimum, 'C')} minimum for this crop`,
    note: null,
    said: null,
  };
}

const EMERGES_AS: StageKey = 'seedling';

function seedlingHeat(context: GenerationContext, crop: CropRecord): CropHeat | null {
  const { heat } = crop;
  if (heat === null || !standsInTheOutdoorForecast(context.space.exposure)) return null;
  return heat.stages_at_risk.includes(EMERGES_AS) ? heat : null;
}

function seedlingHeatHold(context: GenerationContext, crop: CropRecord): HoldDecision | null {
  const heat = seedlingHeat(context, crop);
  if (heat === null) return null;
  const run = firstHeatRun(context.forecast.days, heat);
  if (run === null || daysAhead(context, run.startsOn) > HEAT_RUN_LOOKAHEAD_DAYS) return null;
  const onset = stated(context, heat.day_max_temp_c.min, 'C');
  return {
    reason: `a run of ${String(run.days)} days at or above ${onset} starts on ${run.startsOn}, and this crop's seedlings suffer in that heat`,
    note: null,
    said: `a hot spell at or above ${onset} is forecast, and seedlings sown now would suffer in it`,
  };
}

function hottestSowingDay(context: GenerationContext, limit: number): ForecastDay | null {
  let day = todaysForecast(context);
  for (let ahead = 0; day !== undefined && ahead <= HEAT_RUN_LOOKAHEAD_DAYS; ahead += 1) {
    if (day.temperature_max_c >= limit) return day;
    day = context.forecast.days.dayAfter(day.date);
  }
  return null;
}

function tooHotToSowHold(context: GenerationContext, crop: CropRecord): HoldDecision | null {
  const limit = crop.sowing.soil_temp_germination_max_c;
  if (limit === undefined || !standsInTheOutdoorForecast(context.space.exposure)) return null;
  const day = hottestSowingDay(context, limit);
  if (day === null) return null;
  return {
    reason: `the forecast high of ${stated(context, day.temperature_max_c, 'C')} on ${day.date} is at or above the ${stated(context, limit, 'C')} the hottest soil this crop's seed germinates in`,
    note: null,
    said: `it's too hot to sow this now, with highs of ${stated(context, day.temperature_max_c, 'C')} forecast`,
  };
}

function sowingHeatHold(context: GenerationContext, crop: CropRecord): HoldDecision | null {
  return seedlingHeatHold(context, crop) ?? tooHotToSowHold(context, crop);
}

type SowingRanges = Pick<SowingOpensReason, 'indoors' | 'outdoors'>;

function sowingOpensNote(opens: Date, ranges: SowingRanges | null): HeldReason | null {
  if (ranges === null) return null;
  return { kind: 'sowing_opens', opens_on: formatIsoDate(opens), ...ranges };
}

function rangeOf(span: SowingSpan): SowingRange {
  return { opens_on: formatIsoDate(span.opens), last_sowing_on: formatIsoDate(span.closes) };
}

function sowingRangesFor(
  context: GenerationContext,
  crop: CropRecord,
  way: keyof SowingRanges,
): SowingRanges | null {
  const outlook = sowingOutlookFor(
    crop,
    context.climate,
    passDay(context),
    context.space,
    context.space.containers,
  );
  if (outlook.kind !== 'available') return null;
  const span = outlook[way];
  if (span === null) return null;
  const range = rangeOf(span);
  return way === 'indoors'
    ? { indoors: range, outdoors: null }
    : { indoors: null, outdoors: range };
}

function containerOf(context: GenerationContext, planting: Planting): Container | undefined {
  return context.space.containers.find((row) => row.id === planting.container_id);
}

function growsInAPlanter(context: GenerationContext, planting: Planting): boolean {
  return containerOf(context, planting)?.kind === 'container';
}

function spacingSlots(
  context: GenerationContext,
  item: ResolvedPlanting,
  spacing: CuratedRange | undefined,
): Record<string, SlotValue> {
  const { crop, planting } = item;
  const container = containerOf(context, planting);
  if (container?.kind === 'container') {
    const sharing = context.space.plantings.filter(
      (one) => one.container_id === container.id && takesRoom(one),
    ).length;
    const room = plantsPerContainerFor({ container, crop, sharing });
    const each = Math.min(Math.ceil(planting.quantity / container.quantity), room);
    const filled = Math.min(Math.ceil(planting.quantity / each), container.quantity);
    return {
      plants_per_container: each,
      planters_sown: filled,
      ...(container.quantity > 1 ? { container_label: partOfPlanters(container, filled) } : {}),
    };
  }
  return spacing === undefined ? {} : { spacing: spacing.max };
}

function partOfPlanters(container: Container, filled: number): string {
  const base = containerBaseName(container);
  if (hasAPlainName(container)) {
    return filled === 1 ? `one of your ${base}s` : `each of ${String(filled)} ${base}s`;
  }
  const part = filled === 1 ? `one ${base}` : `each of ${String(filled)} ${base}s`;
  return `${part} in ${containerInASentence(container)}`;
}

function hardensOffHere(context: GenerationContext): boolean {
  return hardensOffIn(context.space.exposure);
}

const FREEZING_C = 0;

function wantsDirectSowing(context: GenerationContext, item: ResolvedPlanting): boolean {
  return sowingRouteFor(context, item) === 'where_it_grows';
}

function ruleSowDirect(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop } = item;
  if (!wantsDirectSowing(context, item)) return;

  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) return;

  const window = directSowWindowFor(context, item, weeks);
  if (window === null) {
    hold(builder, 'sow.direct', item, sowingIsOverReason(context, crop, weeks), {
      note: sowingShutNote(context, item, cropsThisYearIn(context)),
    });
    return;
  }
  sowDirectIn(builder, item, window);
}

function forecastWhereItGrows(context: GenerationContext): ForecastDay | undefined {
  return standsInTheOutdoorForecast(context.space.exposure) ? todaysForecast(context) : undefined;
}

function sowDirectIn(builder: Builder, item: ResolvedPlanting, window: SowWindow): void {
  const { context } = builder;
  const { crop } = item;
  const today = forecastWhereItGrows(context);
  const facts: SowDirectFacts = {
    window,
    today,
    minimum: crop.sowing.soil_temp_germination_min_c,
  };

  const held = sowDirectHeld(context, crop, facts);
  if (held !== null) {
    hold(builder, 'sow.direct', item, held.reason, { note: held.note, said: held.said });
    return;
  }
  pushSowDirect(builder, item, facts);
}

function sowDirectHeld(
  context: GenerationContext,
  crop: CropRecord,
  facts: SowDirectFacts,
): HoldDecision | null {
  return (
    sowDirectHold(
      context,
      facts.window,
      facts.today?.soil_temperature_c ?? null,
      facts.minimum,
      sowingRangesFor(context, crop, 'outdoors'),
    ) ?? sowingHeatHold(context, crop)
  );
}

function sowingIsOverReason(
  context: GenerationContext,
  crop: CropRecord,
  weeks: CuratedRange,
): string {
  const year = passDay(context).getUTCFullYear();
  const last = lastOutdoorSowingWindow(sowingQueryIn(context, crop, weeks), year);
  const closed = formatIsoDate(last.closes);
  if (last.dating === 'curated_band') {
    return `the last ${sowingWindowName(context)} this crop's record states shut on ${closed}`;
  }
  const frost = dateOfFirstAutumnFrost(
    context.climate,
    calendarOf(context.space),
    year,
    crop.suitability.frost_tolerance,
  );
  if (last.dating === 'overwinters') {
    return `the last sowing of this crop that could still come up before the frost on ${formatIsoDate(frost)} had to go in by ${closed}`;
  }
  return `the last sowing of this crop that could still be picked before the frost on ${formatIsoDate(frost)} had to go in by ${closed}`;
}

interface SowDirectFacts {
  readonly window: SowWindow;
  readonly today: ForecastDay | undefined;
  readonly minimum: number | undefined;
}

interface SowDirectCopy {
  readonly templateId: string;
  readonly slots: Record<string, SlotValue>;
}

function pushSowDirect(builder: Builder, item: ResolvedPlanting, facts: SowDirectFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const { window, today, minimum } = facts;

  const day = passDay(context);
  const start = day.getTime() > window.opens.getTime() ? day : window.opens;
  const requestedDays = Math.max(1, differenceInDays(start, window.closes));
  const bounds = endingWithItsSupply(
    context,
    planting.id,
    windowWithinBand('sow.direct', start, requestedDays, window.closes),
  );
  const copy = sowDirectCopy(context, crop, planting);

  push(builder, {
    planting_id: planting.id,
    family: 'sow.direct',
    rule_id: 'sow.direct.open_window',
    template_id: copy.templateId,
    slot_values: copy.slots,
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: sowDirectFields(crop, window),
      crop_version: crop.version,
      weather_rows: today === undefined ? [] : [weatherRowKey(context, today.date)],
      observations: [],
      precondition: sowDirectPrecondition(context, window, minimum),
    },
  });
}

type SowingPlace =
  'outdoor_bed' | 'outdoor_planter' | 'greenhouse_bed' | 'greenhouse_planter' | 'indoors';

const SOW_DIRECT_TEMPLATES: Readonly<
  Record<
    Exclude<SowingPlace, 'indoors'>,
    { readonly minimumStated: string | null; readonly noMinimum: string }
  >
> = {
  outdoor_bed: {
    minimumStated: 'sow.direct.open_window',
    noMinimum: 'sow.direct.open_window_unread',
  },
  outdoor_planter: {
    minimumStated: 'sow.direct.in_a_planter',
    noMinimum: 'sow.direct.in_a_planter_unread',
  },
  greenhouse_bed: {
    minimumStated: null,
    noMinimum: 'sow.direct.in_the_greenhouse_unread',
  },
  greenhouse_planter: {
    minimumStated: null,
    noMinimum: 'sow.direct.in_a_greenhouse_planter_unread',
  },
};

const SOWING_PLACES_BY_EXPOSURE: Readonly<
  Record<Exposure, { readonly bed: SowingPlace; readonly planter: SowingPlace }>
> = {
  indoor: { bed: 'indoors', planter: 'indoors' },
  greenhouse: { bed: 'greenhouse_bed', planter: 'greenhouse_planter' },
  outdoor: { bed: 'outdoor_bed', planter: 'outdoor_planter' },
};

function sowingPlaceOf(context: GenerationContext, planting: Planting): SowingPlace {
  const places = SOWING_PLACES_BY_EXPOSURE[context.space.exposure];
  return growsInAPlanter(context, planting) ? places.planter : places.bed;
}

function sowDirectSlots(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): Record<string, SlotValue> {
  return {
    plant_name: crop.common_name.toLowerCase(),
    container_label: containerLabel(context, planting.container_id),
    sow_depth: crop.sowing.sow_depth_mm.max,
    ...spacingSlots(context, { crop, planting }, crop.sowing.spacing_in_row_cm),
  };
}

function sowDirectCopy(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): SowDirectCopy {
  const published = sowDirectSlots(context, crop, planting);
  const place = sowingPlaceOf(context, planting);
  if (place === 'indoors') return { templateId: 'sow.direct.indoors', slots: published };
  const templates = SOW_DIRECT_TEMPLATES[place];
  // Open-Meteo serves soil_temperature_0_to_7cm_mean as null whenever it likes, so no card uses it.
  const minimum = crop.sowing.soil_temp_germination_min_c;
  return minimum === undefined || templates.minimumStated === null
    ? { templateId: templates.noMinimum, slots: published }
    : { templateId: templates.minimumStated, slots: { ...published, soil_temp_min: minimum } };
}

function sowDirectPrecondition(
  context: GenerationContext,
  window: SowWindow,
  minimum: number | undefined,
): string {
  if (!keepsAnOutdoorSeason(context.space)) {
    return 'with no outdoor season here this crop can be sown on any day of the year, whatever the weather outside';
  }
  if (minimum === undefined || !standsInTheOutdoorForecast(context.space.exposure)) {
    return `the sowing window is open from ${formatIsoDate(window.opens)} to ${formatIsoDate(window.closes)}`;
  }
  const depth = stated(context, SOIL_TEMPERATURE_DEPTH_CM, 'cm');
  return `soil at ${depth} is at or above ${stated(context, minimum, 'C')}`;
}

interface SuccessionChain {
  readonly speaker: string | null;
  readonly lastSownOn: Date | null;
  readonly awaitingSowing: boolean;
}

function actualSowingDate(planting: Planting): Date | null {
  if (planting.status === 'planned' || planting.started_on === undefined) return null;
  return parseIsoDate(planting.started_on);
}

function latestSown(batches: readonly Planting[]): { planting: Planting; sownOn: Date } | null {
  let latest: { planting: Planting; sownOn: Date } | null = null;
  for (const planting of batches) {
    const sownOn = actualSowingDate(planting);
    if (sownOn === null) continue;
    if (latest === null || sownOn.getTime() > latest.sownOn.getTime())
      latest = { planting, sownOn };
  }
  return latest;
}

function successionChain(context: GenerationContext, cropSlug: string): SuccessionChain {
  const batches = context.space.plantings.filter((planting) => planting.crop_slug === cropSlug);
  const latest = latestSown(batches);
  return {
    speaker: (latest?.planting ?? batches[0])?.id ?? null,
    lastSownOn: latest?.sownOn ?? null,
    awaitingSowing: batches.some((planting) => planting.status === 'planned'),
  };
}

interface SuccessionFacts {
  readonly sownOn: Date;
  readonly due: Date;
  readonly frost: Date;
  readonly maturesInTime: Date;
  readonly opens: Date;
  readonly lastSeasonClosed: Date;
  readonly closes: Date;
  readonly intervalDays: number;
}

function earlierOf(maturesInTime: Date, windowCloses: Date): Date {
  return maturesInTime.getTime() < windowCloses.getTime() ? maturesInTime : new Date(windowCloses);
}

function successionFacts(
  context: GenerationContext,
  crop: CropRecord,
  sownOn: Date,
): SuccessionFacts | null {
  const weeks = crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  const interval = crop.sowing.succession_interval_days;
  const year = passDay(context).getUTCFullYear();
  const maturesInTime = lastSowingThatMatures(seasonQueryIn(context, crop), year);
  if (weeks === undefined || interval === undefined || maturesInTime === null) return null;

  const windowCloses = lastOutdoorSowingWindow(sowingQueryIn(context, crop, weeks), year).closes;
  const frost = dateOfFirstAutumnFrost(
    context.climate,
    calendarOf(context.space),
    year,
    crop.suitability.frost_tolerance,
  );
  return {
    sownOn,
    due: addDays(sownOn, interval.max),
    frost,
    maturesInTime,
    opens: firstOutdoorSowingWindow(sowingQueryIn(context, crop, weeks), year).opens,
    lastSeasonClosed: lastOutdoorSowingWindow(sowingQueryIn(context, crop, weeks), year - 1).closes,
    closes: earlierOf(maturesInTime, windowCloses),
    intervalDays: interval.max,
  };
}

function chainEnd(facts: SuccessionFacts): string {
  return facts.closes.getTime() === facts.maturesInTime.getTime()
    ? `${formatIsoDate(facts.closes)}, the last day a sowing could still be picked before the frost on ${formatIsoDate(facts.frost)}`
    : `${formatIsoDate(facts.closes)}, when the outdoor sowing window for this crop closes`;
}

function successionWindowHold(context: GenerationContext, facts: SuccessionFacts): string | null {
  if (lastDayHasPassed(facts.closes, passDay(context))) {
    return `sowing this crop again stopped for the season on ${chainEnd(facts)}`;
  }
  if (passDay(context).getTime() < facts.opens.getTime()) {
    return `this year's outdoor sowing window for this crop opens on ${formatIsoDate(facts.opens)}`;
  }
  if (facts.sownOn.getTime() <= facts.lastSeasonClosed.getTime()) {
    return `the last sowing went in before last year's outdoor sowing window closed on ${formatIsoDate(facts.lastSeasonClosed)}`;
  }
  return null;
}

function successionHold(context: GenerationContext, facts: SuccessionFacts): string | null {
  const windowHold = successionWindowHold(context, facts);
  if (windowHold !== null) return windowHold;
  if (facts.due.getTime() > facts.closes.getTime()) {
    return `the next sowing would fall on ${formatIsoDate(facts.due)}, after ${chainEnd(facts)}`;
  }
  if (passDay(context).getTime() < facts.due.getTime()) {
    return `the next sowing falls due on ${formatIsoDate(facts.due)}, ${String(facts.intervalDays)} days after the last one went in`;
  }
  return null;
}

function ruleSowSuccession(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (context.space.exposure !== 'outdoor') return;
  if (crop.sowing.succession_habit !== 'interval') return;

  const chain = successionChain(context, crop.slug);
  if (chain.speaker !== planting.id) return;

  if (chain.awaitingSowing) {
    hold(
      builder,
      'sow.succession',
      item,
      'a sowing of this crop is already on the list, and the next one is counted from the day it goes in',
    );
    return;
  }
  if (chain.lastSownOn === null) {
    hold(
      builder,
      'sow.succession',
      item,
      'no sowing of this crop has been confirmed yet, so there is no date to count the next one from',
    );
    return;
  }
  offerSuccession(builder, item, chain.lastSownOn);
}

function successionRoomHold(context: GenerationContext, item: ResolvedPlanting): string | null {
  const { crop, planting } = item;
  const container = containerOf(context, planting);
  if (container === undefined) return null;
  const sharing = context.space.plantings.filter(
    (one) => one.container_id === container.id && takesRoom(one),
  );
  const room = capacityFor({ container, crop, sharing: sharing.length + 1 }).count;
  const batches = sharing.filter((one) => one.crop_slug === planting.crop_slug);
  const biggest = Math.max(planting.quantity, ...batches.map((one) => one.quantity));
  if (biggest <= room) return null;
  return `another batch would leave room for ${String(room)} plants each in ${containerLabel(context, container.id)}, and a batch has ${String(biggest)}`;
}

function offerSuccession(builder: Builder, item: ResolvedPlanting, sownOn: Date): void {
  const { context } = builder;
  const facts = successionFacts(context, item.crop, sownOn);
  if (facts === null) return;

  const reason = successionHold(context, facts);
  if (reason !== null) {
    hold(builder, 'sow.succession', item, reason);
    return;
  }
  const tooHot = sowingHeatHold(context, item.crop);
  if (tooHot !== null) {
    hold(builder, 'sow.succession', item, tooHot.reason, { said: tooHot.said });
    return;
  }
  const crowded = successionRoomHold(context, item);
  if (crowded !== null) {
    hold(builder, 'sow.succession', item, crowded);
    return;
  }
  pushSowSuccession(builder, item, facts);
}

function pushSowSuccession(builder: Builder, item: ResolvedPlanting, facts: SuccessionFacts): void {
  const { context } = builder;
  const { crop, planting } = item;

  const bounds = windowWithinBand(
    'sow.succession',
    passDay(context),
    facts.intervalDays,
    facts.closes,
  );

  push(builder, {
    planting_id: planting.id,
    family: 'sow.succession',
    rule_id: 'sow.succession.next_batch',
    template_id: 'sow.succession.next_batch',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      sow_depth: crop.sowing.sow_depth_mm.max,
      days_since_last_sowing: differenceInDays(facts.sownOn, passDay(context)),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: [
        'sowing.succession_habit',
        'sowing.succession_interval_days',
        'sowing.sow_outdoor_weeks_relative_to_last_frost',
        'sowing.days_to_maturity',
        'sowing.sow_depth_mm',
      ],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `the last sowing of this crop went in on ${formatIsoDate(facts.sownOn)} and a sowing today still reaches picking before ${formatIsoDate(facts.frost)}`,
    },
  });
}

function sowIndoorHold(
  context: GenerationContext,
  item: ResolvedPlanting,
  window: IndoorSowWindow,
): HoldDecision | null {
  if (lastDayHasPassed(window.closes, passDay(context))) {
    const before =
      window.plantOut === null
        ? ''
        : `, which is ${String(window.leadWeeks)} weeks before planting out on ${formatIsoDate(window.plantOut)}`;
    return {
      reason: `the indoor sowing window closed on ${formatIsoDate(window.closes)}${before}`,
      note: sowingShutNote(context, item, cropsThisYearIn(context)),
      said: null,
    };
  }
  if (differenceInDays(passDay(context), window.opens) > SOWING_LOOKAHEAD_DAYS) {
    return {
      reason: `the indoor sowing window opens on ${formatIsoDate(window.opens)}`,
      note: sowingOpensNote(window.opens, sowingRangesFor(context, item.crop, 'indoors')),
      said: null,
    };
  }
  return null;
}

function ruleSowIndoor(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  if (sowingRouteFor(context, item) !== 'under_cover') return;

  const window = indoorSowWindowFor(context, item);
  if (window === null) return;

  const held = sowIndoorHold(context, item, window);
  if (held !== null) {
    hold(builder, 'sow.indoor', item, held.reason, { note: held.note });
    return;
  }
  pushSowIndoor(builder, item, window);
}

function pushSowIndoor(builder: Builder, item: ResolvedPlanting, window: IndoorSowWindow): void {
  const { context } = builder;
  const { crop, planting } = item;
  const { opens, closes } = window;
  const day = passDay(context);
  const start = day.getTime() > opens.getTime() ? day : opens;
  const bounds = endingWithItsSupply(
    context,
    planting.id,
    windowWithinBand('sow.indoor', start, Math.max(1, differenceInDays(start, closes)), closes),
  );
  const copy = sowIndoorCopy(context, window, start);

  push(builder, {
    planting_id: planting.id,
    family: 'sow.indoor',
    rule_id: 'sow.indoor.open_window',
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      sow_depth: crop.sowing.sow_depth_mm.max,
      ...copy.slots,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    window_clamped_to_band: bounds.clamped,
    justification: {
      crop_fields: sowIndoorFields(window),
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: copy.precondition,
    },
  });
}

interface SowIndoorCopy {
  readonly templateId: string;
  readonly slots: Record<string, SlotValue>;
  readonly precondition: string;
}

function sowIndoorCopy(
  context: GenerationContext,
  window: IndoorSowWindow,
  start: Date,
): SowIndoorCopy {
  const { plantOut, leadWeeks } = window;
  if (plantOut === null) {
    return {
      templateId: 'sow.indoor.indoors',
      slots: { weeks_to_planting_out: Math.round(leadWeeks) },
      precondition: `the plants keep no outdoor season, so they move to their own container ${String(leadWeeks)} weeks after sowing rather than on a frost date`,
    };
  }
  return {
    templateId:
      context.space.exposure === 'greenhouse'
        ? 'sow.indoor.open_window_greenhouse'
        : 'sow.indoor.open_window',
    slots: {
      weeks_to_planting_out: Math.round(differenceInDays(start, plantOut) / DAYS_PER_WEEK),
    },
    precondition: `the plants go out on about ${formatIsoDate(plantOut)}`,
  };
}

export function plantingsHardeningOff(space: GardenSpace, crop: CropRecord): readonly Planting[] {
  return space.plantings.filter(
    (planting) =>
      planting.crop_slug === crop.slug && stageWanting(crop, planting, 'harden_off') !== null,
  );
}

interface HardeningCheckInFacts {
  readonly slid: boolean;
}

interface HardeningFacts {
  readonly schedule: readonly HardeningStep[];
  readonly chain: HardeningChain;
  readonly checkIn: HardeningCheckInFacts | null;
  readonly step: HardeningStep | undefined;
  readonly opens: Date;
  readonly plantOut: Date;
}

function checkInFor(
  context: GenerationContext,
  chain: HardeningChain,
  plantOut: Date,
): HardeningCheckInFacts | null {
  if (!hardeningRunNeedsCheckingIn(chain)) return null;
  return { slid: plantOutHasSlid(plantOut, passDay(context)) };
}

function hardeningScheduleOrHold(
  builder: Builder,
  item: ResolvedPlanting,
  days: number,
): readonly HardeningStep[] | null {
  const schedule = hardeningSchedule(days);
  if (schedule === null) {
    hold(
      builder,
      'harden_off',
      item,
      `this crop states ${String(days)} days of hardening off, which is too few for the plants to reach a full day outside at any rate a source publishes`,
    );
  }
  return schedule;
}

function hardeningFactsOf(builder: Builder, item: ResolvedPlanting): HardeningFacts | null {
  const { context } = builder;
  const { crop, planting } = item;
  if (!hardensOffHere(context)) return null;
  if (!wasRaisedUnderCover(crop, planting)) return null;
  if (stageWanting(crop, planting, 'harden_off') === null) return null;

  const days = crop.sowing.hardening_off_days;
  const plantOut = plantOutDate(context, item);
  const opens = hardeningOffOpens(context, item);
  if (days === undefined || plantOut === null || opens === null) return null;

  const chain = hardeningChain(plantingsHardeningOff(context.space, crop), passDay(context));
  if (chain.speaker !== planting.id) return null;

  const schedule = hardeningScheduleOrHold(builder, item, Math.round(days.max));
  if (schedule === null) return null;

  const checkIn = checkInFor(context, chain, plantOut);
  return { schedule, chain, checkIn, step: schedule[chain.daysDone], opens, plantOut };
}

interface HardeningDay {
  readonly item: ResolvedPlanting;
  readonly facts: HardeningFacts;
  readonly step: HardeningStep;
}

function hardeningDayOf(builder: Builder, item: ResolvedPlanting): HardeningDay | null {
  if (heldAsTooLate(builder, 'harden_off', item)) return null;
  const facts = hardeningFactsOf(builder, item);
  if (facts === null) return null;
  const words = hardeningHold(builder.context, facts);
  if (words !== null) {
    hold(builder, 'harden_off', item, words.reason, { said: words.said });
    return null;
  }
  return facts.step === undefined ? null : { item, facts, step: facts.step };
}

function hardeningPlantingOut(context: GenerationContext, { facts, step }: HardeningDay): Date {
  const stepsLeft = facts.schedule.length - step.day + 1;
  return projectedPlantingOut(facts.plantOut, passDay(context), stepsLeft);
}

function hardeningSuffix(context: GenerationContext, round: readonly HardeningDay[]): string {
  const anyInAPlanter = round.some(({ item }) =>
    plantingsHardeningOff(context.space, item.crop).some((planting) =>
      growsInAPlanter(context, planting),
    ),
  );
  return anyInAPlanter ? '' : '_bed';
}

function hardeningCheckInKey({ checkIn, chain }: HardeningFacts): string {
  if (checkIn === null) return 'step';
  return `${checkIn.slid ? 'slid' : 'asks'}:${String(chain.missedDays)}`;
}

function hardeningRoundKey(context: GenerationContext, day: HardeningDay): string {
  const { facts, step } = day;
  return [
    hardeningCheckInKey(facts),
    facts.schedule.length,
    step.day,
    step.phase,
    step.hours,
    formatIsoDate(hardeningPlantingOut(context, day)),
  ].join('|');
}

function ruleHardenOff(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const rounds = new Map<string, HardeningDay[]>();
  for (const item of items) {
    const day = hardeningDayOf(builder, item);
    if (day === null) continue;
    const key = hardeningRoundKey(builder.context, day);
    rounds.set(key, [...(rounds.get(key) ?? []), day]);
  }
  for (const round of rounds.values()) pushHardenOff(builder, round);
}

function hardeningHold(context: GenerationContext, facts: HardeningFacts): HoldWords | null {
  const { chain, step, opens, plantOut, schedule } = facts;
  if (step === undefined) {
    return forTheLogAlone(
      `all ${String(schedule.length)} days of hardening off are done, so the plants are ready to go into the ground`,
    );
  }
  if (chain.daysDone === 0 && passDay(context).getTime() < opens.getTime()) {
    return forTheLogAlone(
      `hardening off starts on ${formatIsoDate(opens)}, ${String(schedule.length)} days before planting out on ${formatIsoDate(plantOut)}`,
    );
  }
  if (chain.lastStepOn !== null && differenceInDays(chain.lastStepOn, passDay(context)) < 1) {
    return forTheLogAlone(
      `day ${String(chain.daysDone)} of hardening off was confirmed on ${formatIsoDate(chain.lastStepOn)}, and the next one falls the day after`,
    );
  }
  return weatherHoldUnlessAsking(context, facts, step);
}

function weatherHoldUnlessAsking(
  context: GenerationContext,
  { checkIn }: HardeningFacts,
  step: HardeningStep,
): HoldWords | null {
  return checkIn === null ? hardeningWeatherHold(context, step) : null;
}

function nothingIsForecastForToday(context: GenerationContext, step: HardeningStep): HoldWords {
  if (step.phase === 'overnight') {
    return {
      reason: `the forecast holds no row for ${context.today}, so nothing says whether a night out is safe, and a night out is the one thing that would undo the whole run`,
      said: NOTHING_SAID_ABOUT_TONIGHT,
    };
  }
  return forTheLogAlone(
    `the forecast holds no row for ${context.today}, so nothing says whether the day reaches the ${stated(context, HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, 'C')} a soft plant goes outside above`,
  );
}

function hardeningWeatherHold(context: GenerationContext, step: HardeningStep): HoldWords | null {
  const today = todaysForecast(context);
  if (today === undefined) {
    return context.forecastReach === 'stops_short_of_today'
      ? null
      : nothingIsForecastForToday(context, step);
  }
  if (step.phase === 'overnight') {
    if (!frostWasAnswered(today)) {
      return {
        reason: `no national model gave a minimum temperature for tonight, so nothing says whether a night out is safe, and a night out is the one thing that would undo the whole run`,
        said: NOTHING_SAID_ABOUT_TONIGHT,
      };
    }
    return PROTECTIVE_FROST_BANDS.includes(today.frost_band)
      ? forTheLogAlone(
          `frost is ${String(Math.round(today.frost_probability * 100))} percent likely tonight, and a night out is the one thing that would undo the whole run`,
        )
      : null;
  }
  if (today.temperature_max_c < HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C) {
    return forTheLogAlone(
      `today only reaches ${stated(context, today.temperature_max_c, 'C')}, and a soft plant does not go outside below ${stated(context, HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, 'C')}`,
    );
  }
  return null;
}

interface HardeningCopy {
  readonly templateId: string;
  readonly slots: Record<string, SlotValue>;
  readonly precondition: string;
}

const HARDENING_NAMES_MAX_CHARS = 24;

interface HardeningNames {
  readonly hardening_names: string;
  readonly hardening_crops: string;
  readonly plant_count: number;
}

function hardeningNames(round: readonly HardeningDay[]): HardeningNames {
  const names = new Set(round.map(({ item }) => item.crop.common_name.toLowerCase()));
  const phrase = namePhrase([...names]);
  const plant_count = round.reduce((sum, { item }) => sum + item.planting.quantity, 0);
  if (phrase.length <= HARDENING_NAMES_MAX_CHARS) {
    return { hardening_names: phrase, hardening_crops: '', plant_count };
  }
  return {
    hardening_names: 'plants',
    hardening_crops: `These plants: ${phrase}.`,
    plant_count,
  };
}

function hardeningCopy(
  names: HardeningNames,
  step: HardeningStep,
  totalDays: number,
  plantingOut: Date,
  suffix: string,
): HardeningCopy {
  const planting_out_date = formatIsoDate(plantingOut);
  if (step.day === 1) {
    return {
      templateId: `harden_off.first_day${suffix}`,
      slots: { ...names, hardening_days: totalDays, planting_out_date },
      precondition: 'the plants are still under cover and have not been outside yet',
    };
  }
  if (step.phase === 'overnight') {
    return {
      templateId: `harden_off.overnight${suffix}`,
      slots: { ...names, hardening_day: step.day, planting_out_date },
      precondition: 'no frost is forecast tonight',
    };
  }
  return {
    templateId: `${step.phase === 'open_sun' ? 'harden_off.open_sun' : 'harden_off.sheltered'}${suffix}`,
    slots: {
      ...names,
      hardening_day: step.day,
      outdoor_hours: step.hours ?? 0,
      planting_out_date,
    },
    precondition: `day ${String(step.day - 1)} of hardening off has been done and today is warm enough to put the plants out`,
  };
}

function hardeningCheckInCopy(
  names: HardeningNames,
  { slid }: HardeningCheckInFacts,
  chain: HardeningChain,
  plantOut: Date,
  suffix: string,
): HardeningCopy {
  return {
    templateId: hardeningCheckInTemplateId(slid, suffix),
    slots: {
      ...names,
      missed_days: chain.missedDays,
      ...(slid ? { planting_out_date: formatIsoDate(plantOut) } : {}),
    },
    precondition: `${String(chain.missedDays)} days have passed since the last day of hardening off was confirmed, and nothing says whether the plants kept going outside`,
  };
}

function hardeningCopyFor(
  context: GenerationContext,
  round: readonly HardeningDay[],
  first: HardeningDay,
): HardeningCopy {
  const names = hardeningNames(round);
  const suffix = hardeningSuffix(context, round);
  const { checkIn, chain, plantOut, schedule } = first.facts;
  if (checkIn !== null) return hardeningCheckInCopy(names, checkIn, chain, plantOut, suffix);
  return hardeningCopy(
    names,
    first.step,
    schedule.length,
    hardeningPlantingOut(context, first),
    suffix,
  );
}

const CHECK_IN_VARIANT = ':check_in';

interface HardeningCardSettings {
  readonly ruleId: string;
  readonly variant: string;
  readonly weatherDependent: boolean;
  readonly weatherRows: readonly string[];
}

function hardeningCardSettings(
  facts: HardeningFacts,
  step: HardeningStep,
  context: GenerationContext,
): HardeningCardSettings {
  if (facts.checkIn !== null) {
    return {
      ruleId: 'harden_off.check_in',
      variant: CHECK_IN_VARIANT,
      weatherDependent: false,
      weatherRows: [],
    };
  }
  return {
    ruleId: `harden_off.${step.phase}`,
    variant: '',
    weatherDependent: true,
    weatherRows: [weatherRowKey(context, context.today)],
  };
}

function pushHardenOff(builder: Builder, round: readonly HardeningDay[]): void {
  const { context } = builder;
  const [first] = round;
  if (first === undefined) return;
  const { crop, planting } = first.item;
  const copy = hardeningCopyFor(context, round, first);
  const asking = hardeningCardSettings(first.facts, first.step, context);
  const bounds = windowFor('harden_off', passDay(context), 1);

  push(
    builder,
    {
      planting_id: planting.id,
      family: 'harden_off',
      rule_id: asking.ruleId,
      template_id: copy.templateId,
      slot_values: {
        ...copy.slots,
        [PLANTING_IDS_SLOT]: round.map(({ item }) => item.planting.id).join(','),
      },
      weather_dependent: asking.weatherDependent,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [
          'sowing.hardening_off_days',
          'sowing.transplant_weeks_relative_to_last_frost',
        ],
        crop_version: crop.version,
        weather_rows: asking.weatherRows,
        observations: [],
        precondition: copy.precondition,
      },
    },
    asking.variant,
  );
}

function isWaitingToBePlantedOut(
  crop: CropRecord,
  waiting: CropStage,
  planting: Planting,
): boolean {
  const at = stageIndex(crop, planting.current_stage_key);
  return at >= 0 && at <= stageIndex(crop, waiting.stage_key);
}

function stageIndex(crop: CropRecord, stageKey: string): number {
  return crop.stages.findIndex((stage) => stage.stage_key === stageKey);
}

function isUnderCover(crop: CropRecord, planting: Planting): boolean {
  const waiting = stageBeforePlantingOut(crop);
  if (waiting === undefined) return false;
  if (!isWaitingToBePlantedOut(crop, waiting, planting)) return false;
  return wasRaisedUnderCover(crop, planting);
}

function ruleTransplant(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  if (!isAwaitingTransplant(context, item)) return;

  const spacing = item.crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return;
  const transplant = keepsAnOutdoorSeason(context.space) ? plantOutAfterTheFrost : moveWhenGrown;
  transplant(builder, item, spacing);
}

function isAwaitingTransplant(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { crop, planting } = item;
  return (
    standsInAFinalPosition(context, planting) &&
    planting.status === 'active' &&
    isUnderCover(crop, planting)
  );
}

function plantOutAfterTheFrost(
  builder: Builder,
  item: ResolvedPlanting,
  spacing: CuratedRange,
): void {
  const { context } = builder;
  const { crop, planting } = item;
  const plantOut = plantOutDate(context, item);
  if (plantOut === null) return;

  const reason = transplantHold(context, crop, planting, plantOut);
  if (reason !== null) {
    hold(builder, 'transplant', item, reason);
    return;
  }
  pushTransplant(builder, item, spacing, transplantCopyFor(context, planting, plantOut));
}

function moveWhenGrown(builder: Builder, item: ResolvedPlanting, spacing: CuratedRange): void {
  const { crop, planting } = item;
  const ready = readyToMoveIndoorsOn(crop, planting);
  const reason = notYetGrownHold(crop, planting) ?? stillGrowingOnHold(builder.context, ready);
  if (reason !== null) {
    hold(builder, 'transplant', item, reason);
    return;
  }
  pushTransplant(builder, item, spacing, {
    templateId: grownMoveTemplate(builder.context, planting),
    cropFields:
      ready === null
        ? ['sowing.spacing_in_row_cm']
        : ['sowing.spacing_in_row_cm', 'sowing.sow_indoor_weeks_before_transplant'],
    precondition:
      'the plants are big enough to move, and where they grow there is no frost for them to wait out',
  });
}

const GROWN_MOVE_TEMPLATES = {
  greenhouse: {
    bed: 'transplant.heated_greenhouse',
    planter: 'transplant.heated_greenhouse_planter',
  },
  indoors: { bed: 'transplant.indoors', planter: 'transplant.indoors_planter' },
} as const;

function grownMoveTemplate(context: GenerationContext, planting: Planting): string {
  const templates =
    GROWN_MOVE_TEMPLATES[context.space.exposure === 'greenhouse' ? 'greenhouse' : 'indoors'];
  return growsInAPlanter(context, planting) ? templates.planter : templates.bed;
}

function stillGrowingOnHold(context: GenerationContext, ready: Date | null): string | null {
  if (ready === null || passDay(context).getTime() >= ready.getTime()) return null;
  return `the seedlings grow on under cover until ${formatIsoDate(ready)}, which is as long after sowing as this crop's record says they need before they move`;
}

function plantsOutOn(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  springPlantOut: Date,
): Date {
  const days = crop.sowing.hardening_off_days;
  const schedule =
    days === undefined || !hardensOffHere(context) ? null : hardeningSchedule(Math.round(days.max));
  const remaining =
    schedule === null ? 0 : Math.max(0, schedule.length - planting.hardening_off_days_done);
  return projectedPlantingOut(springPlantOut, passDay(context), remaining);
}

interface LatePlants {
  readonly reason: TooLateToCropReason;
  readonly plantOut: Date;
}

function latePlantsOf(context: GenerationContext, item: ResolvedPlanting): LatePlants | null {
  const { crop, planting } = item;
  const springPlantOut = plantOutDate(context, item);
  if (springPlantOut === null || !isUnderCover(crop, planting)) return null;
  const plantOut = plantsOutOn(context, crop, planting, springPlantOut);
  const reason = tooLateToCrop(context, crop, plantOut);
  return reason === null ? null : { reason, plantOut };
}

function cropsThisYearIn(context: GenerationContext): (item: ResolvedPlanting) => boolean {
  return (item) => latePlantsOf(context, item) === null;
}

function heldAsTooLate(
  builder: Builder,
  family: 'transplant' | 'harden_off',
  item: ResolvedPlanting,
): boolean {
  const late = latePlantsOf(builder.context, item);
  if (late === null) return false;
  hold(builder, family, item, tooLateWords(late.reason, late.plantOut), { note: late.reason });
  return true;
}

function unlessTooLate(
  family: 'transplant',
  rule: (builder: Builder, item: ResolvedPlanting) => void,
): (builder: Builder, item: ResolvedPlanting) => void {
  return (builder, item) => {
    if (!heldAsTooLate(builder, family, item)) rule(builder, item);
  };
}

const NOTICE_DAYS = WINDOW_BOUNDS_BY_FAMILY.end_of_life.minHours / HOURS_PER_DAY;

function laterOf(left: Date, right: Date): Date {
  return left.getTime() > right.getTime() ? left : right;
}

function plannedOn(planting: Planting): Date {
  return parseIsoDate(planting.stage_entered_on);
}

function lastTrayDayOfItsStart(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const { crop, planting } = item;
  if (planting.status !== 'active' || !isUnderCover(crop, planting)) return null;
  const started = parseIsoDate(planting.started_on ?? planting.stage_entered_on);
  const last = lastPlantingOutThatCrops(context, crop, started.getUTCFullYear());
  return last === null || started.getTime() > last.getTime() ? null : last;
}

function lastTrayDayFor(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const late = latePlantsOf(context, item);
  if (late === null) return lastTrayDayOfItsStart(context, item);
  return lastPlantingOutThatCrops(context, item.crop, late.plantOut.getUTCFullYear());
}

function heldFromTheTrayDay(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const last = lastTrayDayFor(context, item);
  if (last === null) return null;
  const from = laterOf(addDays(last, 1), plannedOn(item.planting));
  return from.getTime() > passDay(context).getTime() ? null : from;
}

function heldFromTheSowingClose(context: GenerationContext, item: ResolvedPlanting): Date | null {
  const closedOn = sowingOverForTheYear(context, item);
  if (closedOn === null || plantsStillInTime(context, item, cropsThisYearIn(context))) return null;
  return addDays(closedOn, 1);
}

function isPlannedOrActive(planting: Planting): boolean {
  return planting.status === 'planned' || planting.status === 'active';
}

function heldForGoodFrom(context: GenerationContext, item: ResolvedPlanting): Date | null {
  if (!isPlannedOrActive(item.planting)) return null;
  return heldFromTheSowingClose(context, item) ?? heldFromTheTrayDay(context, item);
}

function heldForGoodIn(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
): ReadonlyMap<string, Date> {
  const over = new Map<string, Date>();
  for (const item of items) {
    const from = heldForGoodFrom(context, item);
    if (from !== null) over.set(item.planting.id, from);
  }
  return over;
}

function ruleTooLateNotice(builder: Builder, item: ResolvedPlanting, from: Date): void {
  const { context } = builder;
  const day = passDay(context);
  if (context.toldTooLate.has(item.planting.id)) return;
  const bounds = windowFor('end_of_life', day, NOTICE_DAYS);
  push(builder, {
    planting_id: item.planting.id,
    family: 'end_of_life',
    rule_id: TOO_LATE_TEMPLATE_ID,
    template_id: TOO_LATE_TEMPLATE_ID,
    slot_values: { plant_name: item.crop.common_name.toLowerCase() },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [],
      crop_version: item.crop.version,
      weather_rows: [],
      observations: [],
      precondition: `nothing this plant can still be asked to do this year would let it crop, from ${formatIsoDate(from)}`,
    },
  });
}

function transplantHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  plantOut: Date,
): string | null {
  const notGrown = notYetGrownHold(crop, planting);
  if (notGrown !== null) return notGrown;
  const reason = hardeningRunHold(context, crop, planting);
  if (reason !== null) return reason;
  if (passDay(context).getTime() < plantOut.getTime()) {
    return `the plants go out on ${formatIsoDate(plantOut)}, once the frosts have finished`;
  }
  return coldNightHold(context, crop, planting);
}

function isColdTender(crop: CropRecord, planting: Planting): boolean {
  const tolerance = frostToleranceAtStage(crop, planting);
  return tolerance === 'tender' || tolerance === 'very_tender';
}

function coldNightHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): string | null {
  if (!isColdTender(crop, planting)) return null;
  if (isUnheated(context.space)) {
    const cold = firstNightIn(
      context,
      DAYS_PER_WEEK,
      (low) => low < COLD_TENDER_PLANT_OUT_MIN_NIGHT_C,
    );
    return cold === null
      ? null
      : `${coldNightLow(context, cold)}, and an unheated greenhouse stays that cold at night, which is too cold for a tender plant to go out`;
  }
  if (context.space.exposure !== 'outdoor') return null;
  const frost = firstNightIn(
    context,
    OUTDOOR_TENDER_PLANT_OUT_NIGHTS,
    (low) => low <= OUTDOOR_TENDER_PLANT_OUT_FROST_FLOOR_C,
  );
  return frost === null
    ? null
    : `${coldNightLow(context, frost)}, which is cold enough for frost to kill a tender plant set out`;
}

function firstNightIn(
  context: GenerationContext,
  nights: number,
  tooCold: (lowC: number) => boolean,
): ForecastDay | null {
  const ahead = context.forecast.days.narrowedTo(
    context.today,
    formatIsoDate(addDays(passDay(context), nights - 1)),
  );
  return [...ahead.inDateOrder()].find((day) => tooCold(day.temperature_min_c)) ?? null;
}

function coldNightLow(context: GenerationContext, day: ForecastDay): string {
  return `the forecast low on ${day.date} is ${stated(context, day.temperature_min_c, 'C')}`;
}

function notYetGrownHold(crop: CropRecord, planting: Planting): string | null {
  const waiting = stageBeforePlantingOut(crop);
  if (waiting === undefined || planting.current_stage_key === waiting.stage_key) return null;
  return `the plants are still at ${planting.current_stage_key} and a plant goes into the ground from ${waiting.stage_key}`;
}

function hardeningRunHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): string | null {
  if (!hardensOffHere(context)) return null;
  const schedule = hardeningRunOf(crop);
  if (schedule === null) return null;
  const remaining = schedule.length - planting.hardening_off_days_done;
  if (remaining <= 0) return null;
  return `${String(remaining)} of the ${String(schedule.length)} days of hardening off are still to do, and a plant set out before it has had them scorches`;
}

interface TransplantCopy {
  readonly templateId: string;
  readonly cropFields: readonly string[];
  readonly precondition: string;
}

function transplantCopyFor(
  context: GenerationContext,
  planting: Planting,
  plantOut: Date,
): TransplantCopy {
  const frostHasPassed = `the last frost has passed on ${formatIsoDate(plantOut)}`;
  const inAPlanter = growsInAPlanter(context, planting);
  if (!hardensOffHere(context)) {
    return {
      templateId: inAPlanter
        ? 'transplant.plant_out_greenhouse_planter'
        : 'transplant.plant_out_greenhouse',
      cropFields: plantOutFields(false),
      precondition: frostHasPassed,
    };
  }
  return {
    templateId: inAPlanter ? 'transplant.plant_out_planter' : 'transplant.plant_out',
    cropFields: plantOutFields(true),
    precondition: `the hardening-off run is finished and ${frostHasPassed}`,
  };
}

function pushTransplant(
  builder: Builder,
  item: ResolvedPlanting,
  spacing: CuratedRange,
  copy: TransplantCopy,
): void {
  const { context } = builder;
  const { crop, planting } = item;
  const bounds = windowFor('transplant', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'transplant',
    rule_id: 'transplant.plant_out',
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...spacingSlots(context, item, spacing),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: copy.cropFields,
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: copy.precondition,
    },
  });
}

const OUTDOOR_WATERING_TEMPLATES = {
  bed: { even: 'water.outdoor.keep_it_even', dry: 'water.outdoor.dry_spell' },
  planter: { even: 'water.outdoor.planter_keep_it_even', dry: 'water.outdoor.planter_dry_spell' },
} as const;

function rainReaches(context: GenerationContext): boolean {
  return context.space.shade_level !== 'heavy';
}

function wateringCopy(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): { templateId: string; faultNames: string | null } {
  const faultNames = consistencyFaultPhraseAtStage(crop, planting.current_stage_key);
  const templates =
    OUTDOOR_WATERING_TEMPLATES[growsInAPlanter(context, planting) ? 'planter' : 'bed'];
  const templateId = faultNames === null ? templates.dry : templates.even;
  return {
    templateId: rainReaches(context) ? templateId : `${templateId}.covered`,
    faultNames,
  };
}

interface WaterFacts {
  readonly cadence: number;
  readonly figureFields: readonly string[];
  readonly needOverCadence: number;
  readonly horizon: ForecastSpan;
  readonly rainFell: RainFell;
}

interface RainFell {
  readonly mm: number;
  readonly days: number;
}

function wateringHorizon(context: GenerationContext, cadence: number): ForecastSpan {
  const last = formatIsoDate(addDays(passDay(context), cadence - 1));
  const span = context.forecast.days.spanning(context.today, last);
  return rainReaches(context) ? span : { ...span, rainfallMm: 0 };
}

function rainFellOverCadence(context: GenerationContext, cadence: number): RainFell {
  const days = Math.min(cadence, RECENT_RAIN_DAYS);
  if (!rainReaches(context)) return { mm: 0, days };
  return { mm: rainBefore(context.forecast, context.today, days), days };
}

function evapotranspirationScale(context: GenerationContext, horizon: ForecastSpan): number {
  if (context.space.exposure !== 'outdoor' || horizon.meanEvapotranspirationMm === null) return 1;
  const { min, max } = WATER_NEED_EVAPOTRANSPIRATION_SCALE_RANGE;
  const ratio = horizon.meanEvapotranspirationMm / REFERENCE_EVAPOTRANSPIRATION_MM_PER_DAY;
  return Math.min(max, Math.max(min, ratio));
}

function cadenceFor(context: GenerationContext, planting: Planting, stageCadence: number): number {
  const container = containerOf(context, planting);
  if (container?.kind !== 'container') return stageCadence;
  return planterCadenceDays(stageCadence, mixDepthCm(container));
}

function waterFacts(
  context: GenerationContext,
  crop: CropRecord,
  stage: CropStage,
  planting: Planting,
): WaterFacts | null {
  if (stage.task_cadence_days === undefined) return null;
  const cadence = cadenceFor(context, planting, stage.task_cadence_days);
  const horizon = wateringHorizon(context, cadence);
  const figureFields = [
    'water.water_mm_per_week',
    `stages.${planting.current_stage_key}.water_mm_per_week`,
  ];
  const generalBand = silencingField(crop, figureFields) !== null;
  const baseMm = generalBand
    ? GENERAL_VEGETABLE_WATER_MM_PER_WEEK
    : (stage.water_mm_per_week ?? crop.water.water_mm_per_week.min);
  const needMm = baseMm * evapotranspirationScale(context, horizon);
  return {
    cadence,
    figureFields: generalBand ? [] : figureFields,
    needOverCadence: (needMm * cadence) / DAYS_PER_WEEK,
    horizon,
    rainFell: rainFellOverCadence(context, cadence),
  };
}

function waterFactsWanted(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): WaterFacts | null {
  const stage = stageWanting(crop, planting, 'water');
  return stage === null ? null : waterFacts(context, crop, stage, planting);
}

function daysSinceWatering(
  context: GenerationContext,
  family: WateringFamily,
  crop: CropRecord,
  planting: Planting,
): number | null {
  const byHand = isWateredByHand(context, crop, planting);
  const on = lastWateredAcross(
    plantingsWateredWith(context.space, planting.id, family).filter(
      (one) => isWateredByHand(context, crop, one) === byHand,
    ),
  );
  if (on === null) return null;
  return differenceInDays(parseIsoDate(on), passDay(context));
}

function wateredRecentlyHold(
  context: GenerationContext,
  family: WateringFamily,
  crop: CropRecord,
  planting: Planting,
  facts: WaterFacts,
): HoldDecision | null {
  const since = daysSinceWatering(context, family, crop, planting);
  if (since === null || since >= facts.cadence) return null;
  return {
    reason: `these plants were watered ${String(since)} days ago and this stage wants water every ${String(facts.cadence)} days`,
    note: { kind: 'watered_recently', days_ago: since, cadence_days: facts.cadence },
    said: `these plants were watered ${String(since)} days ago, so they do not need it yet`,
  };
}

function frozenGroundHold(context: GenerationContext): HoldDecision | null {
  const today = todaysForecast(context);
  if (today === undefined || today.temperature_max_c > FREEZING_C) return null;
  return {
    reason: `today only reaches ${stated(context, today.temperature_max_c, 'C')}, and watering at or below freezing does the plants no good`,
    said: "it's at or below freezing all day, so water would just freeze",
    note: null,
  };
}

function rainFellHold(context: GenerationContext, facts: WaterFacts): HoldDecision {
  const forecastDays = facts.horizon.rainfallMm > 0 ? facts.horizon.daysReached : 0;
  const fell = `${stated(context, facts.rainFell.mm, 'mm')} of rain fell in the last ${String(facts.rainFell.days)} days`;
  const ahead =
    forecastDays > 0
      ? ` and ${stated(context, facts.horizon.rainfallMm, 'mm')} is forecast over the next ${String(forecastDays)} days`
      : '';
  const need = stated(context, facts.needOverCadence, 'mm');
  return {
    reason: `${fell}${ahead}, which covers the ${need} this crop needs`,
    said: `${fell}${ahead}, which covers the ${need} these plants need`,
    note: { kind: 'rain_fell', days: facts.rainFell.days, forecast_days: forecastDays },
  };
}

function waterOutdoorHold(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
  facts: WaterFacts,
): HoldDecision | null {
  const frozen = frozenGroundHold(context);
  if (frozen !== null) return frozen;
  const recently = wateredRecentlyHold(context, 'water.outdoor', crop, planting, facts);
  if (recently !== null) return recently;
  if (facts.horizon.rainfallMm >= facts.needOverCadence) {
    return {
      reason: `${stated(context, facts.horizon.rainfallMm, 'mm')} of rain is forecast over the next ${String(facts.horizon.daysReached)} days, which covers the ${stated(context, facts.needOverCadence, 'mm')} this crop needs`,
      said: `${stated(context, facts.horizon.rainfallMm, 'mm')} of rain is forecast over the next ${String(facts.horizon.daysReached)} days, which covers the ${stated(context, facts.needOverCadence, 'mm')} these plants need`,
      note: { kind: 'rain_covers_watering', forecast_days: facts.horizon.daysReached },
    };
  }
  if (facts.rainFell.mm + facts.horizon.rainfallMm >= facts.needOverCadence) {
    return rainFellHold(context, facts);
  }
  return null;
}

function ruleWaterOutdoor(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (context.space.exposure !== 'outdoor') return;
  if (isUnderCover(crop, planting)) return;
  const facts = waterFactsWanted(context, crop, planting);
  if (facts === null) return;

  const held = waterOutdoorHold(context, crop, planting, facts);
  if (held !== null) {
    hold(builder, 'water.outdoor', item, held.reason, { note: held.note, said: held.said });
    return;
  }
  giveWater(builder, item, 'water.outdoor', facts);
}

function wateringPrecondition(context: GenerationContext, facts: WaterFacts): string {
  const { cadence, needOverCadence } = facts;
  return rainReaches(context)
    ? `less than ${stated(context, needOverCadence, 'mm')} of rain in the next ${String(cadence)} days`
    : `this planting is under a roof, and this stage wants water every ${String(cadence)} days`;
}

function pushWaterOutdoor(builder: Builder, item: ResolvedPlanting, facts: WaterFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const { needOverCadence, horizon } = facts;

  const bounds = windowFor('water.outdoor', passDay(context), 1);
  const copy = wateringCopy(context, crop, planting);
  push(builder, {
    planting_id: planting.id,
    family: 'water.outdoor',
    rule_id: copy.templateId,
    template_id: copy.templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...(growsInAPlanter(context, planting)
        ? {}
        : {
            water_depth: Number(needOverCadence.toFixed(1)),
            water_per_area: Number(needOverCadence.toFixed(1)),
          }),
      ...(copy.faultNames === null ? {} : { fault_names: copy.faultNames }),
    },
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        ...facts.figureFields,
        ...(copy.faultNames === null ? [] : ['water.consistency_faults']),
      ],
      crop_version: crop.version,
      weather_rows: horizon.datesHeld.map((date) => weatherRowKey(context, date)),
      observations: [],
      precondition: wateringPrecondition(context, facts),
    },
  });
}

function giveWater(
  builder: Builder,
  item: ResolvedPlanting,
  family: WateringFamily,
  facts: WaterFacts,
): void {
  builder.watering.push({
    item,
    family,
    facts,
    inAPlanter: growsInAPlanter(builder.context, item.planting),
  });
  builder.waterSlot ??= builder.candidates.length;
}

function holdWatering(
  builder: Builder,
  family: WateringFamily,
  item: ResolvedPlanting,
  facts: WaterFacts,
  held: HoldDecision,
): void {
  hold(builder, family, item, held.reason, { note: held.note, said: held.said });
  if (growsInAPlanter(builder.context, item.planting)) {
    builder.watering.push({ item, family, facts, inAPlanter: true, resting: true });
  }
}

function isWateredByHand(
  context: GenerationContext,
  crop: CropRecord,
  planting: Planting,
): boolean {
  if (context.space.exposure === 'indoor') return true;
  return context.space.exposure === 'outdoor' && isUnderCover(crop, planting);
}

function ruleWaterIndoor(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (!isWateredByHand(context, crop, planting)) return;
  const facts = waterFactsWanted(context, crop, planting);
  if (facts === null) return;

  const held = wateredRecentlyHold(context, 'water.indoor', crop, planting, facts);
  if (held !== null) {
    holdWatering(builder, 'water.indoor', item, facts, held);
    return;
  }
  giveWater(builder, item, 'water.indoor', facts);
}

function pushWaterIndoor(builder: Builder, item: ResolvedPlanting, facts: WaterFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const bounds = windowFor('water.indoor', passDay(context), 1);

  push(builder, {
    planting_id: planting.id,
    family: 'water.indoor',
    rule_id: 'water.indoor.until_it_drains',
    template_id: 'water.indoor.until_it_drains',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`stages.${planting.current_stage_key}.task_cadence_days`],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `nothing outside reaches this planting, and this stage wants water every ${String(facts.cadence)} days`,
    },
  });
}

function ruleThin(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'thin') === null) return;
  const spacing = crop.sowing.spacing_in_row_cm;
  if (spacing === undefined) return;

  const bounds = windowFor('thin', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'thin',
    rule_id: 'thin.seedlings',
    template_id: growsInAPlanter(context, planting) ? 'thin.seedlings_planter' : 'thin.seedlings',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...spacingSlots(context, item, spacing),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['sowing.spacing_in_row_cm'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the seedlings are still crowded',
    },
  });
}

const POT_ON_MINIMUM_LEAD_DAYS = 14;

function potOnHold(context: GenerationContext, item: ResolvedPlanting): string | null {
  if (!keepsAnOutdoorSeason(context.space)) {
    return 'the plants move straight into their own container, so a bigger pot would only be moved again';
  }
  const plantOut = plantOutDate(context, item);
  if (plantOut === null) return null;
  if (differenceInDays(passDay(context), plantOut) >= POT_ON_MINIMUM_LEAD_DAYS) return null;
  return `planting out falls on ${formatIsoDate(plantOut)}, less than ${String(POT_ON_MINIMUM_LEAD_DAYS)} days away, so a bigger pot would only be moved again`;
}

function rulePotOn(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  // No extension source publishes a lead time from germination to potting on, so the stage decides.
  if (stageWanting(crop, planting, 'pot_on') === null) return;
  if (!wasRaisedUnderCover(crop, planting)) return;

  const soon = potOnHold(context, item);
  if (soon !== null) {
    hold(builder, 'pot_on', item, soon);
    return;
  }

  const bounds = windowFor('pot_on', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'pot_on',
    rule_id: 'pot_on.into_a_bigger_pot',
    template_id: 'pot_on.into_a_bigger_pot',
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      plant_count: planting.quantity,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['stages.actions'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the roots have filled the container the plant was raised in',
    },
  });
}

function supportJobFor(crop: CropRecord, planting: Planting): 'support.stake' | 'support.tie' {
  if (crop.suitability.support_required !== 'stake') return 'support.stake';
  const firstStage = crop.stages.findIndex((stage) => stage.actions.includes('support'));
  const current = crop.stages.findIndex((stage) => stage.stage_key === planting.current_stage_key);
  return firstStage >= 0 && current > firstStage ? 'support.tie' : 'support.stake';
}

function ruleSupport(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'support') === null) return;
  if (crop.suitability.support_required === 'none') return;

  const bounds = windowFor('support', passDay(context), DAYS_PER_WEEK);
  const job = supportJobFor(crop, planting);
  push(builder, {
    planting_id: planting.id,
    family: 'support',
    rule_id: job,
    template_id: job,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      support_kind: crop.suitability.support_required,
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['suitability.support_required'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition:
        'the plant is tall enough to need holding up and short enough to tie in without damage',
    },
  });
}

const PINCH_TEMPLATE_BY_STYLE: Readonly<Record<PinchStyle, string>> = {
  side_shoot: 'prune.pinch.side_shoots',
  growing_tip: 'prune.pinch.growing_tip',
};

function rulePinch(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'pinch') === null) return;
  if (crop.training === null) return;

  const bounds = windowFor('prune.pinch', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'prune.pinch',
    rule_id: `prune.pinch.${crop.training.pinch_style}`,
    template_id: PINCH_TEMPLATE_BY_STYLE[crop.training.pinch_style],
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['training.pinch_style'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is still growing and has not been cut back this week',
    },
  });
}

function rulePollinate(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (stageWanting(crop, planting, 'pollinate') === null) return;
  const sexes = new Set(crop.flower_sexes);
  if (!sexes.has('male') || !sexes.has('female')) return;

  const bounds = windowFor('pollinate', passDay(context), DAYS_PER_WEEK);
  push(builder, {
    planting_id: planting.id,
    family: 'pollinate',
    rule_id: 'pollinate.separate_flowers',
    template_id: 'pollinate.by_insects',
    slot_values: { plant_name: crop.common_name.toLowerCase() },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['flower_sexes'],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is in flower and no fruit has set yet',
    },
  });
}

function standsInTheForecast(context: GenerationContext, item: ResolvedPlanting): boolean {
  // A closed greenhouse runs hotter by day than the air outside it by an amount nothing here knows.
  const { crop, planting } = item;
  return (
    planting.status === 'active' &&
    standsInTheOutdoorForecast(context.space.exposure) &&
    !isUnderCover(crop, planting)
  );
}

function facesTheNight(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { exposure } = context.space;
  if (item.planting.status !== 'active') return false;
  if (!facesTheOutdoorNight(exposure)) return false;
  // By dawn an unheated greenhouse sits close to the outdoor minimum, so a frost reaches under it.
  if (exposure === 'greenhouse') return true;
  return !isUnderCover(item.crop, item.planting);
}

function groupedBy(
  items: readonly ResolvedPlanting[],
  keyOf: (planting: Planting) => string,
): readonly (readonly ResolvedPlanting[])[] {
  const groups = new Map<string, ResolvedPlanting[]>();
  for (const item of items) {
    const key = keyOf(item.planting);
    const group = groups.get(key) ?? [];
    group.push(item);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function hardeningRunOf(crop: CropRecord): readonly HardeningStep[] | null {
  const days = crop.sowing.hardening_off_days;
  return days === undefined ? null : hardeningSchedule(Math.round(days.max));
}

function hardeningIsDone(crop: CropRecord, planting: Planting): boolean {
  const run = hardeningRunOf(crop);
  return run !== null && planting.hardening_off_days_done >= run.length;
}

function isHardenedAndWaiting(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { crop, planting } = item;
  return (
    planting.status === 'active' &&
    hardensOffHere(context) &&
    isUnderCover(crop, planting) &&
    hardeningIsDone(crop, planting)
  );
}

function needsFrostCover(context: GenerationContext, item: ResolvedPlanting): boolean {
  const outside = facesTheNight(context, item) || isHardenedAndWaiting(context, item);
  return outside && !toleratesFrostAtStage(item.crop, item.planting);
}

const UNHEATED_GREENHOUSE_FROST_MARGIN_C = -3;

function frostReaches(
  context: GenerationContext,
  item: ResolvedPlanting,
  day: ForecastDay,
): boolean {
  if (stillUnderTheSoil(item, day.date)) return false;
  if (!raisedInTheGreenhouse(context, item)) return true;
  return day.temperature_min_c <= UNHEATED_GREENHOUSE_FROST_MARGIN_C;
}

function stillUnderTheSoil({ crop, planting }: ResolvedPlanting, night: string): boolean {
  if (planting.current_stage_key !== 'sown') return false;
  const earliest = stageFor(crop, 'sown')?.typical_duration_days?.min;
  if (earliest === undefined) return false;
  const emerges = addDays(parseIsoDate(planting.stage_entered_on), earliest);
  return parseIsoDate(night) < emerges;
}

function raisedInTheGreenhouse(context: GenerationContext, item: ResolvedPlanting): boolean {
  return context.space.exposure === 'greenhouse' && isUnderCover(item.crop, item.planting);
}

function isCarriedIn(context: GenerationContext, item: ResolvedPlanting): boolean {
  if (isHardenedAndWaiting(context, item)) return true;
  return context.space.exposure === 'outdoor' && growsInAPlanter(context, item.planting);
}

function ruleFrostProtect(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const lastPickings = new Map<string, LastPicking>();
  for (const group of groupedBy(items, containerKey)) {
    const speaker = frostSpeakerIn(builder.context, group);
    if (speaker !== null) coverFirstFrostyNight(builder, { speaker, group, lastPickings });
  }
  for (const { night, picking } of lastPickings.values()) {
    const card = lastPickingCard(builder.context, picking);
    if (card !== null) pushFrostCard(builder, card, night);
  }
}

function frostSpeakerIn(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): ResolvedPlanting | null {
  let speaker: ResolvedPlanting | null = null;
  let sensitivity = -1;
  for (const item of group) {
    if (!needsFrostCover(context, item)) continue;
    const rank = FROST_TOLERANCE_VALUES.indexOf(frostToleranceAtStage(item.crop, item.planting));
    if (rank <= sensitivity) continue;
    speaker = item;
    sensitivity = rank;
  }
  return speaker;
}

function heldByHeater(builder: Builder, item: ResolvedPlanting, day: ForecastDay): boolean {
  const profile = greenhouseProfileOf(builder.context.space);
  if (profile === null) return false;
  if (!heaterCoversNight(profile, day.temperature_min_c)) return false;
  hold(builder, 'frost.protect', item, heaterHoldReason(builder.context, profile, day), {
    aboutDay: day.date,
    said: heaterHoldSaid(builder.context, profile),
  });
  return true;
}

function heaterHoldReason(
  context: GenerationContext,
  profile: GreenhouseProfile,
  day: ForecastDay,
): string {
  const point = profile.heater_set_point_c;
  if (point === undefined) {
    return `the gardener said the greenhouse is heated, so the frost forecast for ${day.date} is left to the heater`;
  }
  return `the greenhouse heater is set to hold ${stated(context, point, 'C')} and the outdoor low on ${day.date} stays at or above it`;
}

function heaterHoldSaid(context: GenerationContext, profile: GreenhouseProfile): string {
  const point = profile.heater_set_point_c;
  if (point === undefined) return 'your greenhouse is heated, which is warm enough';
  return `your greenhouse heater keeps it at ${stated(context, point, 'C')}, which is warm enough`;
}

function heldForSilence(builder: Builder, item: ResolvedPlanting, day: ForecastDay): boolean {
  if (frostWasAnswered(day)) return false;
  hold(
    builder,
    'frost.protect',
    item,
    `no national model gave a minimum temperature for ${day.date}, so nothing says whether that night is frosty`,
    { aboutDay: day.date, said: NOTHING_SAID_ABOUT_THAT_NIGHT },
  );
  return true;
}

function frostCardRaisedFor(builder: Builder, frost: FrostGroup, day: ForecastDay): boolean {
  if (!isFrostyNight(day)) return false;
  if (heldByHeater(builder, frost.speaker, day)) return true;
  return pushFrostProtect(builder, frost, day);
}

function coverFirstFrostyNight(builder: Builder, frost: FrostGroup): void {
  for (const day of builder.context.forecast.days.inDateOrder()) {
    if (heldForSilence(builder, frost.speaker, day)) continue;
    if (frostCardRaisedFor(builder, frost, day)) return;
  }
}

function frostTemplateFor(context: GenerationContext): string {
  return context.space.exposure === 'greenhouse'
    ? 'frost.protect.cover_greenhouse'
    : 'frost.protect.cover';
}

// half_hardy is left out because a plant that survives a light air frost is not over.
const KILLED_BY_THE_FIRST_AUTUMN_FROST: readonly FrostTolerance[] = ['tender', 'very_tender'];

// An unheated greenhouse sits close to outside air by dawn, so it is no shelter from a frost.
function facesTheAutumn(space: GardenSpace, crop: CropRecord, planting: Planting): boolean {
  if (isUnderCover(crop, planting)) return false;
  return keepsAnOutdoorSeason(space);
}

export function endsAtTheAutumnFrost(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
): boolean {
  if (planting.status !== 'active') return false;
  if (carriesOverBetweenSeasons(crop)) return false;
  if (!KILLED_BY_THE_FIRST_AUTUMN_FROST.includes(frostToleranceAtStage(crop, planting)))
    return false;
  return facesTheAutumn(space, crop, planting);
}

const KILLED_BY_A_HARD_FREEZE: readonly FrostTolerance[] = ['half_hardy', 'hardy', 'very_hardy'];

function killedByAHardFreeze(tolerance: FrostTolerance): tolerance is FreezeKilledTolerance {
  return KILLED_BY_A_HARD_FREEZE.includes(tolerance);
}

function annualFacingTheAutumn(space: GardenSpace, crop: CropRecord, planting: Planting): boolean {
  if (planting.status !== 'active') return false;
  return !carriesOverBetweenSeasons(crop) && facesTheAutumn(space, crop, planting);
}

export function hardFreezeToleranceOf(
  space: GardenSpace,
  crop: CropRecord,
  planting: Planting,
): FreezeKilledTolerance | null {
  const tolerance = frostToleranceAtStage(crop, planting);
  if (!killedByAHardFreeze(tolerance)) return null;
  return annualFacingTheAutumn(space, crop, planting) ? tolerance : null;
}

const SETS_FRUIT: StageKey = 'fruiting';

function hasSomethingToPick(crop: CropRecord, planting: Planting): boolean {
  return (
    planting.current_stage_key === SETS_FRUIT || stageWanting(crop, planting, 'harvest') !== null
  );
}

function pickedBeforeTheFrost(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
  night: CalendarDay,
): readonly ResolvedPlanting[] {
  if (!isAnAutumnNight(context.climate, night)) return [];
  return group.filter(
    ({ crop, planting }) =>
      endsAtTheAutumnFrost(context.space, crop, planting) && hasSomethingToPick(crop, planting),
  );
}

interface LastPicking {
  readonly night: FrostNight;
  readonly picking: ResolvedPlanting[];
}

interface FrostGroup {
  readonly speaker: ResolvedPlanting;
  readonly group: readonly ResolvedPlanting[];
  readonly lastPickings: Map<string, LastPicking>;
}

interface FrostCard {
  readonly item: ResolvedPlanting;
  readonly ruleId: string;
  readonly templateId: string;
  readonly named: Record<string, SlotValue>;
  readonly variant: string;
}

const LAST_PICKING_TEMPLATE = 'frost.protect.last_picking';

function pickedFromLabel(context: GenerationContext, picking: readonly ResolvedPlanting[]): string {
  const containerIds = new Set(picking.map(({ planting }) => planting.container_id));
  const [only] = [...containerIds];
  return containerIds.size === 1 && only !== undefined
    ? containerLabel(context, only)
    : 'your containers';
}

function lastPickingCard(
  context: GenerationContext,
  picking: readonly ResolvedPlanting[],
): FrostCard | null {
  const [lead] = picking;
  if (lead === undefined) return null;
  const names = new Set(picking.map(({ crop }) => crop.common_name.toLowerCase()));
  return {
    item: lead,
    ruleId: LAST_PICKING_TEMPLATE,
    templateId: LAST_PICKING_TEMPLATE,
    named: {
      plant_names: namePhrase([...names]),
      container_label: pickedFromLabel(context, picking),
    },
    variant: ':last_picking',
  };
}

function coverCards(
  context: GenerationContext,
  covered: readonly ResolvedPlanting[],
  day: ForecastDay,
): readonly FrostCard[] {
  const needing = covered.filter(
    (item) => needsFrostCover(context, item) && frostReaches(context, item, day),
  );
  const carried = needing.filter((item) => isCarriedIn(context, item));
  const staying = needing.filter((item) => !isCarriedIn(context, item));
  return [
    ...coverCardFor(context, staying, {
      ruleId: 'frost.protect.cover',
      templateId: frostTemplateFor(context),
      variant: '',
    }),
    ...coverCardFor(context, carried, {
      ruleId: 'frost.protect.bring_in',
      templateId: 'frost.protect.bring_in',
      variant: ':bring_in',
    }),
  ];
}

function coverCardFor(
  context: GenerationContext,
  plants: readonly ResolvedPlanting[],
  card: Pick<FrostCard, 'ruleId' | 'templateId' | 'variant'>,
): readonly FrostCard[] {
  const speaker = frostSpeakerIn(context, plants);
  if (speaker === null) return [];
  const names = new Set(plants.map(({ crop }) => crop.common_name.toLowerCase()));
  return [{ ...card, item: speaker, named: { plant_name: namePhrase([...names]) } }];
}

function frostCardsFor(
  context: GenerationContext,
  frost: FrostGroup,
  night: FrostNight,
): { readonly picking: readonly ResolvedPlanting[]; readonly cards: readonly FrostCard[] } {
  const picking = pickedBeforeTheFrost(context, frost.group, night.day.date);
  const covered =
    night.band === 'high' ? frost.group.filter((item) => !picking.includes(item)) : frost.group;
  return { picking, cards: coverCards(context, covered, night.day) };
}

function toleratesFrostAtStage(crop: CropRecord, planting: Planting): boolean {
  const tolerance = frostToleranceAtStage(crop, planting);
  return tolerance === 'very_hardy' || tolerance === 'hardy';
}

function frostToleranceAtStage(crop: CropRecord, planting: Planting): FrostTolerance {
  const stage = stageFor(crop, planting.current_stage_key);
  return stage?.frost_tolerance_at_stage ?? crop.suitability.frost_tolerance;
}

function nightsUntil(context: GenerationContext, day: ForecastDay): number {
  return daysAhead(context, day.date);
}

function daysAhead(context: GenerationContext, date: string): number {
  return differenceInDays(passDay(context), parseIsoDate(date));
}

const NO_FROST_WINDOW_LEFT = null;

function frostWindow(start: Date, frostNight: Date): BandedWindow | null {
  const end = addDays(frostNight, 1);
  const hours = (end.getTime() - start.getTime()) / MILLISECONDS_PER_HOUR;
  if (hours <= 0) return NO_FROST_WINDOW_LEFT;
  return { start, end, clamped: hours < WINDOW_BOUNDS_BY_FAMILY['frost.protect'].minHours };
}

function pushFrostProtect(builder: Builder, frost: FrostGroup, day: FrostAnsweredDay): boolean {
  const { context } = builder;
  const item = frost.speaker;
  const band = day.frost_band === 'high' ? 'high' : 'elevated';
  const lookahead = FROST_BAND_LOOKAHEAD_DAYS[band];
  const frostNight = parseIsoDate(day.date);
  const nightsAway = nightsUntil(context, day);
  if (nightsAway > lookahead) {
    hold(
      builder,
      'frost.protect',
      item,
      `frost is ${String(Math.round(day.frost_probability * 100))} percent likely on ${day.date}, which is ${String(nightsAway)} days out and beyond the ${String(lookahead)} day lookahead for the ${band} band`,
      { aboutDay: day.date },
    );
    return false;
  }

  const bounds = frostWindow(passDay(context), frostNight);
  if (bounds === NO_FROST_WINDOW_LEFT) {
    hold(
      builder,
      'frost.protect',
      item,
      `frost is ${String(Math.round(day.frost_probability * 100))} percent likely on ${day.date}, which is behind ${context.today}, the day this pass is standing on, so that night is already over`,
      { aboutDay: day.date },
    );
    return false;
  }

  return pushFrostCards(builder, frost, { day, band, nightsAway, bounds });
}

interface FrostNight {
  readonly day: FrostAnsweredDay;
  readonly band: 'high' | 'elevated';
  readonly nightsAway: number;
  readonly bounds: BandedWindow;
}

function pushFrostCards(builder: Builder, frost: FrostGroup, night: FrostNight): boolean {
  const { picking, cards } = frostCardsFor(builder.context, frost, night);
  for (const card of cards) pushFrostCard(builder, card, night);
  if (picking.length > 0) {
    const held = frost.lastPickings.get(night.day.date);
    if (held === undefined)
      frost.lastPickings.set(night.day.date, { night, picking: [...picking] });
    else held.picking.push(...picking);
  }
  return cards.length > 0 || picking.length > 0;
}

function pushFrostCard(builder: Builder, card: FrostCard, night: FrostNight): void {
  const { context } = builder;
  const { crop, planting } = card.item;
  const { day, band, bounds } = night;
  push(
    builder,
    {
      planting_id: planting.id,
      family: 'frost.protect',
      rule_id: card.ruleId,
      template_id: card.templateId,
      slot_values: {
        container_label: containerLabel(context, planting.container_id),
        ...card.named,
        frost_night: frostNightPhrase(night.nightsAway, parseIsoDate(day.date)),
        frost_probability_percent: Math.round(day.frost_probability * 100),
        temperature_min: day.temperature_min_c,
      },
      urgency: FROST_URGENCY_BY_BAND[band],
      weather_dependent: true,
      window_start: bounds.start,
      window_end: bounds.end,
      window_clamped_to_band: bounds.clamped,
      justification: {
        crop_fields: [`stages.${planting.current_stage_key}.frost_tolerance_at_stage`],
        crop_version: crop.version,
        weather_rows: [weatherRowKey(context, day.date)],
        observations: [],
        precondition: `frost probability on ${day.date} stays at or above the ${band} band`,
      },
    },
    card.variant,
  );
}

function heatAtRisk(context: GenerationContext, item: ResolvedPlanting): CropHeat | null {
  if (!standsInTheForecast(context, item)) return null;
  const { heat } = item.crop;
  if (heat === null) return null;
  return heat.stages_at_risk.includes(item.planting.current_stage_key) ? heat : null;
}

interface HeatSpeaker {
  readonly item: ResolvedPlanting;
  readonly heat: CropHeat;
  readonly run: HeatRun;
}

function heatSpeakerOf(
  context: GenerationContext,
  crop: readonly ResolvedPlanting[],
): HeatSpeaker | null {
  for (const item of crop) {
    const heat = heatAtRisk(context, item);
    if (heat === null) continue;
    const run = firstHeatRun(context.forecast.days, heat);
    return run === null ? null : { item, heat, run };
  }
  return null;
}

function heatSpeakersIn(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): readonly HeatSpeaker[] {
  return groupedBy(group, cropInContainerKey)
    .map((crop) => heatSpeakerOf(context, crop))
    .filter((speaker) => speaker !== null);
}

function ruleHeatProtect(builder: Builder, items: readonly ResolvedPlanting[]): void {
  for (const group of groupedBy(items, containerKey)) {
    const speakers = heatSpeakersIn(builder.context, group);
    const [first, ...rest] = speakers;
    if (first === undefined) continue;
    const spell = rest.reduce(
      (earliest, one) => (one.run.startsOn < earliest.run.startsOn ? one : earliest),
      first,
    );
    const covered = speakers.filter(
      (one) => one.run.startsOn >= spell.run.startsOn && one.run.startsOn <= spell.run.endsOn,
    );
    heatSpellOver(builder, { spell, covered, group });
  }
}

function shadeAlreadyUp(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): HoldWords | null {
  const until = shadeStandingUntil(group.map((item) => item.planting));
  if (until === null) return null;
  if (until < context.today) return null;
  return {
    reason: `the shade over these plants is already up until ${until}`,
    said: 'the shade over these plants is already up',
  };
}

interface HeatSpell {
  readonly spell: HeatSpeaker;
  readonly covered: readonly HeatSpeaker[];
  readonly group: readonly ResolvedPlanting[];
}

function heatSpellOver(builder: Builder, heat: HeatSpell): void {
  const { spell, group } = heat;
  const standing = shadeAlreadyUp(builder.context, group);
  if (standing !== null) {
    hold(builder, 'heat.protect', spell.item, standing.reason, { said: standing.said });
    return;
  }
  offerHeatProtect(builder, heat);
}

function offerHeatProtect(builder: Builder, heat: HeatSpell): void {
  const { context } = builder;
  const { spell } = heat;
  const { run } = spell;
  const daysAway = daysAhead(context, run.startsOn);
  if (daysAway > HEAT_RUN_LOOKAHEAD_DAYS) {
    hold(
      builder,
      'heat.protect',
      spell.item,
      `a run of ${String(run.days)} days at or above ${stated(context, spell.heat.day_max_temp_c.min, 'C')} starts on ${run.startsOn}, which is ${String(daysAway)} days out and beyond the ${String(HEAT_RUN_LOOKAHEAD_DAYS)} day lookahead`,
      {
        said: 'the hot spell is too far off to put shade up yet',
      },
    );
    return;
  }
  pushHeatProtect(builder, heat);
}

function shadeDays(context: GenerationContext, run: HeatRun): number {
  return Math.max(1, daysAhead(context, run.lastHotDay) + 1);
}

const MIXED_HEAT_TEMPLATE = 'heat.protect.mixed';

function heatSlotValues(context: GenerationContext, heat: HeatSpell): Record<string, SlotValue> {
  const { spell, covered } = heat;
  const { run } = spell;
  const names = new Set(covered.map(({ item }) => item.crop.common_name.toLowerCase()));
  const relief = new Set(covered.flatMap(({ heat: one }) => one.relief));
  return {
    ...(names.size === 1
      ? { plant_name: [...names].join('') }
      : { plant_names: namePhrase([...names]) }),
    container_label: containerLabel(context, spell.item.planting.container_id),
    run_days: run.days,
    peak_temperature: run.peakTemperatureC,
    onset_temperature: spell.heat.day_max_temp_c.min,
    relief_steps: heatReliefSteps([...relief]),
  };
}

function heatTemplateFor(heat: HeatSpell): string {
  const responses = new Set(heat.covered.map(({ heat: one }) => one.response));
  if (heat.covered.length === 1 && responses.size === 1) {
    return HEAT_TEMPLATE_BY_RESPONSE[heat.spell.heat.response];
  }
  return MIXED_HEAT_TEMPLATE;
}

function pushHeatProtect(builder: Builder, heat: HeatSpell): void {
  const { context } = builder;
  const { spell } = heat;
  const { run } = spell;
  const { crop, planting } = spell.item;
  const daysAway = daysAhead(context, run.startsOn);
  const bounds = windowFor('heat.protect', passDay(context), shadeDays(context, run));

  push(builder, {
    planting_id: planting.id,
    family: 'heat.protect',
    rule_id: 'heat.protect.run',
    template_id: heatTemplateFor(heat),
    slot_values: heatSlotValues(context, heat),
    urgency:
      daysAway <= HEAT_INTERRUPT_LEAD_DAYS ? HEAT_URGENCY_IMMINENT : HEAT_URGENCY_APPROACHING,
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['heat.day_max_temp_c', 'heat.response', 'heat.relief'],
      crop_version: crop.version,
      weather_rows: runDays(context, run).map((date) => weatherRowKey(context, date)),
      observations: [],
      precondition: `the forecast still holds ${String(run.days)} days at or above ${stated(context, spell.heat.day_max_temp_c.min, 'C')} from ${run.startsOn}`,
    },
  });
}

function runDays(context: GenerationContext, run: HeatRun): readonly string[] {
  return context.forecast.days.spanning(run.startsOn, run.endsOn).datesHeld;
}

function activeGreenhouseOf(
  context: GenerationContext,
  planting: ResolvedPlanting['planting'],
): GreenhouseProfile | null {
  return planting.status === 'active' ? greenhouseProfileOf(context.space) : null;
}

function conditionTargetFor(
  builder: Builder,
  item: ResolvedPlanting,
): GreenhouseTarget | undefined {
  const { crop, planting } = item;
  const profile = activeGreenhouseOf(builder.context, planting);
  if (profile === null) return undefined;
  if (!hasReadableThermometer(profile)) {
    hold(
      builder,
      'greenhouse.condition',
      item,
      'the greenhouse has no thermometer, so a temperature to hold it to is one the gardener cannot check',
    );
    return undefined;
  }
  const target = greenhouseTargetFor(crop, planting.current_stage_key);
  if (target === undefined) {
    hold(
      builder,
      'greenhouse.condition',
      item,
      `no curated greenhouse target for the ${planting.current_stage_key} stage, so the engine has no number to state`,
    );
  }
  return target;
}

const UNTIMED_STAGE_DAYS = 14;

function stageDaysOf(crop: CropRecord, stageKey: string): number {
  return stageFor(crop, stageKey)?.typical_duration_days?.max ?? UNTIMED_STAGE_DAYS;
}

function doneAndStillStanding(
  context: GenerationContext,
  plantingId: string,
  templateId: string,
  slotValues: Readonly<Record<string, SlotValue>>,
): boolean {
  return (context.completedInWindow ?? []).some(
    (task) =>
      task.planting_id === plantingId &&
      task.template_id === templateId &&
      lastUsableDate(task) >= context.today &&
      Object.entries(slotValues).every(([key, value]) => task.slot_values[key] === value),
  );
}

function ruleGreenhouseCondition(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const target = conditionTargetFor(builder, item);
  if (target === undefined) return;
  const unheated = isUnheated(context.space);
  const templateId = unheated
    ? 'greenhouse.condition.vent_above'
    : 'greenhouse.condition.hold_band';
  const slotValues: Record<string, SlotValue> = unheated
    ? { day_temp_max: target.air_temp_day_c.max }
    : {
        plant_name: crop.common_name.toLowerCase(),
        day_temp_min: target.air_temp_day_c.min,
        day_temp_max: target.air_temp_day_c.max,
        night_temp_min: target.air_temp_night_c.min,
        night_temp_max: target.air_temp_night_c.max,
        damage_temp_min: target.damage_temp_min_c,
      };
  if (doneAndStillStanding(context, planting.id, templateId, slotValues)) return;
  const stageDays = stageDaysOf(crop, planting.current_stage_key);
  const bounds = windowFor('greenhouse.condition', passDay(context), stageDays);

  push(builder, {
    planting_id: planting.id,
    family: 'greenhouse.condition',
    rule_id: 'greenhouse.condition.hold_band',
    template_id: templateId,
    slot_values: slotValues,
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`greenhouse.targets.${planting.current_stage_key}`],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `the planting is still at the ${planting.current_stage_key} stage`,
    },
  });
}

function harvestWindow(crop: CropRecord): { days: number; citable: boolean } {
  // No source publishes a home-garden picking period in days, so this figure is a curator estimate.
  const citable = fieldConfidence(crop.harvest, 'harvest_window_days') !== 'low';
  const floorDays = WINDOW_BOUNDS_BY_FAMILY.harvest.minHours / HOURS_PER_DAY;
  return { days: citable ? crop.harvest.harvest_window_days.min : floorDays, citable };
}

function ripenessSlots(crop: CropRecord): Record<string, SlotValue> {
  return {
    ripeness_cue: firstRipenessCue(crop),
    ripeness_detail: ripenessDetail(crop),
  };
}

function onAnOpenHarvestCard(context: GenerationContext, item: ResolvedPlanting): boolean {
  return context.openTasks.some(
    (task) =>
      familyOf(task.template_id) === 'harvest' &&
      lastUsableDate(task) >= context.today &&
      plantingIdsWateredBy(task).includes(item.planting.id),
  );
}

const HARVEST_NAMES_MAX_CHARS = HEADLINE_MAX_CHARS - 'Harvest the '.length;

function harvestNames(crops: readonly CropRecord[]): string {
  const names = crops.map((crop) => crop.common_name.toLowerCase());
  for (let shown = names.length; shown > 0; shown -= 1) {
    const rest = names.length - shown;
    const phrase =
      rest === 0
        ? namePhrase(names)
        : `${names.slice(0, shown).join(', ')} and ${String(rest)} more`;
    if (phrase.length <= HARVEST_NAMES_MAX_CHARS) return phrase;
  }
  return `${String(names.length)} crops`;
}

function harvestDetails(crops: readonly CropRecord[]): string {
  return crops.map((crop) => `${crop.common_name}: ${firstRipenessCue(crop)}`).join('\n');
}

function pushHarvestRound(builder: Builder, ready: readonly ResolvedPlanting[]): void {
  const { context } = builder;
  const [first] = ready;
  if (first === undefined) return;
  const crops = [...new Map(ready.map(({ crop }) => [crop.slug, crop])).values()];
  const windows = crops.map(harvestWindow);
  const bounds = windowFor('harvest', passDay(context), Math.min(...windows.map((w) => w.days)));
  push(builder, {
    planting_id: first.planting.id,
    family: 'harvest',
    rule_id: HARVEST_ROUND_TEMPLATE,
    template_id: HARVEST_ROUND_TEMPLATE,
    slot_values: {
      plant_names: harvestNames(crops),
      [PLANTING_IDS_SLOT]: ready.map(({ planting }) => planting.id).join(','),
      ripeness_details: harvestDetails(crops),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        'harvest.ripeness_cues',
        'harvest.harvest_method',
        ...(windows.every((w) => w.citable) ? ['harvest.harvest_window_days'] : []),
      ],
      crop_version: first.crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the crops are at a usable size',
    },
  });
}

function pushHarvestOf(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const window = harvestWindow(crop);
  const bounds = windowFor('harvest', passDay(context), window.days);
  const template = HARVEST_TEMPLATE_BY_CATEGORY[crop.crop_category] ?? DEFAULT_HARVEST_TEMPLATE;
  push(builder, {
    planting_id: planting.id,
    family: 'harvest',
    rule_id: template,
    template_id: template,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...ripenessSlots(crop),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        'harvest.ripeness_cues',
        'harvest.harvest_method',
        ...(window.citable ? ['harvest.harvest_window_days'] : []),
      ],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the crop is at a usable size',
    },
  });
}

// How often a space is picked, and which crops join a round early: decisions/0062.
const HARVEST_LOOKAHEAD_DAYS = 3;

function readyWithinTheLookahead(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { crop, planting } = item;
  if (planting.status !== 'active' || harvestTakesTheWholePlant(crop)) return false;
  const later = formatIsoDate(addDays(parseIsoDate(context.today), HARVEST_LOOKAHEAD_DAYS));
  const standing = standingOn(crop, planting, later);
  const stage = stageFor(crop, standing.stageKey);
  if (stage?.actions.includes('harvest') === true) return true;
  const next = crop.stages[crop.stages.findIndex((held) => held === stage) + 1];
  const shortest = stage?.typical_duration_days?.min;
  if (next?.actions.includes('harvest') !== true || shortest === undefined) return false;
  const ripeOn = formatIsoDate(addDays(parseIsoDate(standing.enteredOn), shortest));
  return context.today < ripeOn && ripeOn <= later;
}

function harvestedLately(context: GenerationContext): boolean {
  const since = formatIsoDate(addDays(parseIsoDate(context.today), -HARVEST_LOOKAHEAD_DAYS));
  return (context.cardsThisWeek ?? []).some(
    (task) => familyOf(task.template_id) === 'harvest' && formatIsoDate(task.window_start) > since,
  );
}

function ruleHarvest(builder: Builder, items: readonly ResolvedPlanting[]): void {
  if (harvestedLately(builder.context)) return;
  const open = items.filter((item) => !onAnOpenHarvestCard(builder.context, item));
  const ready = open.filter(
    ({ crop, planting }) => stageWanting(crop, planting, 'harvest') !== null,
  );
  const [only, ...others] = ready;
  if (only === undefined) return;
  const soon = open.filter(
    (item) => !ready.includes(item) && readyWithinTheLookahead(builder.context, item),
  );
  if (others.length === 0 && soon.length === 0) pushHarvestOf(builder, only);
  else pushHarvestRound(builder, [...ready, ...soon]);
}

function supplyLabel(need: SupplyNeed): string {
  switch (need.supply) {
    case 'seed':
      return 'seed';
    case 'plant':
      return 'plants';
    case 'support':
      return need.supportKind;
    case 'growing_medium':
      return GROWING_MEDIUM_NAMES[need.medium];
    default:
      return assertNever(need, 'supply need');
  }
}

interface AcquisitionCopy {
  readonly templateId: string;
  readonly slots: Record<string, SlotValue>;
  readonly cropFields: readonly string[];
  readonly precondition: string;
}

const SOWING_OPEN_TEMPLATES: Readonly<
  Record<'seed' | 'growing_medium', { readonly dated: string; readonly anyDay: string }>
> = {
  seed: { dated: 'acquire.seed.sowing_open', anyDay: 'acquire.seed.sowing_open_indoors' },
  growing_medium: {
    dated: 'acquire.growing_medium.sowing_open',
    anyDay: 'acquire.growing_medium.sowing_open_indoors',
  },
};

function sowingOpenTemplate(supply: 'seed' | 'growing_medium', place: GardenSpace): string {
  const templates = SOWING_OPEN_TEMPLATES[supply];
  return keepsAnOutdoorSeason(place) ? templates.dated : templates.anyDay;
}

type NeedFor<Supply extends SupplyNeed['supply']> = Extract<
  SupplyNeed,
  { readonly supply: Supply }
>;

interface AcquisitionTerms {
  readonly plantName: string;
  readonly neededBy: string;
  readonly whileTheJobStands: boolean;
  readonly place: GardenSpace;
}

function acquisitionCopy(
  need: SupplyNeed,
  dates: AcquisitionDates,
  place: GardenSpace,
): AcquisitionCopy {
  const terms: AcquisitionTerms = {
    plantName: need.item.crop.common_name.toLowerCase(),
    neededBy: formatIsoDate(dates.inHandBy),
    whileTheJobStands: dates.whileTheJobStands,
    place,
  };
  if (need.supply === 'seed') return seedCopy(need, terms);
  if (need.supply === 'plant') return plantCopy(need, terms);
  if (need.supply === 'support') return supportCopy(need, terms);
  return growingMediumCopy(need, terms);
}

function seedCopy(need: NeedFor<'seed'>, terms: AcquisitionTerms): AcquisitionCopy {
  const { plantName, neededBy, whileTheJobStands, place } = terms;
  return {
    templateId: whileTheJobStands ? sowingOpenTemplate('seed', place) : 'acquire.seed',
    slots: { plant_name: plantName, plant_count: need.plantCount, needed_by: neededBy },
    cropFields: ['sowing.propagation_methods', need.citedField],
    precondition: `the ${plantName} is still planned rather than sown, and nobody has said the seed is already here`,
  };
}

function plantCopy(need: NeedFor<'plant'>, terms: AcquisitionTerms): AcquisitionCopy {
  return {
    ...boughtPlantCopy(need, terms.whileTheJobStands, terms.neededBy),
    precondition: `the ${terms.plantName} is still planned, and nobody has said the plants are already here`,
  };
}

const SHARED_SUPPORTS: readonly SupportRequired[] = ['trellis', 'netting', 'wires'];

function supportCopy(need: NeedFor<'support'>, terms: AcquisitionTerms): AcquisitionCopy {
  const { plantName } = terms;
  return {
    templateId: SHARED_SUPPORTS.includes(need.supportKind)
      ? 'acquire.support.shared'
      : 'acquire.support',
    slots: {
      plant_name: plantName,
      support_kind: need.supportKind,
      plant_count: need.plantCount,
      needed_by: terms.neededBy,
    },
    cropFields: ['suitability.support_required', need.citedField],
    precondition: `the ${plantName} is not in the ground yet, and nobody has said the ${need.supportKind} is already here`,
  };
}

function growingMediumCopy(
  need: NeedFor<'growing_medium'>,
  terms: AcquisitionTerms,
): AcquisitionCopy {
  return {
    templateId: terms.whileTheJobStands
      ? sowingOpenTemplate('growing_medium', terms.place)
      : 'acquire.growing_medium',
    slots: {
      plant_name: terms.plantName,
      medium_name: supplyLabel(need),
      medium_volume: need.litres,
      container_label: need.containerLabel,
      container_name: need.containerName,
      needed_by: terms.neededBy,
    },
    cropFields: ['medium.media', need.citedField],
    precondition: `${need.containerLabel} still records no fill against it`,
  };
}

function plantTemplateFor(need: NeedFor<'plant'>, whileTheJobStands: boolean): string {
  const stem = need.standsInFor === null ? 'acquire.plant' : 'acquire.plant.sowing_closed';
  return whileTheJobStands ? `${stem}.run_open` : stem;
}

function boughtPlantCopy(
  need: NeedFor<'plant'>,
  whileTheJobStands: boolean,
  neededBy: string,
): Omit<AcquisitionCopy, 'precondition'> {
  const plant_name = need.item.crop.common_name.toLowerCase();
  const standing = need.standsInFor === null ? {} : standsInForSlot(need.standsInFor);
  if (need.hardeningDays === null) {
    return {
      templateId: 'acquire.plant.indoors',
      slots: { plant_name, plant_count: need.plantCount, ...standing },
      cropFields: ['sowing.propagation_methods'],
    };
  }
  return {
    templateId: plantTemplateFor(need, whileTheJobStands),
    slots: {
      plant_name,
      plant_count: need.plantCount,
      needed_by: neededBy,
      hardening_days: need.hardeningDays,
      ...standing,
    },
    cropFields: ['sowing.propagation_methods', need.citedField],
  };
}

function hardeningDaysOf(need: SupplyNeed): number | null {
  return need.supply === 'plant' ? need.hardeningDays : null;
}

function acquisitionIsOverReason(need: SupplyNeed, dates: AcquisitionDates, label: string): string {
  const by = formatIsoDate(dates.inHandBy);
  const hardeningDays = hardeningDaysOf(need);
  if (hardeningDays !== null && dates.whileTheJobStands) {
    return `the ${label} had to be here by ${by} for the ${String(hardeningDays)} days outside to finish before the season ends`;
  }
  if (dates.whileTheJobStands) {
    return `the job the ${label} was for closed on ${by}, so there is nothing left this year for it to be spent on`;
  }
  return `the ${label} had to be here by ${by}, which has already passed`;
}

function boughtTooLate(builder: Builder, need: SupplyNeed): boolean {
  if (heldForGoodFrom(builder.context, need.item) === null) return false;
  hold(builder, 'acquire', need.item, 'the plant is too late to crop this year');
  return true;
}

function heldByColdNights(builder: Builder, need: SupplyNeed): boolean {
  if (need.supply !== 'plant' || !isUnheated(builder.context.space)) return false;
  const cold = coldNightHold(builder.context, need.item.crop, need.item.planting);
  if (cold === null) return false;
  hold(builder, 'acquire', need.item, cold);
  return true;
}

function forecastRun(context: GenerationContext, days: number): (ForecastDay | undefined)[] {
  const run: (ForecastDay | undefined)[] = [];
  let day = todaysForecast(context);
  for (let at = 0; at < days; at += 1) {
    run.push(day);
    day = day === undefined ? undefined : context.forecast.days.dayAfter(day.date);
  }
  return run;
}

function heatHoldsEachDay(context: GenerationContext, limit: number, daysLeft: number): boolean {
  const run = forecastRun(context, daysLeft + 1 + HEAT_RUN_LOOKAHEAD_DAYS);
  for (let from = 0; from <= daysLeft; from += 1) {
    const ahead = run.slice(from, from + HEAT_RUN_LOOKAHEAD_DAYS + 1);
    if (!ahead.some((day) => day !== undefined && day.temperature_max_c >= limit)) return false;
  }
  return true;
}

function sowingDaysLeft(context: GenerationContext, item: ResolvedPlanting): number | null {
  const weeks = item.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) return null;
  const window = directSowWindowFor(context, item, weeks);
  if (window === null) return null;
  const left = differenceInDays(passDay(context), window.closes);
  return left < FORECAST_HORIZON_DAYS ? left : null;
}

function heatOutlastsTheWindow(context: GenerationContext, item: ResolvedPlanting): boolean {
  const limit = item.crop.sowing.soil_temp_germination_max_c;
  const daysLeft = sowingDaysLeft(context, item);
  return limit !== undefined && daysLeft !== null && heatHoldsEachDay(context, limit, daysLeft);
}

function seedsADirectSowing(context: GenerationContext, need: SupplyNeed): boolean {
  return (
    need.supply === 'seed' &&
    differenceInDays(passDay(context), need.neededOn) <= 0 &&
    wantsDirectSowing(context, need.item)
  );
}

function heldByHeatOnTheSowing(builder: Builder, need: SupplyNeed): boolean {
  const { context } = builder;
  if (!seedsADirectSowing(context, need)) return false;
  const heat = sowingHeatHold(context, need.item.crop);
  if (heat === null || !heatOutlastsTheWindow(context, need.item)) return false;
  hold(
    builder,
    'acquire',
    need.item,
    `${heat.reason}, and the heat holds every day left in the sowing window`,
  );
  return true;
}

function acquireIsHeldBack(
  builder: Builder,
  need: SupplyNeed,
  dates: AcquisitionDates,
  label: string,
): boolean {
  return (
    acquireIsHeld(builder, need, dates, label) ||
    heldByColdNights(builder, need) ||
    heldByHeatOnTheSowing(builder, need) ||
    boughtTooLate(builder, need)
  );
}

function acquireIsHeld(
  builder: Builder,
  need: SupplyNeed,
  dates: AcquisitionDates,
  label: string,
): boolean {
  const { context } = builder;
  const late = need.supply === 'plant' ? latePlantsOf(context, need.item) : null;
  if (late !== null) {
    hold(builder, 'acquire', need.item, tooLateWords(late.reason, late.plantOut), {
      note: late.reason,
    });
    return true;
  }
  if (!lastDayHasPassed(dates.inHandBy, passDay(context))) return false;
  hold(builder, 'acquire', need.item, acquisitionIsOverReason(need, dates, label));
  return true;
}

function acquireTemplateFor(templateId: string, bounds: BandedWindow, inHandBy: Date): string {
  const lastDay = lastDayTemplateOf(templateId);
  if (lastDay === null) return templateId;
  return bounds.end.getTime() < endOfLastDay(inHandBy).getTime() ? templateId : lastDay;
}

function openUnanswered(context: GenerationContext, plantingId: string): readonly Task[] {
  return context.openTasks.filter(
    (task) =>
      task.planting_id === plantingId &&
      !context.answered.has(task.id) &&
      lastUsableDate(task) >= context.today,
  );
}

function openSowingLastDay(context: GenerationContext, need: SupplyNeed): Date | null {
  if (need.supply !== 'seed' && need.supply !== 'growing_medium') return null;
  const sowing = openUnanswered(context, need.item.planting.id).find(
    (task) => familyOf(task.template_id) === need.sowing,
  );
  return sowing === undefined ? null : parseIsoDate(lastUsableDate(sowing));
}

function datedBySowingOnTheList(context: GenerationContext, need: SupplyNeed): AcquisitionDates {
  const dates = acquisitionDates(need, passDay(context));
  if (!dates.whileTheJobStands) return dates;
  const lastDay = openSowingLastDay(context, need);
  return lastDay === null ? dates : { ...dates, inHandBy: lastDay };
}

const DATED_BY_THE_SOWING = new Set(
  Object.values(SOWING_OPEN_TEMPLATES).flatMap(({ dated }) => [
    dated,
    lastDayTemplateOf(dated) ?? dated,
  ]),
);

function endingWithItsSupply(
  context: GenerationContext,
  plantingId: string,
  bounds: BandedWindow,
): BandedWindow {
  const supplyCard = openUnanswered(context, plantingId).find((task) =>
    DATED_BY_THE_SOWING.has(task.template_id),
  );
  if (supplyCard === undefined) return bounds;
  const end = endOfLastDay(parseIsoDate(lastUsableDate(supplyCard)));
  if (end.getTime() >= bounds.end.getTime() || end.getTime() <= bounds.start.getTime()) {
    return bounds;
  }
  return { start: bounds.start, end, clamped: true };
}

function pushAcquire(builder: Builder, need: SupplyNeed): void {
  const { context } = builder;
  const dates = datedBySowingOnTheList(context, need);
  const { opens, inHandBy } = dates;
  const label = supplyLabel(need);

  if (differenceInDays(passDay(context), opens) > 0) {
    const reason = `the ${label} is not needed until ${formatIsoDate(need.neededOn)}, and the list for it opens ${String(ACQUISITION_LEAD_DAYS)} days before that on ${formatIsoDate(opens)}`;
    hold(builder, 'acquire', need.item, reason, {
      note: { kind: 'list_opens', opens_on: formatIsoDate(opens) },
    });
    return;
  }
  if (acquireIsHeldBack(builder, need, dates, label)) return;

  const day = passDay(context);
  const start = day.getTime() > opens.getTime() ? day : opens;
  const copy = acquisitionCopy(need, dates, context.space);
  const bounds = windowWithinBand(
    'acquire',
    start,
    differenceInDays(start, inHandBy) + 1,
    inHandBy,
  );

  push(
    builder,
    {
      planting_id: need.item.planting.id,
      family: 'acquire',
      rule_id: acquireRuleId(need.supply),
      template_id: acquireTemplateFor(copy.templateId, bounds, inHandBy),
      slot_values: copy.slots,
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      window_clamped_to_band: bounds.clamped,
      justification: {
        crop_fields: copy.cropFields,
        crop_version: need.item.crop.version,
        weather_rows: [],
        observations: [],
        precondition: copy.precondition,
      },
    },
    `.${need.supply}`,
  );
}

function ruleAcquire(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const { context } = builder;
  const cropsThisYear = cropsThisYearIn(context);
  const needs = withFallbackPlants(
    context,
    items,
    collectSupplyNeeds(context, items, cropsThisYear),
    cropsThisYear,
  );
  for (const need of needs) {
    pushAcquire(builder, need);
  }
}

function ruleWaterGreenhouse(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  if (context.space.exposure !== 'greenhouse') return;
  const stage = stageWanting(crop, planting, 'water');
  if (stage === null) return;

  const facts = waterFacts(context, crop, stage, planting);
  if (facts === null) return;

  const held = wateredRecentlyHold(context, 'water.greenhouse', crop, planting, facts);
  if (held !== null) {
    holdWatering(builder, 'water.greenhouse', item, facts, held);
    return;
  }
  giveWater(builder, item, 'water.greenhouse', facts);
}

function pushWaterGreenhouse(builder: Builder, item: ResolvedPlanting, facts: WaterFacts): void {
  const { context } = builder;
  const { crop, planting } = item;
  const bounds = windowFor('water.greenhouse', passDay(context), 1);
  const depth = Number(facts.needOverCadence.toFixed(1));
  const templateId = growsInAPlanter(context, planting)
    ? 'water.greenhouse.planter'
    : 'water.greenhouse.under_cover';

  push(builder, {
    planting_id: planting.id,
    family: 'water.greenhouse',
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_name: crop.common_name.toLowerCase(),
      container_label: containerLabel(context, planting.container_id),
      ...(templateId === 'water.greenhouse.planter'
        ? {}
        : { water_depth: depth, water_per_area: depth }),
    },
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [...facts.figureFields],
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: `nothing outside reaches this planting, so the ${stated(context, facts.needOverCadence, 'mm')} it wants over ${String(facts.cadence)} days has to be given`,
    },
  });
}

function ventCeilings(items: readonly ResolvedPlanting[]): VentCeiling[] {
  const ceilings: VentCeiling[] = [];
  for (const { crop, planting } of items) {
    if (planting.status !== 'active') continue;
    const target = greenhouseTargetFor(crop, planting.current_stage_key);
    if (target !== undefined) ceilings.push({ crop, target });
  }
  return ceilings;
}

function ventHold(context: GenerationContext, day: ForecastDay, ceiling: number): string | null {
  const sun = brightness(day);
  if (sun === 'unknown')
    return `the forecast for ${day.date} does not say how much sun it will carry`;
  if (sun === 'dull')
    return `${day.date} is not forecast to carry enough sun to heat a closed house`;
  if (!callsForVenting(day, ceiling)) {
    return `the outdoor high on ${day.date} is ${stated(context, day.temperature_max_c, 'C')}, which is not a hot enough day to carry a closed house up to the ${stated(context, ceiling, 'C')} this crop is held under`;
  }
  return null;
}

function openVentCards(context: GenerationContext, day: ForecastDay): readonly Task[] {
  return context.openTasks.filter(
    (task) => familyOf(task.template_id) === 'greenhouse.vent' && lastUsableDate(task) >= day.date,
  );
}

function anOpenVentSpellCarriesOn(
  context: GenerationContext,
  day: ForecastDay,
  ceiling: number,
): boolean {
  return openVentCards(context, day).some((task) => {
    if (brightness(day) === 'unknown') return true;
    return [...context.forecast.days.narrowedTo(day.date, lastUsableDate(task)).inDateOrder()].some(
      (one) => callsForVenting(one, ceiling),
    );
  });
}

function ventSpeaker(
  context: GenerationContext,
  items: readonly ResolvedPlanting[],
  day: ForecastDay,
  lowest: VentCeiling,
): ResolvedPlanting | undefined {
  const open = new Set(openVentCards(context, day).map((task) => task.planting_id));
  return (
    items.find((entry) => entry.planting.status === 'active' && open.has(entry.planting.id)) ??
    items.find((entry) => entry.crop.slug === lowest.crop.slug) ??
    items[0]
  );
}

function ruleGreenhouseVent(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const { context } = builder;
  const profile = greenhouseProfileOf(context.space);
  if (profile === null || !ventingIsManual(profile)) return;
  const today = todaysForecast(context);
  if (today === undefined) return;

  const lowest = firstToSuffer(ventCeilings(items));
  if (lowest === null) return;
  pushOrHoldVent(builder, items, profile, { day: today, lowest });
}

interface VentDecision {
  readonly day: ForecastDay;
  readonly lowest: VentCeiling;
}

function ventTemplateFor(profile: GreenhouseProfile, spellDays: number): string {
  const span = spellDays > 1 ? 'greenhouse.vent.hot_spell' : 'greenhouse.vent.hot_day';
  return hasReadableThermometer(profile) ? span : `${span}_unread`;
}

function pushOrHoldVent(
  builder: Builder,
  items: readonly ResolvedPlanting[],
  profile: GreenhouseProfile,
  decision: VentDecision,
): void {
  const { context } = builder;
  const { day, lowest } = decision;
  const ceiling = lowest.target.ventilation_trigger_temp_c;
  const speaker = ventSpeaker(context, items, day, lowest);
  if (speaker === undefined) return;

  const reason = ventHold(context, day, ceiling);
  if (reason !== null && !anOpenVentSpellCarriesOn(context, day, ceiling)) {
    hold(builder, 'greenhouse.vent', speaker, reason);
    return;
  }

  const last = lastDayOfTheVentingSpell(context.forecast.days, day, ceiling);
  const spell = context.forecast.days.spanning(day.date, last.date).datesHeld;
  const hottest = Math.max(
    ...[...context.forecast.days.narrowedTo(day.date, last.date).inDateOrder()].map(
      (one) => one.temperature_max_c,
    ),
  );
  const bounds = windowWithinBand(
    'greenhouse.vent',
    passDay(context),
    spell.length,
    parseIsoDate(last.date),
  );
  push(builder, {
    planting_id: speaker.planting.id,
    family: 'greenhouse.vent',
    rule_id: 'greenhouse.vent.hot_spell',
    template_id: ventTemplateFor(profile, spell.length),
    slot_values: {
      plant_name: lowest.crop.common_name.toLowerCase(),
      outdoor_max: hottest,
      crop_ceiling: ceiling,
    },
    weather_dependent: true,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [`greenhouse.targets.${lowest.target.stage_key}`],
      crop_version: lowest.crop.version,
      weather_rows: spell.map((date) => weatherRowKey(context, date)),
      observations: [],
      precondition: `the hot spell from ${day.date} to ${last.date} stays bright, with outdoor highs that carry a closed house past ${stated(context, ceiling, 'C')}`,
    },
  });
}

const FINISHED_QUESTION_DAYS = 7;

const FINISHED_TEMPLATE = {
  both: 'end_of_life.is_it_finished',
  nothing_to_pick: 'end_of_life.is_it_finished.nothing_to_pick',
  picking_time_over: 'end_of_life.is_it_finished.picking_time_over',
  long_picking: 'end_of_life.is_it_finished.long_picking',
  after_heat: 'end_of_life.is_it_finished.after_heat',
} as const;

function finishedTemplateFor(triggers: FinishedTriggers): string {
  if (triggers.emptyHanded !== null) {
    return triggers.pickingRanOutOn === null
      ? FINISHED_TEMPLATE.nothing_to_pick
      : FINISHED_TEMPLATE.both;
  }
  if (triggers.pickingRanOutOn !== null) return FINISHED_TEMPLATE.picking_time_over;
  return triggers.pickingDays === null
    ? FINISHED_TEMPLATE.after_heat
    : FINISHED_TEMPLATE.long_picking;
}

const ASKS_IF_STILL_WORTH_PICKING: ReadonlySet<string> = new Set([
  FINISHED_TEMPLATE.long_picking,
  FINISHED_TEMPLATE.after_heat,
]);

function finishedSlotValues(
  crop: CropRecord,
  triggers: FinishedTriggers,
): Record<string, SlotValue> {
  const slots: Record<string, SlotValue> = { plant_name: crop.common_name.toLowerCase() };
  if (triggers.emptyHanded !== null) slots['empty_handed_count'] = triggers.emptyHanded;
  if (triggers.pickingRanOutOn !== null) {
    slots['picking_ran_out_on'] = triggers.pickingRanOutOn;
  }
  if (triggers.pickingDays !== null) slots['picking_days'] = triggers.pickingDays;
  return slots;
}

function heatCardEndedOn(context: GenerationContext, containerId: string): CalendarDay | null {
  let latest: CalendarDay | null = null;
  for (const task of context.recentlyReleased) {
    if (familyOf(task.template_id) !== 'heat.protect') continue;
    const spoken = context.space.plantings.find((one) => one.id === task.planting_id);
    if (spoken?.container_id !== containerId) continue;
    const ended = formatIsoDate(task.window_end);
    if (ended <= context.today && (latest === null || ended > latest)) latest = ended;
  }
  return latest;
}

function heatRunOverOn(context: GenerationContext, item: ResolvedPlanting): CalendarDay | null {
  const { heat } = item.crop;
  if (heat === null || !standsInTheForecast(context, item)) return null;
  const run = firstHeatRun(context.forecast.days, heat);
  if (run !== null && run.startsOn <= context.today) return null;
  const ended = heatCardEndedOn(context, item.planting.container_id);
  if (ended === null) return null;
  const sinceEnded = differenceInDays(parseIsoDate(ended), parseIsoDate(context.today));
  return sinceEnded < FINISHED_QUESTION_DAYS ? ended : null;
}

function finishedCropFields(triggers: FinishedTriggers): string[] {
  const fields: string[] = [];
  if (triggers.pickingRanOutOn !== null) fields.push('harvest.harvest_window_days');
  if (triggers.heatRunOverOn !== null) fields.push('heat.response');
  return fields;
}

function aHarvestIsOpenFor(builder: Builder, item: ResolvedPlanting): boolean {
  return (
    onAnOpenHarvestCard(builder.context, item) ||
    builder.candidates.some(
      (candidate) =>
        candidate.family === 'harvest' &&
        plantingIdsWateredBy(candidate).includes(item.planting.id),
    )
  );
}

function ruleAskIfFinished(builder: Builder, item: ResolvedPlanting): void {
  const { context } = builder;
  const { crop, planting } = item;
  const triggers = askIfFinished(crop, planting, {
    on: context.today,
    heatRunOverOn: heatRunOverOn(context, item),
  });
  if (triggers === null) return;
  const template_id = finishedTemplateFor(triggers);
  if (ASKS_IF_STILL_WORTH_PICKING.has(template_id) && aHarvestIsOpenFor(builder, item)) {
    hold(builder, 'end_of_life', item, 'a harvest card for this plant is still open');
    return;
  }
  const bounds = windowFor('end_of_life', passDay(context), FINISHED_QUESTION_DAYS);
  push(builder, {
    planting_id: planting.id,
    family: 'end_of_life',
    rule_id: 'end_of_life.is_it_finished',
    template_id,
    slot_values: finishedSlotValues(crop, triggers),
    weather_dependent: false,
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: finishedCropFields(triggers),
      crop_version: crop.version,
      weather_rows: [],
      observations: [],
      precondition: 'the plant is still standing where there is something to pick',
    },
  });
}

const CONTAINER_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] =
  [ruleFrostProtect, ruleHeatProtect];

const TRANSPLANT_RULE = unlessTooLate('transplant', ruleTransplant);

function reportHardeningTooLate(builder: Builder, item: ResolvedPlanting): void {
  heldAsTooLate(builder, 'harden_off', item);
}

const RULES_THAT_OUTLIVE_THE_SEASON: readonly ((
  builder: Builder,
  item: ResolvedPlanting,
) => void)[] = [ruleSowDirect, ruleSowIndoor, TRANSPLANT_RULE, reportHardeningTooLate];

const RULES: readonly ((builder: Builder, item: ResolvedPlanting) => void)[] = [
  ruleSowDirect,
  ruleSowIndoor,
  TRANSPLANT_RULE,
  ruleGreenhouseCondition,
  ruleWaterOutdoor,
  ruleWaterIndoor,
  ruleWaterGreenhouse,
  ruleThin,
  rulePotOn,
  ruleSupport,
  rulePinch,
  rulePollinate,
  ruleSowSuccession,
];

function ruleConfirm(builder: Builder, over: ReadonlyMap<string, Date>): void {
  const { context } = builder;
  for (const request of confirmationsDue(context)) {
    if (request.missed.planting_id !== null && over.has(request.missed.planting_id)) continue;
    pushConfirmation(builder, request);
  }
}

function pushConfirmation(builder: Builder, request: ConfirmationRequest): void {
  const { context } = builder;
  const { missed, job } = request;
  const planting = context.space.plantings.find((row) => row.id === missed.planting_id);
  const crop = planting === undefined ? undefined : context.crops.get(planting.crop_slug);
  if (planting === undefined || crop === undefined) return;

  const bounds = windowFor('observe.confirm', passDay(context), request.windowDays);

  push(
    builder,
    {
      planting_id: planting.id,
      subject_task_id: missed.id,
      family: 'observe.confirm',
      rule_id: 'observe.confirm.missed_job',
      template_id: 'observe.confirm.missed_job',
      slot_values: {
        job,
        plant_name: crop.common_name.toLowerCase(),
        container_label: containerLabel(context, planting.container_id),
        closed_on: lastUsableDate(missed),
      },
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [],
        crop_version: missed.crop_version ?? 0,
        weather_rows: [],
        observations: [],
        precondition: `nothing has been said about the ${missed.template_id} job whose window closed on ${lastUsableDate(missed)}`,
      },
    },
    `:${missed.id}`,
  );
}

function ruleObserveStage(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const pass = observationsDue(builder.context, items);
  for (const skipped of pass.held) {
    builder.held.push({
      family: 'observe.confirm',
      crop_slug: skipped.planting.crop_slug,
      planting_id: skipped.planting.id,
      reason: skipped.reason,
      note: null,
      said: null,
      about_day: null,
    });
  }
  const first = pass.due[0];
  if (first !== undefined) pushObservation(builder, first);
}

function pushObservation(builder: Builder, request: ObservationRequest): void {
  const { context } = builder;
  const { planting, crop } = request;
  const bounds = windowFor('observe.confirm', passDay(context), request.windowDays);

  push(
    builder,
    {
      planting_id: planting.id,
      family: 'observe.confirm',
      urgency: OBSERVATION_URGENCY,
      rule_id: request.templateId,
      template_id: request.templateId,
      slot_values: {
        plant_name: crop.common_name.toLowerCase(),
        container_label: containerLabel(context, planting.container_id),
        observation: request.prompt,
      },
      weather_dependent: false,
      window_start: bounds.start,
      window_end: bounds.end,
      justification: {
        crop_fields: [],
        crop_version: crop.version,
        weather_rows: [],
        observations: [],
        precondition: `the ${crop.slug} is still standing on ${request.standingOnStage}`,
      },
    },
    '.stage',
  );
}

const PLANTER_ROUND_TEMPLATES: Readonly<Record<WateringFamily, string>> = {
  'water.outdoor': 'water.outdoor.planters',
  'water.indoor': 'water.indoor.planters',
  'water.greenhouse': 'water.greenhouse.planters',
};

const SINGLE_PUSH: Readonly<
  Record<WateringFamily, (builder: Builder, item: ResolvedPlanting, facts: WaterFacts) => void>
> = {
  'water.outdoor': pushWaterOutdoor,
  'water.indoor': pushWaterIndoor,
  'water.greenhouse': pushWaterGreenhouse,
};

function pushPlanterRound(
  builder: Builder,
  family: WateringFamily,
  due: readonly DueWatering[],
): void {
  const { context } = builder;
  const [first] = due;
  if (first === undefined) return;
  const bounds = windowFor(family, passDay(context), 1);
  const templateId = PLANTER_ROUND_TEMPLATES[family];
  const names = new Set(due.map(({ item }) => item.crop.common_name.toLowerCase()));
  const horizons = due.flatMap(({ facts }) => facts.horizon.datesHeld);
  push(builder, {
    planting_id: first.item.planting.id,
    family,
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_names: namePhrase([...names]),
      [PLANTING_IDS_SLOT]: due.map(({ item }) => item.planting.id).join(','),
    },
    weather_dependent: family === 'water.outdoor',
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: ['stages.task_cadence_days', 'container.depth_cm'],
      crop_version: first.item.crop.version,
      weather_rows:
        family === 'water.outdoor'
          ? [...new Set(horizons)].map((date) => weatherRowKey(context, date))
          : [],
      observations: [],
      precondition: `${String(due.length)} planters are due, each on a cadence its own depth sets`,
    },
  });
}

const BED_ROUND_TEMPLATES: Readonly<Record<Exclude<WateringFamily, 'water.indoor'>, string>> = {
  'water.outdoor': 'water.outdoor.bed_mixed',
  'water.greenhouse': 'water.greenhouse.bed_mixed',
};

const BED_NAMES_MAX_CHARS = HEADLINE_MAX_CHARS - 'Water '.length;

function bedNames(crops: readonly string[], containerLabel: string): string {
  const phrase = `the ${namePhrase(crops)}`;
  return phrase.length <= BED_NAMES_MAX_CHARS ? phrase : containerLabel;
}

function bedFaultNames(family: WateringFamily, due: readonly DueWatering[]): string | null {
  if (family !== 'water.outdoor') return null;
  const faults = new Set(
    due.flatMap(({ item }) => consistencyFaultsAtStage(item.crop, item.planting.current_stage_key)),
  );
  return faults.size === 0 ? null : namePhrase([...faults]);
}

function bedsToAsk(builder: Builder, family: WateringFamily): readonly (readonly DueWatering[])[] {
  const beds = new Map<string, DueWatering[]>();
  const due = builder.watering.filter(
    (one) => one.family === family && !one.inAPlanter && one.resting !== true,
  );
  for (const one of due) {
    const key =
      family === 'water.indoor'
        ? cropInContainerKey(one.item.planting)
        : containerKey(one.item.planting);
    beds.set(key, [...(beds.get(key) ?? []), one]);
  }
  return [...beds.values()];
}

function thirstiest(due: readonly DueWatering[]): DueWatering {
  return due.reduce((most, one) =>
    one.facts.needOverCadence > most.facts.needOverCadence ? one : most,
  );
}

function pushBedRound(builder: Builder, family: WateringFamily, due: readonly DueWatering[]): void {
  const lead = thirstiest(due);
  const crops = new Set(due.map(({ item }) => item.crop.slug));
  if (crops.size === 1 || family === 'water.indoor') {
    SINGLE_PUSH[family](builder, lead.item, lead.facts);
    return;
  }
  const { context } = builder;
  const faultNames = bedFaultNames(family, due);
  const templateId =
    faultNames === null ? BED_ROUND_TEMPLATES[family] : 'water.outdoor.bed_mixed_keep_it_even';
  const bounds = windowFor(family, passDay(context), 1);
  const names = new Map(due.map(({ item }) => [item.crop.slug, item.crop.common_name]));
  const label = containerLabel(context, lead.item.planting.container_id);
  const depth = Number(lead.facts.needOverCadence.toFixed(1));
  const horizons = due.flatMap(({ facts }) => facts.horizon.datesHeld);
  push(builder, {
    planting_id: lead.item.planting.id,
    family,
    rule_id: templateId,
    template_id: templateId,
    slot_values: {
      plant_names: bedNames([...names.values()], label),
      container_label: label,
      water_depth: depth,
      water_per_area: depth,
      ...(faultNames === null ? {} : { fault_names: faultNames }),
      [PLANTING_IDS_SLOT]: due.map(({ item }) => item.planting.id).join(','),
    },
    weather_dependent: family === 'water.outdoor',
    window_start: bounds.start,
    window_end: bounds.end,
    justification: {
      crop_fields: [
        ...new Set(due.flatMap(({ facts }) => facts.figureFields)),
        ...(faultNames === null ? [] : ['water.consistency_faults']),
      ],
      crop_version: lead.item.crop.version,
      weather_rows:
        family === 'water.outdoor'
          ? [...new Set(horizons)].map((date) => weatherRowKey(context, date))
          : [],
      observations: [],
      precondition: `${String(crops.size)} crops share this bed and are all due, sized for the one that needs the most`,
    },
  });
}

function onAnOpenCard(context: GenerationContext, planter: DueWatering): boolean {
  return context.openTasks.some(
    (task) =>
      familyOf(task.template_id) === planter.family &&
      lastUsableDate(task) >= context.today &&
      plantingIdsWateredBy(task).includes(planter.item.planting.id),
  );
}

function plantersToAsk(builder: Builder, family: WateringFamily): readonly DueWatering[] {
  const due = builder.watering.filter(
    (one) => one.family === family && one.inAPlanter && one.resting !== true,
  );
  const fresh = due.filter((one) => !onAnOpenCard(builder.context, one));
  const asked = fresh.length === 0 ? due.slice(0, 1) : fresh;
  return withPlantsSharingThePlanter(builder, family, asked);
}

function withPlantsSharingThePlanter(
  builder: Builder,
  family: WateringFamily,
  due: readonly DueWatering[],
): readonly DueWatering[] {
  if (family === 'water.outdoor' || due.length === 0) return due;
  const containers = new Set(due.map(({ item }) => containerKey(item.planting)));
  const asked = new Set(due.map(({ item }) => item.planting.id));
  const sharing = builder.watering.filter(
    (one) =>
      one.resting === true &&
      one.family === family &&
      containers.has(containerKey(one.item.planting)) &&
      !asked.has(one.item.planting.id),
  );
  if (sharing.length === 0) return due;
  const pulledIn = new Set(sharing.map(({ item }) => item.planting.id));
  const kept = builder.held.filter(
    (one) => one.family !== family || !pulledIn.has(one.planting_id),
  );
  builder.held.splice(0, builder.held.length, ...kept);
  return [...due, ...sharing];
}

function askForPlanters(builder: Builder, family: WateringFamily): void {
  const due = plantersToAsk(builder, family);
  const [first] = due;
  if (first === undefined) return;
  const places = new Set(due.map(({ item }) => cropInContainerKey(item.planting)));
  if (places.size === 1) {
    SINGLE_PUSH[family](builder, first.item, first.facts);
  } else {
    pushPlanterRound(builder, family, due);
  }
}

function ruleWaterRounds(builder: Builder): void {
  const before = builder.candidates.length;
  for (const family of Object.keys(PLANTER_ROUND_TEMPLATES) as WateringFamily[]) {
    askForPlanters(builder, family);
    for (const due of bedsToAsk(builder, family)) pushBedRound(builder, family, due);
  }
  if (builder.waterSlot === null) return;
  const rounds = builder.candidates.splice(before);
  builder.candidates.splice(builder.waterSlot, 0, ...rounds);
}

const SPACE_RULES: readonly ((builder: Builder, items: readonly ResolvedPlanting[]) => void)[] = [
  ruleWaterRounds,
  ruleHardenOff,
  ruleGreenhouseVent,
  ruleHarvest,
  ruleAcquire,
  ruleObserveStage,
];

function spaceRulesFor(
  builder: Builder,
  items: readonly ResolvedPlanting[],
  going: readonly ResolvedPlanting[],
): void {
  for (const rule of SPACE_RULES) rule(builder, rule === ruleAcquire ? items : going);
}

function rulesFor(builder: Builder, item: ResolvedPlanting, heldFrom: Date | undefined): void {
  if (heldFrom !== undefined) ruleTooLateNotice(builder, item, heldFrom);
  const rules = heldFrom === undefined ? RULES : RULES_THAT_OUTLIVE_THE_SEASON;
  for (const rule of rules) rule(builder, item);
}

export function generateCandidates(context: GenerationContext): GenerationResult {
  if (isResting(context.space)) return { candidates: [], held: [] };
  const builder: Builder = {
    context,
    candidates: [],
    held: [],
    watering: [],
    waterSlot: null,
  };
  const items = resolvePlantings(context);
  const over = heldForGoodIn(context, items);
  const going = items.filter((item) => !over.has(item.planting.id));
  for (const rule of CONTAINER_RULES) rule(builder, going);
  for (const item of items) rulesFor(builder, item, over.get(item.planting.id));
  spaceRulesFor(builder, items, going);
  for (const item of going) ruleAskIfFinished(builder, item);
  ruleConfirm(builder, over);
  return { candidates: builder.candidates, held: builder.held };
}
