import {
  CARD_BODY_MAX_CHARS,
  differenceInDays,
  formatIsoDate,
  type SlotValue,
} from '@trellis/domain';
import { HARDENING_NAMES_MAX_CHARS } from '../supply-needs.js';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { hardeningDaysOf } from '../bought-plant-hardening.js';
import { namePhrase, namesWithOthers, shortNamePhrase } from '../crop-copy.js';
import { plantOutDate } from '../dates.js';
import { hardeningOffOpens } from '../hardening-opens.js';
import { type HardeningCheckInKind, hardeningCheckInTemplateId } from '../hardening-check-in.js';
import {
  hardeningChain,
  type HardeningChain,
  HARDENING_HOURS_SHOWN_SLOT,
  HARDENING_RUN_DAYS_SLOT,
  hardeningRunNeedsCheckingIn,
  hardeningScheduleHoldingTheHoursShown,
  type HardeningStep,
  hardensOffHere,
  plantingsHardeningOff,
  plantOutHasSlid,
} from '../hardening.js';
import { wasRaisedUnderCover, stageWanting } from '../stage.js';
import {
  daysHeldForWeather,
  hardeningWeatherHold,
  plantingOutAfterTheForecast,
} from './hardening-weather.js';
import { PLANTING_IDS_SLOT } from '../watering.js';
import { windowFor } from '../family-window-limits.js';
import {
  type Builder,
  forTheLogAlone,
  growsInAPlanter,
  heldAsTooLate,
  type HoldWords,
  hold,
  push,
  weatherRowKey,
} from './builder.js';
import type { TemplateId } from '../templates.js';
import { HARDENING_BODY_NAMES_MAX_CHARS, type HardeningSuffix } from '../templates/harden-off.js';

interface HardeningCheckInFacts {
  readonly kind: HardeningCheckInKind;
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
  return { kind: plantOutHasSlid(plantOut, passDay(context)) ? 'slid' : 'plain' };
}

