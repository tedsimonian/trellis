import {
  addDays,
  type CalendarDay,
  facesTheOutdoorNight,
  type ForecastDay,
  FROST_LIKELIHOOD_LOOKAHEAD_DAYS,
  FROST_TOLERANCE_VALUES,
  HEADLINE_MAX_CHARS,
  type GreenhouseProfile,
  lastUsableDate,
  MILLISECONDS_PER_HOUR,
  type NightAhead,
  nightWasAnswered,
  parseIsoDate,
  percentOf,
  type Planting,
  type SlotValue,
  type StageKey,
  type Task,
  WINDOW_BOUNDS_BY_FAMILY,
} from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { namePhrase } from '../crop-copy.js';
import { endsAtTheAutumnFrost, isAnAutumnNight } from '../frost/autumn-end.js';
import {
  FROST_URGENCY_BY_LIKELIHOOD,
  frostyNightAhead,
  killingLowC,
} from '../frost/frost-anchor.js';
import { frostNightPhrase } from '../frost/frost-night.js';
import { BRING_IN_TEMPLATE } from '../frost/frost-protection.js';
import { greenhouseProfileOf, heaterCoversNight } from '../greenhouse.js';
import { hardensOffHere } from '../hardening/hardening.js';
import { hardeningRunFor } from '../hardening/bought-plant-hardening.js';
import { stageLookedAtBy } from '../observe.js';
import { isUnderCover, stageFor, stageWanting, frostToleranceAtStage } from '../stage.js';
import { containerKey } from '../subject.js';
import { PLANTING_IDS_SLOT, plantingIdsWateredBy } from '../watering.js';
import { type FamilyLimitedWindow } from '../family-window-limits.js';
import {
  type Builder,
  containerLabel,
  daysAhead,
  groupedBy,
  growsInAPlanter,
  hold,
  push,
  stated,
  weatherRowKey,
} from './builder.js';
import { type TemplateId, TEMPLATES_BY_ID } from '../templates.js';

const NOTHING_SAID_ABOUT_THAT_NIGHT = "the forecast didn't say if that night would be frosty";
const LAST_PICKING_TEMPLATE = 'frost.protect.last_picking';
const BRING_IN_NAMES_MAX_CHARS =
  HEADLINE_MAX_CHARS - headlineWithout(BRING_IN_TEMPLATE, 'plant_names').length;
const BRING_IN_NAMES_FALLBACK = 'tender plants';

function headlineWithout(templateId: TemplateId, slot: string): string {
  const template = TEMPLATES_BY_ID.get(templateId);
  if (template === undefined) throw new Error(`Template ${templateId} is not in the catalogue.`);
  return template.headline.replace(`{${slot}}`, '');
}

function facesTheNight(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  const { exposure } = context.space;
  if (resolved.planting.status !== 'active') return false;
  if (!facesTheOutdoorNight(exposure)) return false;
  return !isUnderCover(resolved.crop, resolved.planting);
}

function hardeningIsDone(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  const run = hardeningRunFor(context, resolved);
  return run !== null && resolved.planting.hardening_off_days_done >= run.length;
}

function isHardenedAndWaiting(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  const { crop, planting } = resolved;
  return (
    planting.status === 'active' &&
    hardensOffHere(context) &&
    isUnderCover(crop, planting) &&
    hardeningIsDone(context, resolved)
  );
}

function needsFrostCover(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  const outside = facesTheNight(context, resolved) || isHardenedAndWaiting(context, resolved);
  return outside && !toleratesFrostAtStage(resolved);
}

function frostReaches(
  context: GenerationContext,
  resolved: ResolvedPlanting,
  day: ForecastDay,
): boolean {
  if (resolved.planting.current_stage_key !== 'sown') return true;
  return !tooSoonToBeUp(resolved, day.date) && !saidNotUpYet(context, resolved.planting, day.date);
}

function tooSoonToBeUp({ crop, planting }: ResolvedPlanting, night: string): boolean {
  const earliest = stageFor(crop, 'sown')?.typical_duration_days?.min;
  if (earliest === undefined) return false;
  const emerges = addDays(parseIsoDate(planting.stage_entered_on), earliest);
  return parseIsoDate(night) < emerges;
}

