import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  beginningFor,
  canBeBoughtAsPlants,
  plantCountFor,
  type StartingRoute,
} from '@trellis/task-engine';
import {
  type CalendarDay,
  type ContainerDepthBand,
  type ContainerKind,
  type ContainerLengthBand,
  type ContainerType,
  isPlot,
  type Exposure,
  type GardenSpace,
  gardenSpaceSchema,
  type GreenhouseProfile,
  type GreenhouseStructure,
  type GrowLight,
  parseIsoDate,
  type Planting,
  positiveInt,
  type PositiveInt,
  type SpacePlacement,
  type UnitPreferences,
} from '@trellis/domain';

import {
  aspectFrom,
  IT_IS_ALREADY_FILLED,
  materialFor,
  sunHoursFrom,
  type AlreadyFilledAnswer,
  type ContainerPlan,
  type FoundPlace,
  type OnboardingAnswers,
  type SunHoursAnswer,
} from '../model/answers';
import { bandById, bedVolumeLitres, depthBands, figureOf, lengthBands, lengthIn } from './bands';
import {
  aboutDeep,
  CONTAINER_PLURAL,
  CONTAINER_SINGULAR,
  CONTAINER_TYPE_NOUN,
  PLANTERS_AND_BEDS,
  containerAtDepthPhrase,
  containerPhrase,
  containerSentence,
  EITHER_KIND,
  MATERIAL_LABEL,
} from './onboarding-copy';
import { struggleFrom } from './facts';
import { indoorLightAnswered } from './light';
import { routeFor } from './route';
import type { Struggle, StruggleKind } from './shortlist';

export interface CompletedAnswers extends OnboardingAnswers {
  readonly place: FoundPlace;
  readonly exposure: Exposure;
  readonly timeInvestment: NonNullable<OnboardingAnswers['timeInvestment']>;
}

const ALWAYS_ASKED = ['place', 'exposure', 'timeInvestment'] as const;

const LIGHT_ASKED: Readonly<Record<Exposure, readonly (keyof OnboardingAnswers)[]>> = {
  outdoor: ['sunHours'],
  greenhouse: ['sunHours'],
  indoor: ['window', 'growLight'],
};

