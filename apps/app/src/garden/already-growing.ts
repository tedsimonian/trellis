import type { CropRecord } from '@trellis/crop-schema/pure';
import { containerFactsOf, plantCountFor } from '@trellis/task-engine';
import {
  type CalendarDay,
  canHoldAFinalPosition,
  type ClimateCell,
  type Container,
  CONTAINER_KIND_NAMES,
  type GardenSpace,
  isFinalPosition,
  type Planting,
  positiveInt,
} from '@trellis/domain';

import { SOMETHING_IS_ALREADY_GROWING } from '../onboarding/answers';
import { conditionsFor, firstUnmet } from '../onboarding/conditions';
import type { QuestionId } from '../onboarding/questions';
import {
  maturityOf,
  type CatalogueRow,
  type Shortlist,
  type ShortlistRow,
  type SpaceFacts,
  type StruggleKind,
} from '../onboarding/shortlist';

const SETTLED_BY_BEING_IN_THE_GROUND: Readonly<Record<StruggleKind, boolean>> = {
  runs_past_your_season: false,
  needs_to_be_outside: false,
  wrong_container: false,
  not_deep_enough: false,
  wrong_fill: false,
  not_enough_sun: false,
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
      containers: [containerFactsOf(input.container)],
      sunHours: input.space.sun_hours_estimate,
      climate: input.climate,
      today: input.today,
    },
    depthOf: input.depthOf,
    containerName: CONTAINER_KIND_NAMES[input.container.kind],
  });
}

interface GrowingPlantingInput {
  readonly id: string;
  readonly container: Container;
  readonly canHoldAFinalPosition: boolean;
  readonly crop: CropRecord;
  readonly sharing: number;
  readonly today: CalendarDay;
}

function growingPlanting(input: GrowingPlantingInput): Planting {
  const underCover = !(input.canHoldAFinalPosition && isFinalPosition(input.container.kind));
  return {
    id: input.id,
    container_id: input.container.id,
    crop_slug: input.crop.slug,
    quantity: plantCountFor({
      container: input.container,
      crop: input.crop,
      sharing: input.sharing,
    }),
    source: 'seedling',
    status: 'active',
    current_stage_key: 'seedling',
    stage_entered_on: input.today,
    started_on: input.today,
    raised_under_cover: underCover,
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
  readonly exposure: Parameters<typeof canHoldAFinalPosition>[0];
  readonly catalogue: Readonly<Record<string, CropRecord>>;
  readonly named: readonly string[];
  readonly today: CalendarDay;
  readonly sharedWith?: number;
}): readonly Planting[] {
  const found = input.named.flatMap((slug) => {
    const crop = input.catalogue[slug];
    return crop === undefined ? [] : [crop];
  });
  const sharing = found.length + (input.sharedWith ?? 0);
  return found.map((crop) =>
    growingPlanting({
      id: `${input.idPrefix}-${crop.slug}`,
      container: input.container,
      canHoldAFinalPosition: canHoldAFinalPosition(input.exposure),
      crop,
      sharing,
      today: input.today,
    }),
  );
}