function saidNotUpYet(context: GenerationContext, planting: Planting, night: string): boolean {
  return context.openTasks.some(
    (task) =>
      task.planting_id === planting.id &&
      stageLookedAtBy(task.template_id) === 'germinated' &&
      context.notYet?.has(task.id) === true &&
      parseIsoDate(night) < task.window_end,
  );
}

function isCarriedIn(context: GenerationContext, resolved: ResolvedPlanting): boolean {
  if (isHardenedAndWaiting(context, resolved)) return true;
  return context.space.exposure === 'outdoor' && growsInAPlanter(context, resolved.planting);
}

export function ruleFrostProtect(
  builder: Builder,
  resolvedPlantings: readonly ResolvedPlanting[],
): void {
  const lastPickings = new Map<CalendarDay, LastPicking>();
  const bringIns = new Map<CalendarDay, BringIn>();
  for (const group of groupedBy(resolvedPlantings, containerKey)) {
    const speaker = frostSpeakerIn(builder.context, group);
    if (speaker !== null)
      coverEveryFrostyNight(builder, { speaker, group, lastPickings, bringIns });
  }
  pushBringIns(builder, bringIns);
  pushLastPickings(builder, lastPickings);
}

function namedOnAnOpenCard(
  context: GenerationContext,
  templateId: TemplateId,
  night: FrostNight,
  resolved: ResolvedPlanting,
): boolean {
  return context.openTasks.some(
    (task) =>
      task.template_id === templateId &&
      lastUsableDate(task) === night.day.date &&
      stillSpeaksFor(context, task, night) &&
      plantingIdsWateredBy(task).includes(resolved.planting.id),
  );
}

function stillSpeaksFor(context: GenerationContext, task: Task, night: FrostNight): boolean {
  return context.answered.has(task.id) || task.urgency === FROST_URGENCY_BY_LIKELIHOOD[night.band];
}

function notYetNamed(
  context: GenerationContext,
  templateId: TemplateId,
  night: FrostNight,
  plants: readonly ResolvedPlanting[],
): readonly ResolvedPlanting[] {
  const fresh = plants.filter(
    (resolved) => !namedOnAnOpenCard(context, templateId, night, resolved),
  );
  return fresh.length === 0 ? plants.slice(0, 1) : fresh;
}

function pushBringIns(builder: Builder, bringIns: ReadonlyMap<CalendarDay, BringIn>): void {
  for (const { night, carried } of bringIns.values()) {
    const fresh = notYetNamed(builder.context, BRING_IN_TEMPLATE, night, carried);
    const [card] = bringInCard(builder.context, fresh);
    if (card !== undefined) pushFrostCard(builder, card, night);
  }
}

function pushLastPickings(
  builder: Builder,
  lastPickings: ReadonlyMap<CalendarDay, LastPicking>,
): void {
  for (const { night, picking } of lastPickings.values()) {
    const fresh = notYetNamed(builder.context, LAST_PICKING_TEMPLATE, night, picking);
    const card = lastPickingCard(builder.context, fresh);
    if (card !== null) pushFrostCard(builder, card, night);
  }
}

function frostSpeakerIn(
  context: GenerationContext,
  group: readonly ResolvedPlanting[],
): ResolvedPlanting | null {
  let speaker: ResolvedPlanting | null = null;
  let sensitivity = -1;
  for (const resolved of group) {
    if (!needsFrostCover(context, resolved)) continue;
    const rank = FROST_TOLERANCE_VALUES.indexOf(
      frostToleranceAtStage(resolved.crop, resolved.planting),
    );
    if (rank <= sensitivity) continue;
    speaker = resolved;
    sensitivity = rank;
  }
  return speaker;
}