function greenhouseIsDescribed(answers: OnboardingAnswers): boolean {
  return answers.exposure !== 'greenhouse' || answers.greenhouseStructure !== null;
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

function greenhouseProfileOf(structure: GreenhouseStructure): GreenhouseProfile {
  return {
    structure,
    heating: 'none',
    ventilation: 'manual_vents_only',
    shading: 'none',
    thermometer: 'none',
  };
}

export interface SpaceInput {
  readonly id: string;
  readonly answers: CompletedAnswers;
  readonly plans: readonly ContainerPlan[];
  readonly units: UnitPreferences;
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

function depthOf(plan: ContainerPlan, units: UnitPreferences): Depth | null {
  if (plan.depthBandId === null) return null;
  const depth = bandById(depthBands(units.length), plan.depthBandId);
  return { band: depth.id, cm: figureOf(depth) };
}

function spaceLabelFor(kind: ContainerKind, count: number): string {
  return containerPhrase(count, containerCountNoun(kind, count));
}

export function spaceLabelForPlans(plans: readonly ContainerPlan[]): string {
  const kinds = new Set(plans.map((plan) => plan.kind));
  const [only] = [...kinds];
  if (only === undefined) return '';
  if (kinds.size > 1) return PLANTERS_AND_BEDS;
  return spaceLabelFor(
    only,
    plans.reduce((sum, plan) => sum + plan.count, 0),
  );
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

export function containerSentenceFor(plan: ContainerPlan, units: UnitPreferences): string {
  const depth = depthOf(plan, units);
  const { material } = materialFor(plan.kind, plan.material);
  const said = [
    ...(depth === null ? [] : [aboutDeep(lengthIn(depth.cm, units))]),
    ...(material === undefined ? [] : [MATERIAL_LABEL[material].toLowerCase()]),
  ];
  return containerSentence(plan.count, objectNoun(plan.kind, plan.type, plan.count), said);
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

export function sourceForPick(
  crop: CropRecord | undefined,
  struggle: Struggle | null,
  route: StartingRoute | null = null,
): Planting['source'] {
  if (route !== null) return beginningFor(route).source;
  if (crop === undefined || sourceOf(crop) === 'seedling') return 'seedling';
  const shut = struggle !== null && SOWING_ROUTE_SHUT.includes(struggle.kind);
  return shut && canBeBoughtAsPlants(crop) ? 'seedling' : 'seed';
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
  readonly aspect_degrees?: number;
  readonly grow_light: GrowLight;
} {
  const light = indoorLightAnswered(answers);
  if (light === undefined) return { grow_light: 'none' };
  const aspect = aspectFrom(light.window);
  return {
    ...(aspect === undefined ? {} : { aspect_degrees: aspect }),
    grow_light: light.growLight,
  };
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

export function containerLabelFor(
  kind: ContainerKind,
  count: number,
  depthCm: number | null,
  units: UnitPreferences,
): string {
  const noun = containerCountNoun(kind, count);
  const phrase =
    depthCm === null
      ? containerPhrase(count, noun)
      : containerAtDepthPhrase(count, noun, lengthIn(depthCm, units));
  return phrase.toLowerCase();
}

export function derivedContainerLabel(plan: ContainerPlan, units: UnitPreferences): string {
  return containerLabelFor(plan.kind, plan.count, depthOf(plan, units)?.cm ?? null, units);
}

function containerName(plan: ContainerPlan, units: UnitPreferences): string {
  const given = plan.name?.trim() ?? '';
  return given === '' ? derivedContainerLabel(plan, units) : given;
}

function containerFrom(plan: ContainerPlan, id: string, units: UnitPreferences): PlannedContainer {
  const depth = depthOf(plan, units);
  return {
    id,
    kind: plan.kind,
    ...(plan.type === null ? {} : { type: plan.type }),
    ...materialFor(plan.kind, plan.material),
    ...filledAnswered(plan.kind, plan.alreadyFilled),
    label: containerName(plan, units),
    ...depthFigures(depth),
    ...bedFigures(sidesOf(plan, units), depth),
    quantity: positiveInt(plan.count),
  };
}

export function plantCountIn(
  plan: ContainerPlan,
  crop: CropRecord | undefined,
  units: UnitPreferences,
): PositiveInt {
  return plantCountFor({
    container: containerFrom(plan, plan.key, units),
    crop,
    sharing: plan.slugs.length,
  });
}

export function spaceFrom(input: SpaceInput): GardenSpace {
  const { id, answers, plans, units } = input;
  const containers = plans.map((plan, at) =>
    containerFrom(plan, `${id}-container-${String(at)}`, units),
  );
  const name = spaceName(answers, spaceLabelForPlans(plans));
  return gardenSpaceSchema.parse({
    id,
    name,
    exposure: answers.exposure,
    placement: PLACEMENT_BY_EXPOSURE[answers.exposure],
    location: answers.place.location,
    ...(answers.exposure === 'indoor' ? {} : sunAnswered(answers.sunHours)),
    shade_level: 'none',
    ...lightAnswered(answers),
    greenhouse:
      answers.greenhouseStructure === null
        ? undefined
        : greenhouseProfileOf(answers.greenhouseStructure),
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
  const source = sourceForPick(crop, struggle, route);
  return {
    id: `${id}-${slug}`,
    container_id: container.id,
    crop_slug: slug,
    quantity: plantCountIn(plan, crop, input.units),
    source,
    status: 'planned',
    current_stage_key: startingStageFor(source),
    stage_entered_on: input.plannedOn,
    ...raisedUnderCoverField(crop, source, route),
  };
}
