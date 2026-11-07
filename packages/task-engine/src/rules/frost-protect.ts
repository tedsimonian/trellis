import { type CropRecord } from '@trellis/crop-schema/pure';
import {
  addDays,
  type CalendarDay,
  facesTheOutdoorNight,
  type ForecastDay,
  FROST_BAND_LOOKAHEAD_DAYS,
  FROST_TOLERANCE_VALUES,
  type FrostAnsweredDay,
  type FrostBand,
  type FrostTolerance,
  frostWasAnswered,
  type GardenSpace,
  type GreenhouseProfile,
  keepsAnOutdoorSeason,
  MILLISECONDS_PER_HOUR,
  parseIsoDate,
  percentOf,
  type Planting,
  type SlotValue,
  type StageKey,
  type Urgency,
  WINDOW_BOUNDS_BY_FAMILY,
} from '@trellis/domain';
import { type GenerationContext, passDay, type ResolvedPlanting } from '../context.js';
import { namePhrase } from '../crop-copy.js';
import { carriesOverBetweenSeasons } from '../finished.js';
import { isAnAutumnNight, isFrostyNight, type FreezeKilledTolerance } from '../frost-anchor.js';
import { frostNightPhrase } from '../frost-night.js';
import { greenhouseProfileOf, heaterCoversNight } from '../greenhouse.js';
import { isUnderCover } from '../stage.js';
import { containerKey } from '../subject.js';
import { type BandedWindow } from '../window-band.js';
import {
  type Builder,
  containerLabel,
  daysAhead,
  groupedBy,
  growsInAPlanter,
  hold,
  push,
  stageFor,
  stageWanting,
  stated,
  weatherRowKey,
} from './builder.js';
import { frostToleranceAtStage } from './cold-night.js';
import { hardeningRunOf, hardensOffHere } from './harden-off.js';

const FROST_URGENCY_BY_BAND: Readonly<Record<'elevated' | 'high', Urgency>> = {
  high: 5,
  elevated: 4,
};

export function frostUrgencyForBand(band: FrostBand): Urgency | null {
  return band === 'high' || band === 'elevated' ? FROST_URGENCY_BY_BAND[band] : null;
}

const NOTHING_SAID_ABOUT_THAT_NIGHT = "the forecast didn't say if that night would be frosty";

function facesTheNight(context: GenerationContext, item: ResolvedPlanting): boolean {
  const { exposure } = context.space;
  if (item.planting.status !== 'active') return false;
  if (!facesTheOutdoorNight(exposure)) return false;
  // By dawn an unheated greenhouse sits close to the outdoor minimum, so a frost reaches under it.
  if (exposure === 'greenhouse') return true;
  return !isUnderCover(item.crop, item.planting);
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

export function ruleFrostProtect(builder: Builder, items: readonly ResolvedPlanting[]): void {
  const lastPickings = new Map<string, LastPicking>();
  for (const group of groupedBy(items, containerKey)) {
    const speaker = frostSpeakerIn(builder.context, group);
    if (speaker !== null) coverFirstFrostyNight(builder, { speaker, group, lastPickings });
  }
  pushLastPickings(builder, lastPickings);
}

function pushLastPickings(builder: Builder, lastPickings: ReadonlyMap<string, LastPicking>): void {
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
      `frost is ${String(Math.round(percentOf(day.frost_probability)))} percent likely on ${day.date}, which is ${String(nightsAway)} days out and beyond the ${String(lookahead)} day lookahead for the ${band} band`,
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
      `frost is ${String(Math.round(percentOf(day.frost_probability)))} percent likely on ${day.date}, which is behind ${context.today}, the day this pass is standing on, so that night is already over`,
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
  rememberLastPicking(frost, night, picking);
  return cards.length > 0 || picking.length > 0;
}

function rememberLastPicking(
  frost: FrostGroup,
  night: FrostNight,
  picking: readonly ResolvedPlanting[],
): void {
  if (picking.length === 0) return;
  const held = frost.lastPickings.get(night.day.date);
  if (held === undefined) frost.lastPickings.set(night.day.date, { night, picking: [...picking] });
  else held.picking.push(...picking);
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
        frost_probability_percent: Math.round(percentOf(day.frost_probability)),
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
