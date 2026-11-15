import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  beginningFor,
  canBeBoughtAsPlants,
  capacityFor,
  plantCountFor,
  type StartingRoute,
} from '@trellis/task-engine';
import {
  type CalendarDay,
  containerBaseName,
  type ContainerDepthBand,
  type ContainerKind,
  type ContainerLengthBand,
  type ContainerType,
  isPlot,
  type Exposure,
  type GardenSpace,
  gardenSpaceSchema,
  type GrowLight,
  parseIsoDate,
  planterSides,
  type Planting,
  positiveInt,
  type PositiveInt,
  type SpacePlacement,
  type UnitPreferences,
  bandById,
  bandLabel,
  bedVolumeLitres,
  depthBands,
  figureOf,
  lengthBands,
} from '@trellis/domain';

import {
  greenhouseFrom,
  IT_IS_ALREADY_FILLED,
  purposeOf,
  sunHoursFrom,
  type AlreadyFilledAnswer,
  type ContainerPlan,
  type FoundPlace,
  type HowFarAlong,
  type OnboardingAnswers,
  type SunHoursAnswer,
} from '../model/onboarding-answers';
import {
  CONTAINER_PLURAL,
  CONTAINER_SINGULAR,
  CONTAINER_TYPE_NOUN,
  GREENHOUSE,
  INDOORS,
  BAND_JOINER,
  DEEPER_THAN,
  UNDER,
  EITHER_KIND,
  ofSoil,
} from './setup/onboarding-copy';
import { DEFAULT_SPACE_NAME, sentenceCase } from '../model/words';
import { struggleFrom } from './shortlist/shortlist-from';
import { indoorLightAnswered } from './shortlist/light';
import { alongFor, routeFor } from './setup/starting-route';
import { alreadyGrowingFields } from './already-growing';
import type { Struggle, StruggleKind } from './shortlist/shortlist';

export interface CompletedAnswers extends OnboardingAnswers {
  readonly place: FoundPlace;
  readonly exposure: Exposure;
  readonly timeInvestment: NonNullable<OnboardingAnswers['timeInvestment']>;
}

const ALWAYS_ASKED = ['place', 'exposure', 'timeInvestment'] as const;

const LIGHT_ASKED: Readonly<Record<Exposure, readonly (keyof OnboardingAnswers)[]>> = {
  outdoor: ['sunHours'],
  greenhouse: ['sunHours'],
  indoor: ['growLight'],
};

function greenhouseIsDescribed(answers: OnboardingAnswers): boolean {
  return answers.exposure !== 'greenhouse' || greenhouseFrom(answers) !== undefined;
}

function lightIsDescribed(answers: OnboardingAnswers): boolean {
  if (answers.exposure === null) return false;
  return LIGHT_ASKED[answers.exposure].every((key) => answers[key] !== null);
}

export function isComplete(
  answers: OnboardingAnswers,
  plans: readonly ContainerPlan[],
): answers is CompletedAnswers {
  if (ALWAYS_ASKED.some((key) => answers[key] === null)) return false;
  return greenhouseIsDescribed(answers) && lightIsDescribed(answers) && plans.length > 0;
}

const PLACEMENT_BY_EXPOSURE: Readonly<Record<Exposure, SpacePlacement>> = {
  outdoor: 'backyard',
  indoor: 'windowsill',
  greenhouse: 'greenhouse_interior',
};

export interface SpaceInput {
  readonly id: string;
  readonly answers: CompletedAnswers;
  readonly plans: readonly ContainerPlan[];
  readonly units: UnitPreferences;
  readonly takenNames: readonly string[];
  readonly plannedOn: CalendarDay;
  readonly catalogue: Readonly<Record<string, CropRecord>>;
}

interface BedSides {
  readonly lengthBand: ContainerLengthBand;
  readonly lengthCm: number;
  readonly widthBand: ContainerLengthBand;
  readonly widthCm: number;
}

interface Depth {
  readonly band: ContainerDepthBand;
  readonly cm: number;
}

function sidesOf(plan: ContainerPlan, units: UnitPreferences): BedSides | null {
  if (!isPlot(plan.kind) || plan.lengthBandId === null || plan.widthBandId === null) return null;
  const lengths = lengthBands(units.length);
  const long = bandById(lengths, plan.lengthBandId);
  const wide = bandById(lengths, plan.widthBandId);
  return {
    lengthBand: long.id,
    lengthCm: figureOf(long),
    widthBand: wide.id,
    widthCm: figureOf(wide),
  };
}

