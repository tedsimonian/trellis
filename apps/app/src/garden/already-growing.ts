import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  containerFactsOf,
  isUnderCover,
  plantCountFor,
  stagePlantedOutFrom,
  standingOn,
} from '@trellis/task-engine';
import {
  type CalendarDay,
  type ClimateCell,
  type Container,
  CONTAINER_KIND_NAMES,
  type GardenSpace,
  type ContainerKind,
  isFinalPosition,
  type Planting,
  positiveInt,
  readinessMarkFor,
  type StageKey,
} from '@trellis/domain';

import {
  type GrowingAnswer,
  HOW_FAR_ALONG_ANSWERS,
  type HowFarAlong,
  JUST_STARTED,
  SOMETHING_IS_ALREADY_GROWING,
} from '../model/onboarding-answers';
import { stageLabel } from './copy';
import { READY_TO_PICK } from './setup/onboarding-copy';
import { conditionsFor, firstUnmet } from './shortlist/conditions';
import { indoorLightOf } from './shortlist/light';
import type { QuestionId } from './questions';
import {
  maturityOf,
  type CatalogueRow,
  type Shortlist,
  type ShortlistRow,
  type SpaceFacts,
  type StruggleKind,
} from './shortlist/shortlist';

const SETTLED_BY_BEING_IN_THE_GROUND: Readonly<Record<StruggleKind, boolean>> = {
  runs_past_your_season: false,
  needs_to_be_outside: false,
  wrong_container: false,
  not_deep_enough: false,
  wrong_fill: false,
  not_enough_sun: false,
  needs_a_grow_light: false,
  too_late_this_year: true,
  no_sowing_left: true,
  no_sowing_to_stand_behind: true,
  sown_outdoors_only: true,
  never_reaches_the_ground: true,
};

export function opensTheGrowingList(id: QuestionId, value: string): boolean {
  return id === 'alreadyGrowing' && value === SOMETHING_IS_ALREADY_GROWING;
}

interface GrowingListInput {
  readonly catalogue: readonly CropRecord[];
  readonly facts: SpaceFacts;
  readonly depthOf: (centimetres: number) => string;
  readonly containerName: string;
}

function byName(a: { readonly crop: CropRecord }, b: { readonly crop: CropRecord }): number {
  return a.crop.common_name.localeCompare(b.crop.common_name);
}

function growingList(input: GrowingListInput): Shortlist {
  const { facts, depthOf, containerName } = input;
  const everyCrop: readonly CatalogueRow[] = input.catalogue
    .map((crop) => ({ crop, report: conditionsFor({ crop, facts, depthOf, containerName }) }))
    .sort(byName);

  const fits: ShortlistRow[] = [];
  const struggles: ShortlistRow[] = [];
  for (const { crop, report } of everyCrop) {
    const struggle = firstUnmet(report);
    if (struggle === null || SETTLED_BY_BEING_IN_THE_GROUND[struggle.kind]) {
      fits.push({ crop, reason: `${maturityOf(crop)}.`, report, struggle: null });
    } else {
      struggles.push({ crop, reason: struggle.reason, report, struggle });
    }
  }
  return {
    offered: [],
    fits: fits.sort(byName),
    struggles: struggles.sort(byName),
    catalogue: everyCrop,
    size: 0,
    place: facts,
    forSpring: false,
    offeredNothingBecause: null,
  };
}

export interface ContainerGrowingInput {
  readonly space: GardenSpace;
  readonly container: Container;
  readonly climate: ClimateCell;
  readonly catalogue: readonly CropRecord[];
  readonly depthOf: (centimetres: number) => string;
  readonly today: Date;
}

export function growingListForContainer(input: ContainerGrowingInput): Shortlist {
  return growingList({
    catalogue: input.catalogue,
    facts: {
      exposure: input.space.exposure,
      greenhouse: input.space.greenhouse,
      containers: [containerFactsOf(input.container)],
      sunHours: input.space.sun_hours_estimate,
      light: indoorLightOf(input.space),
      climate: input.climate,
      today: input.today,
    },
    depthOf: input.depthOf,
    containerName: CONTAINER_KIND_NAMES[input.container.kind],
  });
}

const STAGE_ASKED: Readonly<Record<HowFarAlong, StageKey>> = {
  small: 'seedling',
  flowering: 'flowering',
  fruiting: 'fruiting',
  ready: 'harvest',
};

export function wasAlreadyGrowing(planting: Planting): boolean {
  return planting.source === 'seedling' && readinessMarkFor(planting, 'plant') !== 'have_it';
}