function heldByHeater(
  builder: Builder,
  resolved: ResolvedPlanting,
  { day, ahead }: NightOf,
): boolean {
  const profile = greenhouseProfileOf(builder.context.space);
  if (profile === null) return false;
  if (!heaterCoversNight(profile, ahead.temperature_min_c)) return false;
  hold(builder, 'frost.protect', resolved, heaterHoldReason(builder.context, profile, day), {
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

function heldForSilence(builder: Builder, resolved: ResolvedPlanting, day: ForecastDay): boolean {
  if (nightWasAnswered(day)) return false;
  hold(
    builder,
    'frost.protect',
    resolved,
    `too few hourly temperatures came for the night of ${day.date}, so nothing says whether it is frosty`,
    { aboutDay: day.date, said: NOTHING_SAID_ABOUT_THAT_NIGHT },
  );
  return true;
}

/** Raises one night's frost cards, and gives the plants that night is left to end. */
function raiseFrostCard(
  builder: Builder,
  frost: FrostGroup,
  day: ForecastDay,
): readonly ResolvedPlanting[] {
  const ahead = frostyNightAhead(day);
  if (ahead === null || heldByHeater(builder, frost.speaker, { day, ahead }))
    return NOTHING_GIVEN_UP;
  return pushFrostProtect(builder, frost, { day, ahead });
}

/**
 * Raises a card for each frosty night in reach rather than only the first, because the forecast can
 * fall silent before the second night and leave the gardener untold. A plant given up to a
 * likely frost is left out of the nights after it.
 */
function coverEveryFrostyNight(builder: Builder, frost: FrostGroup): void {
  let { group } = frost;
  for (const day of builder.context.forecast.days.inDateOrder()) {
    if (group.length === 0) return;
    if (heldForSilence(builder, frost.speaker, day)) continue;
    const givenUp = raiseFrostCard(builder, { ...frost, group }, day);
    group = group.filter((resolved) => !givenUp.includes(resolved));
  }
}

function frostTemplateFor(context: GenerationContext): TemplateId {
  return context.space.exposure === 'greenhouse'
    ? 'frost.protect.cover_greenhouse'
    : 'frost.protect.cover';
}

const SETS_FRUIT: StageKey = 'fruiting';

function hasSomethingToPick({ crop, planting }: ResolvedPlanting): boolean {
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
    (resolved) =>
      endsAtTheAutumnFrost(context.space, resolved.crop, resolved.planting) &&
      hasSomethingToPick(resolved),
  );
}

interface LastPicking {
  readonly night: FrostNight;
  readonly picking: ResolvedPlanting[];
}

interface BringIn {
  readonly night: FrostNight;
  readonly carried: ResolvedPlanting[];
}

interface FrostGroup {
  readonly speaker: ResolvedPlanting;
  readonly group: readonly ResolvedPlanting[];
  readonly lastPickings: Map<CalendarDay, LastPicking>;
  readonly bringIns: Map<CalendarDay, BringIn>;
}

interface FrostCard {
  readonly resolved: ResolvedPlanting;
  readonly ruleId: string;
  readonly templateId: TemplateId;
  readonly named: Record<string, SlotValue>;
  readonly variant: string;
}

function pickedFromLabel(context: GenerationContext, picking: readonly ResolvedPlanting[]): string {
  const containerIds = new Set(picking.map(({ planting }) => planting.container_id));
  const [only] = [...containerIds];
  return containerIds.size === 1 && only !== undefined
    ? containerLabel(context, only)
    : 'your garden';
}

function lastPickingCard(
  context: GenerationContext,
  picking: readonly ResolvedPlanting[],
): FrostCard | null {
  const [lead] = picking;
  if (lead === undefined) return null;
  const names = new Set(picking.map(({ crop }) => crop.common_name.toLowerCase()));
  return {
    resolved: lead,
    ruleId: LAST_PICKING_TEMPLATE,
    templateId: LAST_PICKING_TEMPLATE,
    named: {
      plant_names: namePhrase([...names]),
      container_label: pickedFromLabel(context, picking),
      [PLANTING_IDS_SLOT]: plantingIdsOf(picking),
    },
    variant: ':last_picking',
  };
}

function coverCards(
  context: GenerationContext,
  covered: readonly ResolvedPlanting[],
  { day, ahead }: NightOf,
): { readonly cards: readonly FrostCard[]; readonly carried: readonly ResolvedPlanting[] } {
  const needing = covered.filter(
    (resolved) =>
      needsFrostCover(context, resolved) &&
      frostReaches(context, resolved, day) &&
      !shrugsOffTheLow(resolved, ahead),
  );
  const staying = needing.filter((resolved) => !isCarriedIn(context, resolved));
  return {
    cards: coverCardFor(context, staying, {
      ruleId: 'frost.protect.cover',
      templateId: frostTemplateFor(context),
      variant: '',
    }),
    carried: needing.filter((resolved) => isCarriedIn(context, resolved)),
  };
}

function shrugsOffTheLow({ crop, planting }: ResolvedPlanting, ahead: NightAhead): boolean {
  return (
    frostToleranceAtStage(crop, planting) === 'half_hardy' &&
    ahead.temperature_min_c > killingLowC('half_hardy')
  );
}

function plantingIdsOf(plants: readonly ResolvedPlanting[]): string {
  return plants.map(({ planting }) => planting.id).join(',');
}

function bringInCard(
  context: GenerationContext,
  carried: readonly ResolvedPlanting[],
): readonly FrostCard[] {
  return coverCardFor(context, carried, {
    ruleId: BRING_IN_TEMPLATE,
    templateId: BRING_IN_TEMPLATE,
    variant: ':bring_in',
  }).map((card) => ({
    ...card,
    named: bringInNames(carried),
  }));
}

function bringInNames(carried: readonly ResolvedPlanting[]): Record<string, SlotValue> {
  const names = [...new Set(carried.map(({ crop }) => crop.common_name.toLowerCase()))];
  const every = namePhrase(names);
  return {
    plant_names: every.length <= BRING_IN_NAMES_MAX_CHARS ? every : headlineNames(names),
    carried_plant_names: every,
    [PLANTING_IDS_SLOT]: plantingIdsOf(carried),
  };
}

function headlineNames(names: readonly string[]): string {
  const [first, ...rest] = names;
  if (first === undefined) return BRING_IN_NAMES_FALLBACK;
  const short = `${first} and ${String(rest.length)} more`;
  return short.length <= BRING_IN_NAMES_MAX_CHARS ? short : BRING_IN_NAMES_FALLBACK;
}

function coverCardFor(
  context: GenerationContext,
  plants: readonly ResolvedPlanting[],
  card: Pick<FrostCard, 'ruleId' | 'templateId' | 'variant'>,
): readonly FrostCard[] {
  const speaker = frostSpeakerIn(context, plants);
  if (speaker === null) return [];
  const names = new Set(plants.map(({ crop }) => crop.common_name.toLowerCase()));
  const named = {
    plant_name: namePhrase([...names]),
    [PLANTING_IDS_SLOT]: plantingIdsOf(plants),
  };
  return [{ ...card, resolved: speaker, named }];
}

function frostCardsFor(
  context: GenerationContext,
  frost: FrostGroup,
  night: FrostNight,
): {
  readonly picking: readonly ResolvedPlanting[];
  readonly cards: readonly FrostCard[];
  readonly carried: readonly ResolvedPlanting[];
} {
  const picking = pickedBeforeTheFrost(context, frost.group, night.day.date);
  const covered =
    night.band === 'high'
      ? frost.group.filter((resolved) => !picking.includes(resolved))
      : frost.group;
  return { picking, ...coverCards(context, covered, night) };
}

function toleratesFrostAtStage({ crop, planting }: ResolvedPlanting): boolean {
  const tolerance = frostToleranceAtStage(crop, planting);
  return tolerance === 'very_hardy' || tolerance === 'hardy';
}

function nightsUntil(context: GenerationContext, day: ForecastDay): number {
  return daysAhead(context, day.date);
}

const NO_FROST_WINDOW_LEFT = null;

function frostWindow(start: Date, frostNight: Date): FamilyLimitedWindow | null {
  const end = addDays(frostNight, 1);
  const hours = (end.getTime() - start.getTime()) / MILLISECONDS_PER_HOUR;
  if (hours <= 0) return NO_FROST_WINDOW_LEFT;
  return { start, end, clamped: hours < WINDOW_BOUNDS_BY_FAMILY['frost.protect'].minHours };
}

const NOTHING_GIVEN_UP: readonly ResolvedPlanting[] = [];

function pushFrostProtect(
  builder: Builder,
  frost: FrostGroup,
  { day, ahead }: NightOf,
): readonly ResolvedPlanting[] {
  const { context } = builder;
  const resolved = frost.speaker;
  const band = ahead.frost_band === 'high' ? 'high' : 'elevated';
  const lookahead = FROST_LIKELIHOOD_LOOKAHEAD_DAYS[band];
  const frostNight = parseIsoDate(day.date);
  const nightsAway = nightsUntil(context, day);
  if (nightsAway > lookahead) {
    hold(
      builder,
      'frost.protect',
      resolved,
      `frost is ${String(Math.round(percentOf(ahead.frost_probability)))} percent likely on ${day.date}, which is ${String(nightsAway)} days out and beyond the ${String(lookahead)} day lookahead for the ${band} band`,
      { aboutDay: day.date },
    );
    return NOTHING_GIVEN_UP;
  }

  const bounds = frostWindow(passDay(context), frostNight);
  if (bounds === NO_FROST_WINDOW_LEFT) {
    hold(
      builder,
      'frost.protect',
      resolved,
      `frost is ${String(Math.round(percentOf(ahead.frost_probability)))} percent likely on ${day.date}, which is behind ${context.today}, the day this pass is standing on, so that night is already over`,
      { aboutDay: day.date },
    );
    return NOTHING_GIVEN_UP;
  }

  return pushFrostCards(builder, frost, { day, ahead, band, nightsAway, bounds });
}

interface NightOf {
  readonly day: ForecastDay;
  readonly ahead: NightAhead;
}

interface FrostNight extends NightOf {
  readonly band: 'high' | 'elevated';
  readonly nightsAway: number;
  readonly bounds: FamilyLimitedWindow;
}

function pushFrostCards(
  builder: Builder,
  frost: FrostGroup,
  night: FrostNight,
): readonly ResolvedPlanting[] {
  const { picking, cards, carried } = frostCardsFor(builder.context, frost, night);
  for (const card of cards) pushFrostCard(builder, card, night);
  rememberLastPicking(frost, night, picking);
  rememberBringIn(frost, night, carried);
  return night.band === 'high' ? picking : NOTHING_GIVEN_UP;
}

function isPickedOnAnEarlierNight(frost: FrostGroup, resolved: ResolvedPlanting): boolean {
  return [...frost.lastPickings.values()].some(({ picking }) => picking.includes(resolved));
}

function rememberLastPicking(
  frost: FrostGroup,
  night: FrostNight,
  ripe: readonly ResolvedPlanting[],
): void {
  const picking = ripe.filter((resolved) => !isPickedOnAnEarlierNight(frost, resolved));
  if (picking.length === 0) return;
  const existing = frost.lastPickings.get(night.day.date);
  if (existing === undefined)
    frost.lastPickings.set(night.day.date, { night, picking: [...picking] });
  else existing.picking.push(...picking);
}

function rememberBringIn(
  frost: FrostGroup,
  night: FrostNight,
  carried: readonly ResolvedPlanting[],
): void {
  if (carried.length === 0) return;
  const existing = frost.bringIns.get(night.day.date);
  if (existing === undefined) frost.bringIns.set(night.day.date, { night, carried: [...carried] });
  else existing.carried.push(...carried);
}

function pushFrostCard(builder: Builder, card: FrostCard, night: FrostNight): void {
  const { context } = builder;
  const { crop, planting } = card.resolved;
  const { day, ahead, band, bounds } = night;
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
        frost_probability_percent: Math.round(percentOf(ahead.frost_probability)),
        temperature_min: ahead.temperature_min_c,
      },
      urgency: FROST_URGENCY_BY_LIKELIHOOD[band],
      weather_dependent: true,
      window: bounds,
      window_clamped_to_band: bounds.clamped,
      justification: {
        crop_fields: [`stages.${planting.current_stage_key}.frost_tolerance_at_stage`],
        crop_version: crop.version,
        weather_rows: [weatherRowKey(context, day.date)],
        precondition: `frost probability on ${day.date} stays at or above the ${band} band`,
      },
    },
    card.variant,
  );
}
