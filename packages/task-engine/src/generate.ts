import {
  type CropHeat,
  type CropRecord,
  type CuratedRange,
  type GreenhouseTarget,
} from '@trellis/crop-schema/pure';
import {
  addDays,
  type CalendarDay,
  DAYS_PER_WEEK,
  differenceInDays,
  facesTheOutdoorNight,
  type ForecastDay,
  formatIsoDate,
  type FreezeKilledTolerance,
  FROST_BAND_LOOKAHEAD_DAYS,
  FROST_TOLERANCE_VALUES,
  type FrostAnsweredDay,
  type FrostBand,
  type FrostTolerance,
  frostWasAnswered,
  type GardenSpace,
  type GreenhouseProfile,
  HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C,
  HEAT_RUN_LOOKAHEAD_DAYS,
  HOURS_PER_DAY,
  isResting,
  keepsAnOutdoorSeason,
  lastUsableDate,
  MILLISECONDS_PER_HOUR,
  parseIsoDate,
  type PinchStyle,
  type Planting,
  type SlotValue,
  type StageKey,
  standsInTheOutdoorForecast,
  type Task,
  type TaskCandidate,
  type Urgency,
  WINDOW_BOUNDS_BY_FAMILY,
} from '@trellis/domain';
import { heldForGoodFrom, latePlantsOf } from './too-late-plants.js';
import { ruleAcquire } from './rules/acquire.js';
import { coldNightHold, frostToleranceAtStage } from './rules/cold-night.js';
import { isUnderCover } from './stage.js';

import { standsInAFinalPosition } from './closed-sowing.js';
import { type ConfirmationRequest, confirmationsDue } from './confirm.js';
import {
  type GenerationContext,
  passDay,
  type ResolvedPlanting,
  resolvePlantings,
} from './context.js';
import { namePhrase } from './crop-copy.js';
import { hardeningOffOpens, plantOutDate, readyToMoveIndoorsOn } from './dates.js';
import { askIfFinished, carriesOverBetweenSeasons, type FinishedTriggers } from './finished.js';
import { isAnAutumnNight, isFrostyNight, PROTECTIVE_FROST_BANDS } from './frost-anchor.js';
import { frostNightPhrase } from './frost-night.js';
import {
  brightness,
  callsForVenting,
  firstToSuffer,
  greenhouseProfileOf,
  hasReadableThermometer,
  heaterCoversNight,
  isUnheated,
  lastDayOfTheVentingSpell,
  type VentCeiling,
  ventingIsManual,
} from './greenhouse.js';
import { hardeningCheckInTemplateId } from './hardening-check-in.js';
import {
  hardeningChain,
  type HardeningChain,
  hardeningRunNeedsCheckingIn,
  hardeningSchedule,
  type HardeningStep,
  plantOutHasSlid,
  projectedPlantingOut,
} from './hardening.js';
import { firstHeatRun, type HeatRun } from './heat-run.js';
import { tooLateWords } from './late-planting.js';
import { type ObservationRequest, observationsDue } from './observe.js';
import { hardensOffIn, plantOutFields } from './planting-out.js';
import {
  type Builder,
  containerLabel,
  daysAhead,
  growsInAPlanter,
  type HeldCandidate,
  hold,
  push,
  spacingSlots,
  stageFor,
  stageWanting,
  stated,
  todaysForecast,
  weatherRowKey,
} from './rules/builder.js';
import { onAnOpenHarvestCard, ruleHarvest } from './rules/harvest.js';
import { ruleSowDirect } from './rules/sow-direct.js';
import { ruleSowIndoor } from './rules/sow-indoor.js';
import { ruleSowSuccession } from './rules/sow-succession.js';
import {
  ruleWaterGreenhouse,
  ruleWaterIndoor,
  ruleWaterOutdoor,
  ruleWaterRounds,
} from './rules/water.js';
import { shadeStandingUntil } from './shade.js';
import { stageBeforePlantingOut, wasRaisedUnderCover } from './stage.js';
import { containerKey, cropInContainerKey } from './subject.js';
import { familyOf, HEAT_TEMPLATE_BY_RESPONSE, heatReliefSteps } from './templates.js';
import { TOO_LATE_TEMPLATE_ID } from './too-late-notice.js';
import { PLANTING_IDS_SLOT, plantingIdsWateredBy } from './watering.js';
import { type BandedWindow, windowFor, windowWithinBand } from './window-band.js';

export type { HeldCandidate };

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

export interface GenerationResult {
  readonly candidates: readonly TaskCandidate[];
  readonly held: readonly HeldCandidate[];
}

function greenhouseTargetFor(crop: CropRecord, stageKey: string): GreenhouseTarget | undefined {
  return crop.greenhouse.targets.find((target) => target.stage_key === stageKey);
}

interface HoldWords {
  readonly reason: string;
  readonly said: string | null;
}

function forTheLogAlone(reason: string): HoldWords {
  return { reason, said: null };
}

function hardensOffHere(context: GenerationContext): boolean {
  return hardensOffIn(context.space.exposure);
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
    precondition: `${String(chain.missedDays)} days have gone by since the last confirmed day of hardening off, and nothing says whether the plants kept going outside`,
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

function nightsUntil(context: GenerationContext, day: ForecastDay): number {
  return daysAhead(context, day.date);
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
