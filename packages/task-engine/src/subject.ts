import {
  JOB_SUBJECT_BY_FAMILY,
  type Container,
  type GardenSpace,
  type JobSubject,
  type Planting,
  type SlotValue,
  type TaskFamily,
  watersThePlant,
} from '@trellis/domain';

import { familyOf, workGroupOf } from './templates.js';
import { plantingIdsWateredBy } from './watering.js';

export interface JobGround {
  readonly id: string;
  readonly containers: readonly Pick<Container, 'id' | 'kind'>[];
  readonly plantings: readonly Pick<Planting, 'id' | 'container_id' | 'crop_slug'>[];
}

type PlantingOfAJob = JobGround['plantings'][number];

export function cropInContainerKey(planting: Pick<Planting, 'container_id' | 'crop_slug'>): string {
  return `${planting.container_id}|${planting.crop_slug}`;
}

export function containerKey(planting: Pick<Planting, 'container_id'>): string {
  return planting.container_id;
}

const KEY_BY_SUBJECT: Readonly<Record<JobSubject, (planting: PlantingOfAJob) => string>> = {
  the_planting: (planting) => planting.id,
  the_crop_in_the_container: cropInContainerKey,
  the_container: containerKey,
};

function watersAPlanter(space: JobGround, planting: PlantingOfAJob, family: TaskFamily): boolean {
  if (!watersThePlant(family)) return false;
  return space.containers.find((row) => row.id === planting.container_id)?.kind === 'container';
}

export function jobSubjectKey(
  space: JobGround,
  plantingId: string | null,
  family: TaskFamily,
): string {
  if (plantingId === null) return space.id;
  const named = space.plantings.find((one) => one.id === plantingId);
  if (named === undefined) return plantingId;
  if (watersAPlanter(space, named, family)) return `${space.id}|planters`;
  return KEY_BY_SUBJECT[JOB_SUBJECT_BY_FAMILY[family]](named);
}

export interface JobIdentity {
  readonly planting_id: string | null;
  readonly template_id: string;
}

export function isTheSameJob(space: JobGround, one: JobIdentity, other: JobIdentity): boolean {
  if (workGroupOf(one.template_id) !== workGroupOf(other.template_id)) return false;
  const family = familyOf(one.template_id);
  return (
    jobSubjectKey(space, one.planting_id, family) ===
    jobSubjectKey(space, other.planting_id, family)
  );
}

type WateringJob = JobIdentity & { readonly slot_values: Readonly<Record<string, SlotValue>> };

function wateredInAPlanter(space: GardenSpace, job: JobIdentity): boolean {
  const named = space.plantings.find((one) => one.id === job.planting_id);
  return named !== undefined && watersAPlanter(space, named, familyOf(job.template_id));
}

export function repeatsTheJob(space: GardenSpace, open: WateringJob, other: WateringJob): boolean {
  if (!isTheSameJob(space, open, other)) return false;
  if (!wateredInAPlanter(space, other)) return true;
  const covered = new Set(plantingIdsWateredBy(open));
  return plantingIdsWateredBy(other).every((id) => covered.has(id));
}

export function plantingsWateredWith(
  space: GardenSpace,
  plantingId: string,
  family: TaskFamily,
): readonly Planting[] {
  const named = space.plantings.find((one) => one.id === plantingId);
  if (named === undefined) return [];
  const keyOf = KEY_BY_SUBJECT[JOB_SUBJECT_BY_FAMILY[family]];
  const key = keyOf(named);
  return space.plantings.filter((one) => keyOf(one) === key);
}
