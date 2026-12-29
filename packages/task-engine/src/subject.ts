import {
  type Container,
  type ExclusiveEnd,
  type GardenSpace,
  isPlanter,
  lastUsableDate,
  type Planting,
  type SlotValue,
  type TaskFamily,
  watersThePlant,
} from '@trellis/domain';

import { familyOf, templateIdOf, type WorkGroup, workGroupOf } from './templates.js';
import { plantingIdsWateredBy } from './watering.js';

type JobSubject = 'the_planting' | 'the_crop_in_the_container' | 'the_container';

const JOB_SUBJECT_BY_FAMILY: Readonly<Record<TaskFamily, JobSubject>> = {
  'frost.protect': 'the_container',
  'heat.protect': 'the_container',
  'water.outdoor': 'the_container',
  'water.indoor': 'the_crop_in_the_container',
  'water.greenhouse': 'the_container',
  'sow.indoor': 'the_planting',
  'sow.direct': 'the_planting',
  'sow.succession': 'the_planting',
  harden_off: 'the_planting',
  transplant: 'the_planting',
  graft: 'the_planting',
  pot_on: 'the_planting',
  thin: 'the_planting',
  support: 'the_planting',
  'prune.pinch': 'the_planting',
  pollinate: 'the_planting',
  'light.adjust': 'the_planting',
  harvest: 'the_planting',
  acquire: 'the_planting',
  'greenhouse.condition': 'the_planting',
  'greenhouse.vent': 'the_planting',
  'greenhouse.read': 'the_planting',
  'observe.confirm': 'the_planting',
  end_of_life: 'the_planting',
};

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
  const container = space.containers.find((row) => row.id === planting.container_id);
  return container !== undefined && isPlanter(container.kind);
}

function jobSubjectKey(space: JobGround, plantingId: string | null, family: TaskFamily): string {
  if (plantingId === null) return space.id;
  const named = space.plantings.find((one) => one.id === plantingId);
  if (named === undefined) return plantingId;
  if (watersAPlanter(space, named, family)) return `${space.id}|planters`;
  return KEY_BY_SUBJECT[JOB_SUBJECT_BY_FAMILY[family]](named);
}

export interface JobIdentity {
  readonly planting_id: string | null;
  readonly template_id: string;
  readonly window_end: ExclusiveEnd;
}

const SPACE_WIDE_WORK_GROUPS: ReadonlySet<WorkGroup> = new Set<WorkGroup>([
  'frost.protect.bring_in',
  'frost.protect.last_picking',
]);

export function isSpaceWide(job: JobIdentity): boolean {
  return SPACE_WIDE_WORK_GROUPS.has(workGroupOf(templateIdOf(job)));
}

/**
 * Reports whether two jobs are the same kind of work. Frost work is for one night, so protecting a
 * container tonight and again tomorrow are two jobs.
 */
function isTheSameWork(one: JobIdentity, other: JobIdentity): boolean {
  if (workGroupOf(templateIdOf(one)) !== workGroupOf(templateIdOf(other))) return false;
  return (
    familyOf(templateIdOf(one)) !== 'frost.protect' || lastUsableDate(one) === lastUsableDate(other)
  );
}

export function isTheSameJob(space: JobGround, one: JobIdentity, other: JobIdentity): boolean {
  if (!isTheSameWork(one, other)) return false;
  if (isSpaceWide(one)) return true;
  const family = familyOf(templateIdOf(one));
  return (
    jobSubjectKey(space, one.planting_id, family) ===
    jobSubjectKey(space, other.planting_id, family)
  );
}

type WateringJob = JobIdentity & { readonly slot_values: Readonly<Record<string, SlotValue>> };

function wateredInAPlanter(space: GardenSpace, job: JobIdentity): boolean {
  const named = space.plantings.find((one) => one.id === job.planting_id);
  return named !== undefined && watersAPlanter(space, named, familyOf(templateIdOf(job)));
}

export function repeatsTheJob(space: GardenSpace, open: WateringJob, other: WateringJob): boolean {
  if (!isTheSameJob(space, open, other)) return false;
  if (!isSpaceWide(other) && !wateredInAPlanter(space, other)) return true;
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
