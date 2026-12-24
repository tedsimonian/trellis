import {
  differenceInDays,
  endOfLastDay,
  FORECAST_HORIZON_DAYS,
  type ForecastDay,
  formatIsoDate,
  type GardenSpace,
  GROWING_MEDIUM_NAMES,
  HEADLINE_MAX_CHARS,
  keepsAnOutdoorSeason,
  lastDayHasPassed,
  lastUsableDate,
  parseIsoDate,
  standsInTheOutdoorForecast,
  type SlotValue,
  type SupportRequired,
  type Task,
} from '@trellis/domain';
import {
  type AcquisitionDates,
  acquisitionDates,
  acquisitionLeadDays,
  collectSupplyNeeds,
  isDatedByTheMove,
  type SupplyNeed,
} from '../supply-needs.js';
import { directSowWindowFor, wantsDirectSowing } from '../sowing/closed-sowing.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { containerInItsSpace } from '../container-places.js';
import { withFallbackPlants } from '../fallback-plants.js';
import { isUnheated } from '../greenhouse.js';
import { isUnderCover } from '../stage.js';
import { tooLateWords } from '../late-planting.js';
import { cropsThisYearIn, heldForGoodFrom, latePlantsOf } from '../too-late-plants.js';
import { acquireRuleId, standsInForSlot } from '../supply.js';
import { seasonQueryIn } from '../dates.js';
import { sowingWaysFor } from '../sowing/sowing-outlook.js';
import { fill } from '../pipeline/synthesise.js';
import { PUT_IN_WHEN_PLANTING } from '../templates/acquire.js';
import {
  familyOf,
  lastDayTemplateOf,
  TEMPLATES_BY_ID,
  type TemplateId,
  templateIdOf,
} from '../templates.js';
import { type FamilyLimitedWindow, windowWithinFamilyLimits } from '../family-window-limits.js';
import { type Builder, type HoldDecision, hold, push, todaysForecast } from './builder.js';
import { coldNightHold } from './cold-night.js';
import { sowingHeatHoldFrom } from './sowing-heat.js';
import { coldSoilHold } from './sowing-warmth.js';
const PLAIN_SUPPLY_LABELS: Readonly<Record<'seed' | 'plant', string>> = {
  seed: 'seed',
  plant: 'plants',
};

function supplyLabel(need: SupplyNeed): string {
  if (need.supply === 'support') return need.supportKind;
  if (need.supply === 'growing_medium') return GROWING_MEDIUM_NAMES[need.medium];
  return PLAIN_SUPPLY_LABELS[need.supply];
}

interface AcquisitionCopy {
  readonly templateId: TemplateId;
  readonly slots: Record<string, SlotValue>;
  readonly cropFields: readonly string[];
  readonly precondition: string;
}

const SOWING_OPEN_TEMPLATES: Readonly<
  Record<'seed' | 'growing_medium', { readonly dated: TemplateId; readonly anyDay: TemplateId }>
> = {
  seed: { dated: 'acquire.seed.sowing_open', anyDay: 'acquire.seed.sowing_open_indoors' },
  growing_medium: {
    dated: 'acquire.growing_medium.sowing_open',
    anyDay: 'acquire.growing_medium.sowing_open_indoors',
  },
};

function sowingOpenTemplate(supply: 'seed' | 'growing_medium', place: GardenSpace): TemplateId {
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
  readonly isItsLastDay: boolean;
  readonly place: GardenSpace;
}

function acquisitionCopy(
  need: SupplyNeed,
  dates: AcquisitionDates,
  place: GardenSpace,
  firstDay: Date,
): AcquisitionCopy {
  const terms: AcquisitionTerms = {
    plantName: need.resolved.crop.common_name.toLowerCase(),
    neededBy: formatIsoDate(dates.inHandBy),
    whileTheJobStands: dates.whileTheJobStands,
    isItsLastDay: differenceInDays(firstDay, dates.inHandBy) === 0,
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
    ...boughtPlantCopy(need, terms),
    precondition: `the ${terms.plantName} is still planned, and nobody has said the plants are already here`,
  };
}

const SHARED_SUPPORTS: readonly SupportRequired[] = ['trellis', 'netting', 'wires'];

const PUT_IN_WHEN_PLANTED = 'now';

