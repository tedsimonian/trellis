import {
  differenceInDays,
  type ForecastDay,
  formatIsoDate,
  frostWasAnswered,
  type GardenSpace,
  percentOf,
  type Planting,
  type SlotValue,
} from '@trellis/domain';
import { type CropRecord } from '@trellis/crop-schema/pure';
import { HARDENING_NAMES_MAX_CHARS } from '../supply-needs.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { namePhrase } from '../crop-copy.js';
import { hardeningOffOpens, plantOutDate } from '../dates.js';
import { PROTECTIVE_FROST_BANDS } from '../frost-anchor.js';
import { hardeningCheckInTemplateId } from '../hardening-check-in.js';
import {
  hardeningChain,
  type HardeningChain,
  hardeningRunNeedsCheckingIn,
  hardeningSchedule,
  type HardeningStep,
  plantOutHasSlid,
  projectedPlantingOut,
} from '../hardening.js';
import { hardensOffIn } from '../planting-out.js';
import { wasRaisedUnderCover } from '../stage.js';
import { PLANTING_IDS_SLOT } from '../watering.js';
import { windowFor } from '../window-band.js';
import {
  type Builder,
  forTheLogAlone,
  growsInAPlanter,
  heldAsTooLate,
  type HoldWords,
  hold,
  push,
  stageWanting,
  stated,
  todaysForecast,
  weatherRowKey,
} from './builder.js';

/** NC State and Maryland both publish 45 F, which is 7.2 C, as the floor for putting tender seedlings out. https://content.ces.ncsu.edu/extension-gardener-handbook/13-propagation */
const HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C = 7.2;

const NOTHING_SAID_ABOUT_TONIGHT = "the forecast didn't say if tonight would be frosty";

export function hardensOffHere(context: GenerationContext): boolean {
  return hardensOffIn(context.space.exposure);
}