function planterFigures(
  plan: ContainerPlan,
  depth: Depth | null,
): Readonly<Record<string, number>> {
  if (isPlot(plan.kind) || plan.planterSize === null) return {};
  const sides = planterSides(plan.planterSize, plan.type);
  return depth === null
    ? sides
    : { ...sides, volume_l: bedVolumeLitres(sides.length_cm, sides.width_cm, depth.cm) };
}

function depthOf(plan: ContainerPlan, units: UnitPreferences): Depth | null {
  if (plan.depthBandId === null) return null;
  const depth = bandById(depthBands(units.length), plan.depthBandId);
  return { band: depth.id, cm: figureOf(depth) };
}

const FIRST_NUMBERED_NAME = 2;

function isTaken(name: string, taken: readonly string[]): boolean {
  const wanted = name.trim().toLowerCase();
  return taken.some((held) => held.trim().toLowerCase() === wanted);
}

function freeName(word: string, taken: readonly string[]): string {
  let name = word;
  for (let number = FIRST_NUMBERED_NAME; isTaken(name, taken); number += 1) {
    name = `${word} ${String(number)}`;
  }
  return name;
}

const PLACE_NAME: Readonly<Record<Exposure, string>> = {
  outdoor: DEFAULT_SPACE_NAME,
  indoor: INDOORS,
  greenhouse: GREENHOUSE,
};

export function spaceLabelForPlans(
  plans: readonly ContainerPlan[],
  taken: readonly string[],
  exposure: Exposure | null,
): string {
  if (plans.length === 0) return '';
  return freeName(PLACE_NAME[exposure ?? 'outdoor'], taken);
}

export function containerCountNoun(kind: ContainerKind | null, count: number): string {
  if (kind === null) return count === 1 ? EITHER_KIND.one : EITHER_KIND.many;
  return count === 1 ? CONTAINER_SINGULAR[kind] : CONTAINER_PLURAL[kind];
}

export function objectNoun(kind: ContainerKind, type: ContainerType | null, count: number): string {
  if (type === null) return containerCountNoun(kind, count);
  const noun = CONTAINER_TYPE_NOUN[type];
  return count === 1 ? noun.one : noun.many;
}

export function containerDepthLine(plan: ContainerPlan, units: UnitPreferences): string | null {
  if (plan.depthBandId === null) return null;
  const band = bandById(depthBands(units.length), plan.depthBandId);
  const label = bandLabel(band, units, UNDER, DEEPER_THAN, BAND_JOINER);
  return band.to === null ? label : ofSoil(label);
}

function spaceName(answers: CompletedAnswers, label: string): string {
  const given = answers.name?.trim() ?? '';
  return given === '' ? label : given;
}

const SOWN_FROM_SEED: readonly string[] = ['direct_sow', 'sow_indoor_transplant'];

function sourceOf(crop: CropRecord | undefined): 'seed' | 'seedling' {
  const methods: readonly string[] = crop?.sowing.propagation_methods ?? [];
  return methods.some((method) => SOWN_FROM_SEED.includes(method)) ? 'seed' : 'seedling';
}

function raisedUnderCoverFor(
  crop: CropRecord | undefined,
  source: 'seed' | 'seedling',
  route: StartingRoute | null = null,
): boolean | undefined {
  if (route !== null) return beginningFor(route).raisedUnderCover;
  if (source === 'seedling') return true;
  const methods: readonly string[] = crop?.sowing.propagation_methods ?? [];
  const direct = methods.includes('direct_sow');
  const under = methods.includes('sow_indoor_transplant');
  return direct === under ? undefined : under;
}

export function raisedUnderCoverField(
  crop: CropRecord | undefined,
  source: 'seed' | 'seedling',
  route: StartingRoute | null = null,
): { readonly raised_under_cover?: boolean } {
  const answer = raisedUnderCoverFor(crop, source, route);
  return answer === undefined ? {} : { raised_under_cover: answer };
}

const SOWING_ROUTE_SHUT: readonly StruggleKind[] = [
  'no_sowing_left',
  'too_late_this_year',
  'sown_outdoors_only',
];

export function sowingRouteIsShut(struggle: Struggle | null): boolean {
  return struggle !== null && SOWING_ROUTE_SHUT.includes(struggle.kind);
}