function hardeningScheduleOrHold(
  builder: Builder,
  resolved: ResolvedPlanting,
  days: number,
): readonly HardeningStep[] | null {
  const { planting } = resolved;
  const schedule = hardeningScheduleHoldingTheHoursShown(
    days,
    planting.hardening_hours_shown ?? null,
    planting.hardening_off_days_done,
  );
  if (schedule === null) {
    hold(
      builder,
      'harden_off',
      resolved,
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
  resolved: ResolvedPlanting,
): HardeningChain | null {
  const chain = hardeningChain(
    plantingsHardeningOff(context.space, resolved.crop),
    passDay(context),
  );
  return chain.speaker === resolved.planting.id ? chain : null;
}

function hardeningDatesOf(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): Omit<HardeningInputs, 'chain'> | null {
  const days = hardeningDaysOf(context, resolved);
  const plantOut = plantOutDate(context, resolved);
  const opens = hardeningOffOpens(context, resolved);
  if (days === null || plantOut === null || opens === null) return null;
  return { days, plantOut, opens };
}

function hardeningInputsOf(
  context: GenerationContext,
  resolved: ResolvedPlanting,
): HardeningInputs | null {
  const dates = hardeningDatesOf(context, resolved);
  if (dates === null) return null;
  const chain = speakingChainOf(context, resolved);
  return chain === null ? null : { ...dates, chain };
}

function chainWithoutHeldDays(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  schedule: readonly HardeningStep[],
  chain: HardeningChain,
): HardeningChain {
  const step = schedule[chain.daysDone];
  if (step === undefined || chain.lastStepOn === null) return chain;
  const held = daysHeldForWeather(context, resolved, step, chain.lastStepOn);
  return { ...chain, missedDays: chain.missedDays - held };
}

function hardeningFactsOf(builder: Builder, resolved: ResolvedPlanting): HardeningFacts | null {
  const { context } = builder;
  if (!isHardeningOffHere(context, resolved)) return null;
  const inputs = hardeningInputsOf(context, resolved);
  if (inputs === null) return null;
  const { opens, plantOut } = inputs;
  const schedule = hardeningScheduleOrHold(builder, resolved, inputs.days);
  if (schedule === null) return null;
  const chain = chainWithoutHeldDays(context, resolved, schedule, inputs.chain);
  const checkIn = checkInFor(context, chain, plantOut);
  return { schedule, chain, checkIn, step: schedule[chain.daysDone], opens, plantOut };
}

interface HardeningDay {
  readonly resolved: ResolvedPlanting;
  readonly facts: HardeningFacts;
  readonly step: HardeningStep;
}

export function reportHardeningTooLate(builder: Builder, resolved: ResolvedPlanting): void {
  heldAsTooLate(builder, 'harden_off', resolved);
}

function hardeningDayOf(builder: Builder, resolved: ResolvedPlanting): HardeningDay | null {
  if (heldAsTooLate(builder, 'harden_off', resolved)) return null;
  const facts = hardeningFactsOf(builder, resolved);
  return facts === null ? null : hardeningDayUnlessHeld(builder, resolved, facts);
}

function hardeningDayUnlessHeld(
  builder: Builder,
  resolved: ResolvedPlanting,
  facts: HardeningFacts,
): HardeningDay | null {
  const words = hardeningHold(builder.context, resolved, facts);
  if (words !== null) {
    hold(builder, 'harden_off', resolved, words.reason, {
      said: words.said,
      note: words.note ?? null,
    });
    return null;
  }
  return facts.step === undefined ? null : { resolved, facts, step: facts.step };
}

function hardeningPlantingOut(
  context: GenerationContext,
  { resolved, facts, step }: HardeningDay,
): Date {
  const stepsLeft = facts.schedule.slice(step.day - 1);
  return plantingOutAfterTheForecast(context, resolved, stepsLeft, facts.plantOut);
}

type HardeningDestination = 'outside' | 'in_the_ground';

type PlantOutDating = 'one_date' | 'mixed_dates';

const HARDENING_SUFFIXES = {
  outside: { one_date: '', mixed_dates: '_mixed' },
  in_the_ground: { one_date: '_bed', mixed_dates: '_mixed_bed' },
} as const satisfies Readonly<
  Record<HardeningDestination, Readonly<Record<PlantOutDating, HardeningSuffix>>>
>;

function hardeningDestination(
  context: GenerationContext,
  round: readonly HardeningDay[],
): HardeningDestination {
  const anyInAPlanter = round.some(({ resolved }) =>
    plantingsHardeningOff(context.space, resolved.crop).some((planting) =>
      growsInAPlanter(context, planting),
    ),
  );
  return anyInAPlanter ? 'outside' : 'in_the_ground';
}

function plantOutDating(
  context: GenerationContext,
  round: readonly HardeningDay[],
): PlantOutDating {
  return plantOutDaysOf(context, round).size === 1 ? 'one_date' : 'mixed_dates';
}

function hardeningSuffix(
  context: GenerationContext,
  round: readonly HardeningDay[],
): HardeningSuffix {
  return HARDENING_SUFFIXES[hardeningDestination(context, round)][plantOutDating(context, round)];
}

function plantOutDaysOf(
  context: GenerationContext,
  round: readonly HardeningDay[],
): ReadonlySet<string> {
  return new Set(round.map((day) => formatIsoDate(hardeningPlantingOut(context, day))));
}

function plantingOutSlot(suffix: HardeningSuffix, plantOut: Date): Record<string, SlotValue> {
  return suffix.startsWith('_mixed') ? {} : { planting_out_date: formatIsoDate(plantOut) };
}

function hardeningCheckInKey({ checkIn, chain }: HardeningFacts): string {
  if (checkIn === null) return 'step';
  return `${checkIn.kind}:${String(chain.missedDays)}`;
}

function isBought({ planting }: ResolvedPlanting): boolean {
  return planting.source === 'seedling';
}

function hardeningRoundKey(context: GenerationContext, day: HardeningDay): string {
  const { facts, step } = day;
  return [
    hardeningCheckInKey(facts),
    facts.schedule.length,
    step.day,
    step.phase,
    step.hours,
    isBought(day.resolved) ? '' : formatIsoDate(hardeningPlantingOut(context, day)),
  ].join('|');
}

function hardeningRoundsOf(
  builder: Builder,
  resolvedPlantings: readonly ResolvedPlanting[],
): ReadonlyMap<string, readonly HardeningDay[]> {
  const rounds = new Map<string, HardeningDay[]>();
  for (const resolved of resolvedPlantings) {
    const day = hardeningDayOf(builder, resolved);
    if (day === null) continue;
    const key = hardeningRoundKey(builder.context, day);
    rounds.set(key, [...(rounds.get(key) ?? []), day]);
  }
  return rounds;
}

export function ruleHardenOff(
  builder: Builder,
  resolvedPlantings: readonly ResolvedPlanting[],
): void {
  for (const round of hardeningRoundsOf(builder, resolvedPlantings).values())
    pushHardenOff(builder, round);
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

function hardeningHold(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  facts: HardeningFacts,
): HoldWords | null {
  const { step, schedule } = facts;
  if (step === undefined) {
    return forTheLogAlone(
      `all ${String(schedule.length)} days of hardening off are done, so the plants are ready to go into the ground`,
    );
  }
  return (
    hardeningTimingHold(context, facts) ?? weatherHoldUnlessAsking(context, resolved, facts, step)
  );
}

function weatherHoldUnlessAsking(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  { checkIn }: HardeningFacts,
  step: HardeningStep,
): HoldWords | null {
  return checkIn === null ? hardeningWeatherHold(context, resolved, step) : null;
}

interface HardeningCopy {
  readonly templateId: TemplateId;
  readonly slots: Record<string, SlotValue>;
  readonly precondition: string;
}

interface HardeningNames {
  readonly hardening_names: string;
  readonly hardening_names_body: string;
  readonly hardening_crops: string;
  readonly plant_count: number;
}

const THESE_PLANTS = 'these plants';

const SENTENCE_END = '.';

function shortenedNamePhrase(names: readonly string[], maxChars: number): string {
  if (names.length < 2) return namePhrase(names);
  return shortNamePhrase(names, maxChars) ?? namesWithOthers(names, 1);
}

function cropNamesOf(round: readonly HardeningDay[]): readonly string[] {
  return [...new Set(round.map(({ resolved }) => resolved.crop.common_name.toLowerCase()))];
}

function hardeningNames(round: readonly HardeningDay[]): HardeningNames {
  const names = cropNamesOf(round);
  const phrase = namePhrase(names);
  const plant_count = round.reduce((sum, { resolved }) => sum + resolved.planting.quantity, 0);
  const hardening_names =
    names.length <= 2 ? phrase : shortenedNamePhrase(names, HARDENING_NAMES_MAX_CHARS);
  if (hardening_names === phrase) {
    return { hardening_names, hardening_names_body: phrase, hardening_crops: '', plant_count };
  }
  return {
    hardening_names,
    hardening_names_body: shortenedNamePhrase(names, HARDENING_BODY_NAMES_MAX_CHARS),
    hardening_crops: `These plants: ${phrase}.`,
    plant_count,
  };
}

function daytimeTemplateBase(step: HardeningStep): 'harden_off.open_sun' | 'harden_off.sheltered' {
  return step.phase === 'open_sun' ? 'harden_off.open_sun' : 'harden_off.sheltered';
}

function hardeningCopy(
  names: HardeningNames,
  step: HardeningStep,
  totalDays: number,
  plantingOut: Date,
  suffix: HardeningSuffix,
): HardeningCopy {
  const dateSlot = plantingOutSlot(suffix, plantingOut);
  if (step.day === 1) {
    return {
      templateId: `harden_off.first_day${suffix}`,
      slots: { ...names, hardening_days: totalDays, ...dateSlot },
      precondition: 'the plants are still under cover and have not been outside yet',
    };
  }
  if (step.phase === 'overnight') {
    return {
      templateId: `harden_off.overnight${suffix}`,
      slots: { ...names, hardening_day: step.day, ...dateSlot },
      precondition: 'no frost is forecast tonight',
    };
  }
  return {
    templateId: `${daytimeTemplateBase(step)}${suffix}`,
    slots: {
      ...names,
      hardening_day: step.day,
      outdoor_hours: step.hours ?? 0,
      ...dateSlot,
    },
    precondition: `day ${String(step.day - 1)} of hardening off has been done and today is warm enough to put the plants out`,
  };
}

function namesOnTheFace(cropNames: readonly string[]): string {
  const phrase = namePhrase(cropNames);
  const named =
    phrase.length + SENTENCE_END.length <= CARD_BODY_MAX_CHARS
      ? phrase
      : shortenedNamePhrase(cropNames, CARD_BODY_MAX_CHARS - SENTENCE_END.length);
  return `${named.charAt(0).toUpperCase()}${named.slice(1)}${SENTENCE_END}`;
}

function checkInFace(
  names: HardeningNames,
  cropNames: readonly string[],
  missedDays: number,
): string {
  const unheard = `I haven't heard about the last ${String(missedDays)} ${missedDays === 1 ? 'day' : 'days'}.`;
  if (names.hardening_crops === '') return unheard;
  const listed = `${names.hardening_crops} ${unheard}`;
  return listed.length <= CARD_BODY_MAX_CHARS ? listed : namesOnTheFace(cropNames);
}

function hardeningCheckInCopy(
  names: HardeningNames,
  cropNames: readonly string[],
  { kind }: HardeningCheckInFacts,
  chain: HardeningChain,
  plantOut: Date,
  suffix: HardeningSuffix,
): HardeningCopy {
  return {
    templateId: hardeningCheckInTemplateId(kind, suffix),
    slots: {
      ...names,
      hardening_asked: names.hardening_crops === '' ? `the ${names.hardening_names}` : THESE_PLANTS,
      hardening_face: checkInFace(names, cropNames, chain.missedDays),
      missed_days: chain.missedDays,
      ...(kind === 'slid' ? plantingOutSlot(suffix, plantOut) : {}),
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
  const { checkIn, chain, schedule } = first.facts;
  const suffix = hardeningSuffix(context, round);
  if (checkIn !== null) {
    return hardeningCheckInCopy(
      names,
      cropNamesOf(round),
      checkIn,
      chain,
      hardeningPlantingOut(context, first),
      suffix,
    );
  }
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

function hoursShownSlot({ facts, step }: HardeningDay): Readonly<Record<string, number>> {
  return facts.checkIn === null && step.hours !== null
    ? { [HARDENING_HOURS_SHOWN_SLOT]: step.hours }
    : {};
}

function pushHardenOff(builder: Builder, round: readonly HardeningDay[]): void {
  const { context } = builder;
  const [first] = round;
  if (first === undefined) return;
  const { crop, planting } = first.resolved;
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
        [PLANTING_IDS_SLOT]: round.map(({ resolved }) => resolved.planting.id).join(','),
        [HARDENING_RUN_DAYS_SLOT]: first.facts.schedule.length,
        ...hoursShownSlot(first),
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