function putInWhen({ resolved }: NeedFor<'support'>): string {
  const { crop, planting } = resolved;
  return planting.status === 'active' && !isUnderCover(crop, planting)
    ? PUT_IN_WHEN_PLANTED
    : PUT_IN_WHEN_PLANTING;
}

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
      put_in_when: putInWhen(need),
    },
    cropFields: ['suitability.support_required', need.citedField],
    precondition: `the ${plantName} is not staked yet, and nobody has said the ${need.supportKind} is already here`,
  };
}

function growingMediumTemplate(
  need: NeedFor<'growing_medium'>,
  terms: AcquisitionTerms,
): TemplateId {
  if (need.movesInto) return 'acquire.growing_medium.transplant';
  return terms.whileTheJobStands
    ? sowingOpenTemplate('growing_medium', terms.place)
    : 'acquire.growing_medium';
}

function headlineOf(templateId: TemplateId): string {
  return TEMPLATES_BY_ID.get(templateId)?.headline ?? '';
}

function containerNameIn(need: NeedFor<'growing_medium'>, templateId: TemplateId): string {
  const { containerName, containerPlainName, placeName } = need;
  if (placeName === null) return containerName;
  const fits = (name: string): boolean =>
    fill(headlineOf(templateId), { medium_name: supplyLabel(need), container_name: name }).length <=
    HEADLINE_MAX_CHARS;
  const placed = [containerName, containerPlainName].map((name) =>
    containerInItsSpace(placeName, name),
  );
  return placed.find(fits) ?? containerName;
}

function growingMediumCopy(
  need: NeedFor<'growing_medium'>,
  terms: AcquisitionTerms,
): AcquisitionCopy {
  const templateId = growingMediumTemplate(need, terms);
  return {
    templateId,
    slots: {
      plant_name: terms.plantName,
      medium_name: supplyLabel(need),
      medium_volume: need.litres,
      container_label: need.containerLabel,
      container_name: containerNameIn(need, templateId),
      needed_by: terms.neededBy,
    },
    cropFields: ['medium.media', need.citedField],
    precondition: `${need.containerLabel} still records no fill against it`,
  };
}

const INDOOR_PLANT_FIELD = 'sowing.propagation_methods';

function plantTemplateFor(need: NeedFor<'plant'>, terms: AcquisitionTerms): TemplateId {
  const stem = need.standsInFor === null ? 'acquire.plant' : 'acquire.plant.sowing_closed';
  if (terms.whileTheJobStands) return `${stem}.run_open`;
  return terms.isItsLastDay ? `${stem}.today` : stem;
}

function isDatedByThePlantOut(need: NeedFor<'plant'>, whileTheJobStands: boolean): boolean {
  return !whileTheJobStands && need.citedField !== INDOOR_PLANT_FIELD;
}

function standingSlotOf(need: NeedFor<'plant'>): Record<string, SlotValue> {
  return need.standsInFor === null ? {} : standsInForSlot(need.standsInFor);
}

function stockPlantCopy(
  need: NeedFor<'plant'>,
  stated: { readonly neededBy: string; readonly plantName: string; readonly piece: string },
): Omit<AcquisitionCopy, 'precondition'> {
  return {
    templateId: 'acquire.plant.stock',
    slots: {
      plant_name: stated.plantName,
      planting_piece: stated.piece,
      plant_count: need.plantCount,
      needed_by: stated.neededBy,
      ...standingSlotOf(need),
    },
    cropFields: ['sowing.propagation_methods', 'sowing.planting_piece', need.citedField],
  };
}

function youngPlantCopy(
  need: NeedFor<'plant'>,
  terms: AcquisitionTerms,
): Omit<AcquisitionCopy, 'precondition'> {
  const { whileTheJobStands, neededBy } = terms;
  const plant_name = need.resolved.crop.common_name.toLowerCase();
  const standing = standingSlotOf(need);
  if (need.hardeningDays === null && isDatedByThePlantOut(need, whileTheJobStands)) {
    return {
      templateId: 'acquire.plant.greenhouse',
      slots: { plant_name, plant_count: need.plantCount, needed_by: neededBy, ...standing },
      cropFields: ['sowing.propagation_methods', need.citedField],
    };
  }
  if (need.hardeningDays === null) {
    return {
      templateId: 'acquire.plant.indoors',
      slots: { plant_name, plant_count: need.plantCount, ...standing },
      cropFields: ['sowing.propagation_methods'],
    };
  }
  return hardenedPlantCopy(need, need.hardeningDays, terms);
}