function sourceWhenSowingMayBeShut(
  crop: CropRecord,
  struggle: Struggle | null,
  exposure: Exposure,
): Planting['source'] {
  return sowingRouteIsShut(struggle) && canBeBoughtAsPlants(crop, exposure) ? 'seedling' : 'seed';
}

export function sourceForPick(
  crop: CropRecord | undefined,
  struggle: Struggle | null,
  exposure: Exposure,
  route: StartingRoute | null = null,
): Planting['source'] {
  if (route !== null) return beginningFor(route).source;
  if (crop === undefined || sourceOf(crop) === 'seedling') return 'seedling';
  return sourceWhenSowingMayBeShut(crop, struggle, exposure);
}

export function beginningOf(input: {
  readonly crop: CropRecord | undefined;
  readonly struggle: Struggle | null;
  readonly exposure: Exposure;
  readonly route: StartingRoute | null;
  readonly along: HowFarAlong | null;
  readonly kind: ContainerKind;
  readonly today: CalendarDay;
}): Pick<
  Planting,
  | 'source'
  | 'status'
  | 'current_stage_key'
  | 'stage_entered_on'
  | 'started_on'
  | 'raised_under_cover'
> {
  const { crop, struggle, exposure, route, along, kind, today } = input;
  if (crop !== undefined && along !== null) {
    return alreadyGrowingFields({ crop, along, kind, today });
  }
  const source = sourceForPick(crop, struggle, exposure, route);
  return {
    source,
    status: 'planned',
    current_stage_key: startingStageFor(source),
    stage_entered_on: today,
    ...raisedUnderCoverField(crop, source, route),
  };
}

export function startingStageFor(source: 'seed' | 'seedling'): 'sown' | 'seedling' {
  return source === 'seed' ? 'sown' : 'seedling';
}

// Open ground and a raised bed are one kind, so only this answer tells them apart.
export function filledAnswered(
  kind: ContainerKind,
  answer: AlreadyFilledAnswer | null,
): { readonly already_filled?: boolean } {
  if (!isPlot(kind) || answer === null) return {};
  return { already_filled: answer === IT_IS_ALREADY_FILLED };
}

function sunAnswered(answer: SunHoursAnswer | null): { readonly sun_hours_estimate?: number } {
  const hours = answer === null ? undefined : sunHoursFrom(answer);
  return hours === undefined ? {} : { sun_hours_estimate: hours };
}

function lightAnswered(answers: CompletedAnswers): {
  readonly grow_light: GrowLight;
} {
  const light = indoorLightAnswered(answers);
  if (light === undefined) return { grow_light: 'none' };
  return { grow_light: light.growLight };
}

type PlannedContainer = Parameters<typeof plantCountFor>[0]['container'] & { readonly id: string };

function bedFigures(
  sides: BedSides | null,
  depth: Depth | null,
): Readonly<Record<string, number | string>> {
  if (sides === null) return {};
  return {
    length_cm: sides.lengthCm,
    length_band: sides.lengthBand,
    width_cm: sides.widthCm,
    width_band: sides.widthBand,
    ...(depth === null
      ? {}
      : { volume_l: bedVolumeLitres(sides.lengthCm, sides.widthCm, depth.cm) }),
  };
}

function depthFigures(depth: Depth | null): Readonly<Record<string, number | string>> {
  return depth === null ? {} : { depth_cm: depth.cm, depth_band: depth.band };
}

export function defaultContainerName(
  held: { readonly kind: ContainerKind; readonly type?: ContainerType | null | undefined },
  taken: readonly string[],
): string {
  const base = sentenceCase(containerBaseName(held));
  const numbered = (name: string): boolean =>
    name.startsWith(`${base} `) && /^\d+$/.test(name.slice(base.length + 1));
  if (!taken.includes(base) && !taken.some(numbered)) return base;
  let ordinal = 1;
  while (taken.includes(`${base} ${String(ordinal)}`)) ordinal += 1;
  return `${base} ${String(ordinal)}`;
}

function defaultNamesFor(plans: readonly ContainerPlan[]): readonly string[] {
  const bases = plans.map((plan) => sentenceCase(containerBaseName(plan)));
  return bases.map((base, at) => {
    if (bases.filter((other) => other === base).length === 1) return base;
    return `${base} ${String(bases.slice(0, at + 1).filter((other) => other === base).length)}`;
  });
}

export function savedContainerName(plan: ContainerPlan, plans: readonly ContainerPlan[]): string {
  return defaultNamesFor(plans)[plans.indexOf(plan)] ?? sentenceCase(containerBaseName(plan));
}

