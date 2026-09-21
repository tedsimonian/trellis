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
  isPlot,
  type Exposure,
  type GardenSpace,
  gardenSpaceSchema,
  type GreenhouseProfile,
  type GreenhouseStructure,
  parseIsoDate,
  type Planting,
  positiveInt,
  type SpacePlacement,
  type UnitPreferences,
} from '@trellis/domain';

import {
  IT_IS_ALREADY_FILLED,
  materialFor,
  sunHoursFrom,
  type AlreadyFilledAnswer,
  type ContainerPlan,
  type FoundPlace,
  type OnboardingAnswers,
  type SunHoursAnswer,
} from '../model/answers';
import { bandById, bedVolumeLitres, depthBands, figureOf, lengthBands } from './bands';
import {
  CONTAINER_PLURAL,
  CONTAINER_SINGULAR,
  containerDepthLabel,
  containerPhrase,
  containerSetPhrase,
  type ContainerCount,
} from './onboarding-copy';
import { depthWordsFor } from './band-choices';
import { struggleFrom } from './facts';
import { planIsComplete } from './recommend';
import { routeFor } from './route';
import type { Struggle, StruggleKind } from './shortlist';

export interface CompletedAnswers extends OnboardingAnswers {
  readonly place: FoundPlace;
  readonly exposure: Exposure;
  readonly sunHours: SunHoursAnswer;
  readonly timeInvestment: NonNullable<OnboardingAnswers['timeInvestment']>;
}

const ALWAYS_ASKED = ['place', 'exposure', 'sunHours', 'timeInvestment'] as const;

function greenhouseIsDescribed(answers: OnboardingAnswers): boolean {
  return answers.exposure !== 'greenhouse' || answers.greenhouseStructure !== null;
}

function containersAreDescribed(plans: readonly ContainerPlan[]): boolean {
  return plans.length > 0 && plans.every(planIsComplete);
}

export function isComplete(
  answers: OnboardingAnswers,
  plans: readonly ContainerPlan[],
): answers is CompletedAnswers {
  if (ALWAYS_ASKED.some((key) => answers[key] === null)) return false;
  return greenhouseIsDescribed(answers) && containersAreDescribed(plans);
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

interface ContainerSize {
  readonly depthBand: ContainerDepthBand;
  readonly depthCm: number;
  readonly sides: BedSides | null;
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

function sizeOf(plan: ContainerPlan, units: UnitPreferences): ContainerSize {
  if (plan.depthBandId === null) throw new Error('A container with no depth to root in.');
  const depth = bandById(depthBands(units.length), plan.depthBandId);
  return { depthBand: depth.id, depthCm: figureOf(depth), sides: sidesOf(plan, units) };
}

export function spaceLabelFor(kind: ContainerKind, count: number): string {
  return containerPhrase(count, containerCountNoun(kind, count));
}

const KIND_ORDER: readonly ContainerKind[] = ['container', 'plot'];

export function spaceLabelForPlans(plans: readonly ContainerPlan[]): string {
  const parts: ContainerCount[] = KIND_ORDER.flatMap((kind) => {
    const count = plans
      .filter((plan) => plan.kind === kind)
      .reduce((sum, plan) => sum + plan.count, 0);
    return count === 0 ? [] : [{ count, noun: containerCountNoun(kind, count) }];
  });
  return containerSetPhrase(parts);
}

export function containerCountNoun(kind: ContainerKind | null, count: number): string {
  const named = kind ?? 'container';
  return count === 1 ? CONTAINER_SINGULAR[named] : CONTAINER_PLURAL[named];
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
function filledAnswered(
  kind: ContainerKind,
  answer: AlreadyFilledAnswer | null,
): { readonly already_filled?: boolean } {
  if (!isPlot(kind) || answer === null) return {};
  return { already_filled: answer === IT_IS_ALREADY_FILLED };
}

function sunAnswered(answer: SunHoursAnswer): { readonly sun_hours_estimate?: number } {
  const hours = sunHoursFrom(answer);
  return hours === undefined ? {} : { sun_hours_estimate: hours };
}

type PlannedContainer = Parameters<typeof plantCountFor>[0]['container'] & { readonly id: string };

function bedFigures(
  sides: BedSides | null,
  depthCm: number,
): Readonly<Record<string, number | string>> {
  if (sides === null) return {};
  return {
    length_cm: sides.lengthCm,
    length_band: sides.lengthBand,
    width_cm: sides.widthCm,
    width_band: sides.widthBand,
    volume_l: bedVolumeLitres(sides.lengthCm, sides.widthCm, depthCm),
  };
}

function containerFrom(plan: ContainerPlan, id: string, units: UnitPreferences): PlannedContainer {
  const { depthBand, depthCm, sides } = sizeOf(plan, units);
  const label = containerDepthLabel(
    spaceLabelFor(plan.kind, plan.count),
    depthWordsFor(depthBand, units),
  );
  return {
    id,
    kind: plan.kind,
    ...materialFor(plan.kind, plan.material),
    ...filledAnswered(plan.kind, plan.alreadyFilled),
    label: label.toLowerCase(),
    depth_cm: depthCm,
    depth_band: depthBand,
    ...bedFigures(sides, depthCm),
    quantity: positiveInt(plan.count),
  };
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
    ...sunAnswered(answers.sunHours),
    shade_level: 'none',
    grow_light: 'none',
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
          sharing: plan.slugs.length,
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
  readonly sharing: number;
}

function chosenPlanting(chosen: ChosenPlantingInput): unknown {
  const { id, container, slug, input, plan, sharing } = chosen;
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
    quantity: plantCountFor({ container, crop, sharing }),
    source,
    status: 'planned',
    current_stage_key: startingStageFor(source),
    stage_entered_on: input.plannedOn,
    ...raisedUnderCoverField(crop, source, route),
  };
}