function boughtPlantCopy(
  need: NeedFor<'plant'>,
  terms: AcquisitionTerms,
): Omit<AcquisitionCopy, 'precondition'> {
  const piece = need.resolved.crop.sowing.planting_piece;
  if (piece !== undefined && need.hardeningDays === null) {
    const plant_name = need.resolved.crop.common_name.toLowerCase();
    return stockPlantCopy(need, { neededBy: terms.neededBy, plantName: plant_name, piece });
  }
  return youngPlantCopy(need, terms);
}

function hardenedPlantCopy(
  need: NeedFor<'plant'>,
  hardeningDays: number,
  terms: AcquisitionTerms,
): Omit<AcquisitionCopy, 'precondition'> {
  return {
    templateId: plantTemplateFor(need, terms),
    slots: {
      plant_name: terms.plantName,
      plant_count: need.plantCount,
      ...(terms.whileTheJobStands ? {} : { needed_by: terms.neededBy }),
      hardening_days: hardeningDays,
      ...standingSlotOf(need),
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
  if (heldForGoodFrom(builder.context, need.resolved) === null) return false;
  hold(builder, 'acquire', need.resolved, 'the plant is too late to crop this year');
  return true;
}

function heldByColdNights(builder: Builder, need: SupplyNeed): boolean {
  if (need.supply !== 'plant' || !isUnheated(builder.context.space)) return false;
  const cold = coldNightHold(builder.context, need.resolved);
  if (cold === null) return false;
  hold(builder, 'acquire', need.resolved, cold);
  return true;
}

function sowingDaysLeft(context: GenerationContext, resolved: ResolvedPlanting): number | null {
  const weeks = resolved.crop.sowing.sow_outdoor_weeks_relative_to_last_frost;
  if (weeks === undefined) return null;
  const window = directSowWindowFor(context, resolved, weeks);
  if (window === null) return null;
  const left = differenceInDays(passDay(context), window.closes);
  return left < FORECAST_HORIZON_DAYS ? left : null;
}

function firstSowingHold(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  day: ForecastDay,
): HoldDecision | null {
  if (!standsInTheOutdoorForecast(context.space.exposure)) return null;
  const { crop } = resolved;
  return (
    coldSoilHold(context, day.soil_temperature_c, crop.sowing.soil_temp_germination_min_c) ??
    sowingHeatHoldFrom(context, crop, day.date)
  );
}

function sowingHeldOn(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  day: ForecastDay | undefined,
): HoldDecision | null {
  return day === undefined ? null : firstSowingHold(context, resolved, day);
}

function forecastDayAfter(
  context: GenerationContext,
  day: ForecastDay | undefined,
): ForecastDay | undefined {
  return day === undefined ? undefined : context.forecast.days.dayAfter(day.date);
}

function firstHoldOfEachDay(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  daysLeft: number,
): HoldDecision | null {
  let first: HoldDecision | null = null;
  let day = todaysForecast(context);
  for (let at = 0; at <= daysLeft; at += 1) {
    const held = sowingHeldOn(context, resolved, day);
    if (held === null) return null;
    first ??= held;
    day = forecastDayAfter(context, day);
  }
  return first;
}

function holdsEveryDayLeft(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): HoldDecision | null {
  const daysLeft = sowingDaysLeft(context, resolved);
  return daysLeft === null ? null : firstHoldOfEachDay(context, resolved, daysLeft);
}

function seedsADirectSowing(context: GenerationContext, need: SupplyNeed): boolean {
  return (
    need.supply === 'seed' &&
    differenceInDays(passDay(context), need.neededOn) <= 0 &&
    wantsDirectSowing(context, need.resolved)
  );
}

function heldOnTheSowing(builder: Builder, need: SupplyNeed): boolean {
  const { context } = builder;
  if (!seedsADirectSowing(context, need)) return false;
  const held = holdsEveryDayLeft(context, need.resolved);
  if (held === null) return false;
  hold(
    builder,
    'acquire',
    need.resolved,
    `${held.reason}, and the sowing is held every day left in the sowing window`,
  );
  return true;
}

function heldBySoilThatWarmsLate(builder: Builder, need: SupplyNeed): boolean {
  const { context } = builder;
  if (
    need.supply !== 'seed' ||
    !wantsDirectSowing(context, need.resolved) ||
    !soilWarmsAfterEveryBedSowing(context, need.resolved)
  )
    return false;
  hold(builder, 'acquire', need.resolved, 'the soil here warms up after the sowing window closes');
  return true;
}

function soilWarmsAfterEveryBedSowing(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): boolean {
  const outdoors = sowingWaysFor(
    seasonQueryIn(context, resolved.crop),
    passDay(context),
    context.space.containers,
  ).filter((way) => way.raisedIn === 'where_it_grows');
  return outdoors.length > 0 && outdoors.every((way) => way.blocked === 'soil_warms_too_late');
}

function heldForTheBedSowing(builder: Builder, need: SupplyNeed): boolean {
  return heldOnTheSowing(builder, need) || heldBySoilThatWarmsLate(builder, need);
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
    heldForTheBedSowing(builder, need) ||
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
  const late = need.supply === 'plant' ? latePlantsOf(context, need.resolved) : null;
  if (late !== null) {
    hold(builder, 'acquire', need.resolved, tooLateWords(late.reason, late.plantOut), {
      note: late.reason,
    });
    return true;
  }
  if (!lastDayHasPassed(dates.inHandBy, passDay(context))) return false;
  hold(builder, 'acquire', need.resolved, acquisitionIsOverReason(need, dates, label));
  return true;
}

function acquireTemplateFor(
  templateId: TemplateId,
  bounds: FamilyLimitedWindow,
  inHandBy: Date,
): TemplateId {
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
  const sowing = openUnanswered(context, need.resolved.planting.id).find(
    (task) => familyOf(templateIdOf(task)) === need.sowing,
  );
  return sowing === undefined ? null : parseIsoDate(lastUsableDate(sowing));
}

function datedBySowingOnTheList(context: GenerationContext, need: SupplyNeed): AcquisitionDates {
  const dates = acquisitionDates(need, passDay(context));
  if (!dates.whileTheJobStands) return dates;
  if (isDatedByTheMove(need)) return dates;
  const lastDay = openSowingLastDay(context, need);
  return lastDay === null ? dates : { ...dates, inHandBy: lastDay };
}

const DATED_BY_THE_SOWING: ReadonlySet<string> = new Set(
  Object.values(SOWING_OPEN_TEMPLATES).flatMap(({ dated }) => [
    dated,
    lastDayTemplateOf(dated) ?? dated,
  ]),
);

export function endingWithItsSupply(
  context: GenerationContext,
  plantingId: string,
  bounds: FamilyLimitedWindow,
): FamilyLimitedWindow {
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
    const reason = `the ${label} is not needed until ${formatIsoDate(need.neededOn)}, and the list for it opens ${String(acquisitionLeadDays(need))} days before that on ${formatIsoDate(opens)}`;
    hold(builder, 'acquire', need.resolved, reason, {
      note: { kind: 'list_opens', opens_on: formatIsoDate(opens) },
    });
    return;
  }
  if (acquireIsHeldBack(builder, need, dates, label)) return;

  const day = passDay(context);
  const start = day.getTime() > opens.getTime() ? day : opens;
  const copy = acquisitionCopy(need, dates, context.space, start);
  const bounds = windowWithinFamilyLimits(
    'acquire',
    start,
    differenceInDays(start, inHandBy) + 1,
    inHandBy,
  );

  push(
    builder,
    {
      planting_id: need.resolved.planting.id,
      family: 'acquire',
      rule_id: acquireRuleId(need.supply),
      template_id: acquireTemplateFor(copy.templateId, bounds, inHandBy),
      slot_values: copy.slots,
      weather_dependent: false,
      window: bounds,
      window_clamped_to_band: bounds.clamped,
      justification: {
        crop_fields: copy.cropFields,
        crop_version: need.resolved.crop.version,
        weather_rows: [],
        precondition: copy.precondition,
      },
    },
    `.${need.supply}`,
  );
}

export function ruleAcquire(
  builder: Builder,
  resolvedPlantings: readonly ResolvedPlanting[],
): void {
  const { context } = builder;
  const cropsThisYear = cropsThisYearIn(context);
  const needs = withFallbackPlants(
    context,
    resolvedPlantings,
    collectSupplyNeeds(context, resolvedPlantings, cropsThisYear),
    cropsThisYear,
  );
  for (const need of needs) {
    pushAcquire(builder, need);
  }
}