export function shownContainerName(plan: ContainerPlan, plans: readonly ContainerPlan[]): string {
  const saved = savedContainerName(plan, plans);
  if (plan.count === 1) return saved;
  return sentenceCase(objectNoun(plan.kind, plan.type, plan.count));
}

export function numberedContainerName(
  plan: ContainerPlan,
  plans: readonly ContainerPlan[],
): string | null {
  const given = plan.name?.trim() ?? '';
  const name = given === '' ? savedContainerName(plan, plans) : given;
  return /^\D.* \d+$/.test(name) ? name : null;
}

function containerName(plan: ContainerPlan, derived: string): string {
  const given = plan.name?.trim() ?? '';
  return given === '' ? derived : given;
}

function containerFrom(
  plan: ContainerPlan,
  id: string,
  units: UnitPreferences,
  derived: string,
): PlannedContainer {
  const depth = depthOf(plan, units);
  return {
    id,
    kind: plan.kind,
    ...(plan.type === null ? {} : { type: plan.type }),
    ...filledAnswered(plan.kind, plan.alreadyFilled),
    label: containerName(plan, derived),
    ...depthFigures(depth),
    ...bedFigures(sidesOf(plan, units), depth),
    ...planterFigures(plan, depth),
    quantity: positiveInt(plan.count),
  };
}

export function plantCountIn(
  plan: ContainerPlan,
  crop: CropRecord | undefined,
  units: UnitPreferences,
): PositiveInt {
  return plantCountFor({
    container: containerFrom(plan, plan.key, units, sentenceCase(containerBaseName(plan))),
    crop,
    sharing: plan.slugs.length,
  });
}

export function plantCountKnownIn(
  plan: ContainerPlan,
  crop: CropRecord | undefined,
  units: UnitPreferences,
): PositiveInt | null {
  const { basis } = capacityFor({
    container: containerFrom(plan, plan.key, units, sentenceCase(containerBaseName(plan))),
    crop,
    sharing: plan.slugs.length,
  });
  const unsizedBed = isPlot(plan.kind) && basis === 'one_for_each_container';
  return unsizedBed ? null : plantCountIn(plan, crop, units);
}

export function spaceFrom(input: SpaceInput): GardenSpace {
  const { id, answers, plans, units } = input;
  const derived = defaultNamesFor(plans);
  const containers = plans.map((plan, at) =>
    containerFrom(plan, `${id}-container-${String(at)}`, units, derived[at] ?? ''),
  );
  const name = spaceName(answers, spaceLabelForPlans(plans, input.takenNames, answers.exposure));
  const purpose = purposeOf(answers);
  return gardenSpaceSchema.parse({
    id,
    name,
    exposure: answers.exposure,
    placement: PLACEMENT_BY_EXPOSURE[answers.exposure],
    location: answers.place.location,
    ...(answers.exposure === 'indoor' ? {} : sunAnswered(answers.sunHours)),
    purpose,
    shade_level: 'none',
    ...lightAnswered(answers),
    greenhouse: greenhouseFrom(answers),
    containers,
    plantings: plans.flatMap((plan, at) =>
      plan.slugs.map((slug) =>
        chosenPlanting({
          id,
          container: containers[at],
          slug,
          input,
          plan,
        }),
      ),
    ),
  });
}

interface ChosenPlantingInput {
  readonly id: string;
  readonly container: PlannedContainer | undefined;
  readonly slug: string;
  readonly input: SpaceInput;
  readonly plan: ContainerPlan;
}

function chosenPlanting(chosen: ChosenPlantingInput): unknown {
  const { id, container, slug, input, plan } = chosen;
  if (container === undefined) throw new Error(`${slug} has no container to grow in.`);
  const crop = input.catalogue[slug];
  const struggle =
    crop === undefined
      ? null
      : struggleFrom(input.answers, input.units, crop, parseIsoDate(input.plannedOn), plan);
  const route = routeFor(input.answers.routes, slug);
  return {
    id: `${id}-${slug}`,
    container_id: container.id,
    crop_slug: slug,
    quantity: plantCountIn(plan, crop, input.units),
    ...beginningOf({
      crop,
      struggle,
      exposure: input.answers.exposure,
      route,
      along: alongFor(input.answers.routes, slug),
      kind: plan.kind,
      today: input.plannedOn,
    }),
  };
}
