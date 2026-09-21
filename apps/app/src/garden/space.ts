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
  type FoundPlace,
  type OnboardingAnswers,
  type SunHoursAnswer,
} from '../model/answers';
import { bandById, bedVolumeLitres, depthBands, figureOf, lengthBands } from './bands';
import { CONTAINER_PLURAL, CONTAINER_SINGULAR, containerPhrase } from './onboarding-copy';
import { struggleFrom } from './facts';
import { routeFor } from './route';
import type { Struggle, StruggleKind } from './shortlist';

export interface CompletedAnswers extends OnboardingAnswers {
  readonly place: FoundPlace;
  readonly exposure: Exposure;
  readonly containerKind: NonNullable<OnboardingAnswers['containerKind']>;
  readonly count: number;
  readonly depthBandId: string;
  readonly sunHours: SunHoursAnswer;
  readonly timeInvestment: NonNullable<OnboardingAnswers['timeInvestment']>;
}

const ALWAYS_ASKED = [
  'place',
  'exposure',
  'containerKind',
  'count',
  'depthBandId',
  'sunHours',
  'timeInvestment',
] as const;

export function isComplete(answers: OnboardingAnswers): answers is CompletedAnswers {
  if (ALWAYS_ASKED.some((key) => answers[key] === null)) return false;
  if (answers.exposure === 'greenhouse' && answers.greenhouseStructure === null) return false;
  return answers.containerKind === null || kindIsDescribed(answers, answers.containerKind);
}

function kindIsDescribed(answers: OnboardingAnswers, kind: ContainerKind): boolean {
  if (!isPlot(kind)) return answers.material !== null;
  return (
    answers.lengthBandId !== null && answers.widthBandId !== null && answers.alreadyFilled !== null
  );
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
  readonly units: UnitPreferences;
  readonly plannedOn: CalendarDay;
  readonly catalogue: Readonly<Record<string, CropRecord>>;
}

interface ContainerSize {
  readonly depthBand: ContainerDepthBand;
  readonly depthCm: number;
  readonly lengthBand: ContainerLengthBand | null;
  readonly lengthCm: number | null;
  readonly widthBand: ContainerLengthBand | null;
  readonly widthCm: number | null;
}

function sizeOf(answers: CompletedAnswers, units: UnitPreferences): ContainerSize {
  const lengths = lengthBands(units.length);
  const depth = bandById(depthBands(units.length), answers.depthBandId);
  const depthAnswer = { depthBand: depth.id, depthCm: figureOf(depth) };
  if (
    !isPlot(answers.containerKind) ||
    answers.lengthBandId === null ||
    answers.widthBandId === null
  ) {
    return { ...depthAnswer, lengthBand: null, lengthCm: null, widthBand: null, widthCm: null };
  }
  const long = bandById(lengths, answers.lengthBandId);
  const wide = bandById(lengths, answers.widthBandId);
  return {
    ...depthAnswer,
    lengthBand: long.id,
    lengthCm: figureOf(long),
    widthBand: wide.id,
    widthCm: figureOf(wide),
  };
}

export function spaceLabelFor(kind: ContainerKind, count: number): string {
  return containerPhrase(count, containerCountNoun(kind, count));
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

export function spaceFrom(input: SpaceInput): GardenSpace {
  const { id, answers, units } = input;
  const { depthBand, depthCm, lengthBand, lengthCm, widthBand, widthCm } = sizeOf(answers, units);
  const containerId = `${id}-container`;
  const label = spaceLabelFor(answers.containerKind, answers.count);
  const name = spaceName(answers, label);
  const container = {
    id: containerId,
    kind: answers.containerKind,
    ...materialFor(answers.containerKind, answers.material),
    ...filledAnswered(answers.containerKind, answers.alreadyFilled),
    label: label.toLowerCase(),
    depth_cm: depthCm,
    depth_band: depthBand,
    ...(lengthBand === null || widthBand === null || lengthCm === null || widthCm === null
      ? {}
      : {
          length_cm: lengthCm,
          length_band: lengthBand,
          width_cm: widthCm,
          width_band: widthBand,
          volume_l: bedVolumeLitres(lengthCm, widthCm, depthCm),
        }),
    quantity: positiveInt(answers.count),
  };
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
    containers: [container],
    plantings: answers.picks.map((slug) =>
      chosenPlanting({
        id,
        containerId,
        container,
        slug,
        input,
        sharing: answers.picks.length,
      }),
    ),
  });
}

interface ChosenPlantingInput {
  readonly id: string;
  readonly containerId: string;
  readonly container: Parameters<typeof plantCountFor>[0]['container'];
  readonly slug: string;
  readonly input: SpaceInput;
  readonly sharing: number;
}

function chosenPlanting(chosen: ChosenPlantingInput): unknown {
  const { id, containerId, container, slug, input, sharing } = chosen;
  const crop = input.catalogue[slug];
  const struggle =
    crop === undefined
      ? null
      : struggleFrom(input.answers, input.units, crop, parseIsoDate(input.plannedOn));
  const route = routeFor(input.answers.routes, slug);
  const source = sourceForPick(crop, struggle, route);
  return {
    id: `${id}-${slug}`,
    container_id: containerId,
    crop_slug: slug,
    quantity: plantCountFor({ container, crop, sharing }),
    source,
    status: 'planned',
    current_stage_key: startingStageFor(source),
    stage_entered_on: input.plannedOn,
    ...raisedUnderCoverField(crop, source, route),
  };
}