export interface AddAgain {
  readonly cropSlug: string;
  readonly along: HowFarAlong;
  readonly underCover: boolean;
  readonly stageKey: StageKey;
}

function stageIndexOf(crop: CropRecord, stageKey: StageKey): number {
  return crop.stages.findIndex((stage) => stage.stage_key === stageKey);
}

function stageWhenEnded(crop: CropRecord, planting: Planting): StageKey {
  const endedOn = planting.ended_said_on ?? planting.ended_on;
  if (planting.started_on === undefined || endedOn === undefined) return planting.current_stage_key;
  return standingOn(crop, { ...planting, status: 'active' }, endedOn).stageKey;
}

export function addAgainOf(crop: CropRecord, planting: Planting): AddAgain {
  const endedAt = stageWhenEnded(crop, planting);
  const reachedAt = stageIndexOf(crop, endedAt);
  const reached = alongOffered(crop).filter(
    (along) => stageIndexOf(crop, STAGE_ASKED[along]) <= reachedAt,
  );
  const along = reached[reached.length - 1] ?? JUST_STARTED;
  const answered = stageReached(crop, along);
  return {
    cropSlug: crop.slug,
    along,
    underCover: isUnderCover(crop, { ...planting, current_stage_key: endedAt }),
    stageKey: stageIndexOf(crop, answered) > reachedAt ? answered : endedAt,
  };
}

export function keptUnderCover(
  plantings: readonly Planting[],
  again: AddAgain | undefined,
): readonly Planting[] {
  if (again?.underCover !== true) return plantings;
  return plantings.map((planting) =>
    planting.crop_slug === again.cropSlug && planting.status === 'active'
      ? { ...planting, current_stage_key: again.stageKey, raised_under_cover: true }
      : planting,
  );
}

export function alongLabel(along: HowFarAlong): string {
  return along === 'ready' ? READY_TO_PICK : stageLabel(STAGE_ASKED[along]);
}

export function alongOffered(crop: CropRecord): readonly HowFarAlong[] {
  return HOW_FAR_ALONG_ANSWERS.filter((along) =>
    crop.stages.some((stage) => stage.stage_key === STAGE_ASKED[along]),
  );
}

function stageReached(crop: CropRecord, along: HowFarAlong): StageKey {
  const asked = STAGE_ASKED[along];
  if (crop.stages.some((stage) => stage.stage_key === asked)) return asked;
  return crop.stages[0]?.stage_key ?? asked;
}

export function alreadyGrowingFields(input: {
  readonly crop: CropRecord;
  readonly along: HowFarAlong;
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
  return {
    source: 'seedling',
    status: 'active',
    current_stage_key: stagePlantedOutFrom(input.crop, stageReached(input.crop, input.along)),
    stage_entered_on: input.today,
    started_on: input.today,
    raised_under_cover: !isFinalPosition(input.kind),
  };
}

interface GrowingPlantingInput {
  readonly id: string;
  readonly container: Container;
  readonly crop: CropRecord;
  readonly along: HowFarAlong;
  readonly sharing: number;
  readonly today: CalendarDay;
}

function growingPlanting(input: GrowingPlantingInput): Planting {
  return {
    id: input.id,
    container_id: input.container.id,
    crop_slug: input.crop.slug,
    quantity: plantCountFor({
      container: input.container,
      crop: input.crop,
      sharing: input.sharing,
    }),
    ...alreadyGrowingFields({
      crop: input.crop,
      along: input.along,
      kind: input.container.kind,
      today: input.today,
    }),
    hardening_off_days_done: 0,
    planting_year_index: positiveInt(1),
    supply_marks: [],
    jobs_done: [],
    empty_handed_pickings: 0,
  };
}

export function growingPlantings(input: {
  readonly idPrefix: string;
  readonly container: Container;
  readonly catalogue: Readonly<Record<string, CropRecord>>;
  readonly named: readonly GrowingAnswer[];
  readonly today: CalendarDay;
  readonly sharedWith?: number;
}): readonly Planting[] {
  const found = input.named.flatMap(({ slug, along }) => {
    const crop = input.catalogue[slug];
    return crop === undefined ? [] : [{ crop, along }];
  });
  const sharing = found.length + (input.sharedWith ?? 0);
  return found.map(({ crop, along }) =>
    growingPlanting({
      id: `${input.idPrefix}-${crop.slug}`,
      container: input.container,
      crop,
      along,
      sharing,
      today: input.today,
    }),
  );
}