export function hardeningRunOf(crop: CropRecord): readonly HardeningStep[] | null {
  const days = crop.sowing.hardening_off_days;
  return days === undefined ? null : hardeningSchedule(Math.round(days.max));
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

function isHardeningOffHere(context: GenerationContext, { crop, planting }: ResolvedPlanting) {
  return (
    hardensOffHere(context) &&
    wasRaisedUnderCover(crop, planting) &&
    stageWanting(crop, planting, 'harden_off') !== null
  );
}

interface HardeningInputs {
  readonly days: number;
  readonly plantOut: Date;
  readonly opens: Date;
  readonly chain: HardeningChain;
}

function speakingChainOf(
  context: GenerationContext,
  item: ResolvedPlanting,
): HardeningChain | null {
  const chain = hardeningChain(plantingsHardeningOff(context.space, item.crop), passDay(context));
  return chain.speaker === item.planting.id ? chain : null;
}

function hardeningDatesOf(
  context: GenerationContext,
  item: ResolvedPlanting,
): Omit<HardeningInputs, 'chain'> | null {
  const days = item.crop.sowing.hardening_off_days;
  const plantOut = plantOutDate(context, item);
  const opens = hardeningOffOpens(context, item);
  if (days === undefined || plantOut === null || opens === null) return null;
  return { days: Math.round(days.max), plantOut, opens };
}

function hardeningInputsOf(
  context: GenerationContext,
  item: ResolvedPlanting,
): HardeningInputs | null {
  const dates = hardeningDatesOf(context, item);
  if (dates === null) return null;
  const chain = speakingChainOf(context, item);
  return chain === null ? null : { ...dates, chain };
}

function hardeningFactsOf(builder: Builder, item: ResolvedPlanting): HardeningFacts | null {
  const { context } = builder;
  if (!isHardeningOffHere(context, item)) return null;
  const inputs = hardeningInputsOf(context, item);
  if (inputs === null) return null;
  const { chain, opens, plantOut } = inputs;
  const schedule = hardeningScheduleOrHold(builder, item, inputs.days);
  if (schedule === null) return null;
  const checkIn = checkInFor(context, chain, plantOut);
  return { schedule, chain, checkIn, step: schedule[chain.daysDone], opens, plantOut };
}

interface HardeningDay {
  readonly item: ResolvedPlanting;
  readonly facts: HardeningFacts;
  readonly step: HardeningStep;
}

export function reportHardeningTooLate(builder: Builder, item: ResolvedPlanting): void {
  heldAsTooLate(builder, 'harden_off', item);
}

function hardeningDayOf(builder: Builder, item: ResolvedPlanting): HardeningDay | null {
  if (heldAsTooLate(builder, 'harden_off', item)) return null;
  const facts = hardeningFactsOf(builder, item);
  return facts === null ? null : hardeningDayUnlessHeld(builder, item, facts);
}

function hardeningDayUnlessHeld(
  builder: Builder,
  item: ResolvedPlanting,
  facts: HardeningFacts,
): HardeningDay | null {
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

function hardeningRoundsOf(
  builder: Builder,
  items: readonly ResolvedPlanting[],
): ReadonlyMap<string, readonly HardeningDay[]> {
  const rounds = new Map<string, HardeningDay[]>();
  for (const item of items) {
    const day = hardeningDayOf(builder, item);
    if (day === null) continue;
    const key = hardeningRoundKey(builder.context, day);
    rounds.set(key, [...(rounds.get(key) ?? []), day]);
  }
  return rounds;
}

export function ruleHardenOff(builder: Builder, items: readonly ResolvedPlanting[]): void {
  for (const round of hardeningRoundsOf(builder, items).values()) pushHardenOff(builder, round);
}

function hasNotStartedBefore(
  context: GenerationContext,
  chain: HardeningChain,
  opens: Date,
): boolean {
  return chain.daysDone === 0 && passDay(context).getTime() < opens.getTime();
}

function wasConfirmedToday(context: GenerationContext, lastStepOn: Date): boolean {
  return differenceInDays(lastStepOn, passDay(context)) < 1;
}

function hardeningTimingHold(
  context: GenerationContext,
  { chain, opens, plantOut, schedule }: HardeningFacts,
): HoldWords | null {
  if (hasNotStartedBefore(context, chain, opens)) {
    return forTheLogAlone(
      `hardening off starts on ${formatIsoDate(opens)}, ${String(schedule.length)} days before planting out on ${formatIsoDate(plantOut)}`,
    );
  }
  if (chain.lastStepOn !== null && wasConfirmedToday(context, chain.lastStepOn)) {
    return forTheLogAlone(
      `day ${String(chain.daysDone)} of hardening off was confirmed on ${formatIsoDate(chain.lastStepOn)}, and the next one falls the day after`,
    );
  }
  return null;
}

function hardeningHold(context: GenerationContext, facts: HardeningFacts): HoldWords | null {
  const { step, schedule } = facts;
  if (step === undefined) {
    return forTheLogAlone(
      `all ${String(schedule.length)} days of hardening off are done, so the plants are ready to go into the ground`,
    );
  }
  return hardeningTimingHold(context, facts) ?? weatherHoldUnlessAsking(context, facts, step);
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

function overnightWeatherHold(today: ForecastDay): HoldWords | null {
  if (!frostWasAnswered(today)) {
    return {
      reason: `no national model gave a minimum temperature for tonight, so nothing says whether a night out is safe, and a night out is the one thing that would undo the whole run`,
      said: NOTHING_SAID_ABOUT_TONIGHT,
    };
  }
  return PROTECTIVE_FROST_BANDS.includes(today.frost_band)
    ? forTheLogAlone(
        `frost is ${String(Math.round(percentOf(today.frost_probability)))} percent likely tonight, and a night out is the one thing that would undo the whole run`,
      )
    : null;
}

function daytimeWeatherHold(context: GenerationContext, today: ForecastDay): HoldWords | null {
  if (today.temperature_max_c >= HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C) return null;
  return forTheLogAlone(
    `today only reaches ${stated(context, today.temperature_max_c, 'C')}, and a soft plant does not go outside below ${stated(context, HARDENING_MINIMUM_OUTDOOR_TEMPERATURE_C, 'C')}`,
  );
}

function hardeningWeatherHold(context: GenerationContext, step: HardeningStep): HoldWords | null {
  const today = todaysForecast(context);
  if (today === undefined) {
    return context.forecastReach === 'stops_short_of_today'
      ? null
      : nothingIsForecastForToday(context, step);
  }
  return step.phase === 'overnight'
    ? overnightWeatherHold(today)
    : daytimeWeatherHold(context, today);
}

interface HardeningCopy {
  readonly templateId: string;
  readonly slots: Record<string, SlotValue>;
  readonly precondition: string;
}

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

function daytimeTemplateBase(step: HardeningStep): string {
  return step.phase === 'open_sun' ? 'harden_off.open_sun' : 'harden_off.sheltered';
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
    templateId: `${daytimeTemplateBase(step)}${suffix}`,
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
