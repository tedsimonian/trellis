import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  CONTAINER_FORMS_BY_KIND,
  isPlot,
  USUAL_PLANTER_SIZE,
  type ContainerKind,
  type Exposure,
  type PlanterSize,
  type UnitPreferences,
  type UnitSystem,
  depthBands,
  figureOf,
} from '@trellis/domain';
import { depthSuffices } from '@trellis/task-engine';

import { CROP_CATALOGUE } from '../../generated/crop-catalogue';
import { COUNT_OPENS_AT, KINDS_BY_EXPOSURE } from '../questions';
import { plantCountIn, plantCountKnownIn } from '../setup/space-from-answers';
import type { ContainerPlan, OnboardingAnswers } from '../../model/onboarding-answers';

const NO_DEPTH_STATED = 'no-depth-stated';

interface Group {
  readonly key: string;
  readonly slugs: readonly string[];
}

function recordFor(slug: string): CropRecord | undefined {
  return CROP_CATALOGUE[slug];
}

function keyFor(wantedCm: number, system: UnitSystem): string {
  const bands = depthBands(system);
  const deep = bands.find((band) => depthSuffices(wantedCm, figureOf(band)));
  return (deep ?? bands[bands.length - 1] ?? bands[0]).id;
}

function slugsIn(byKey: ReadonlyMap<string, readonly string[]>, key: string): readonly string[] {
  return byKey.get(key) ?? [];
}

function keyOf(slug: string, system: UnitSystem): string {
  const wantedCm = recordFor(slug)?.suitability.container_depth_min_cm;
  return wantedCm === undefined ? NO_DEPTH_STATED : keyFor(wantedCm, system);
}

function orderedGroups(
  byKey: ReadonlyMap<string, readonly string[]>,
  system: UnitSystem,
): readonly Group[] {
  const stated = depthBands(system)
    .map((band) => band.id as string)
    .filter((id) => byKey.has(id));
  const unstated = slugsIn(byKey, NO_DEPTH_STATED);
  const shallowest = stated[0];
  if (shallowest === undefined) return [{ key: NO_DEPTH_STATED, slugs: unstated }];
  return stated.map((key) => ({
    key,
    slugs: key === shallowest ? [...slugsIn(byKey, key), ...unstated] : slugsIn(byKey, key),
  }));
}

function groupsOf(picks: readonly string[], system: UnitSystem): readonly Group[] {
  const byKey = new Map<string, readonly string[]>();
  for (const slug of picks) {
    const key = keyOf(slug, system);
    byKey.set(key, [...slugsIn(byKey, key), slug]);
  }
  return orderedGroups(byKey, system);
}

function groupsWithinRoom(groups: readonly Group[], room: number | null): readonly Group[] {
  const next = groups[1];
  if (room === null || next === undefined || groups.length <= Math.max(COUNT_OPENS_AT, room)) {
    return groups;
  }
  const merged = { key: next.key, slugs: groups.slice(0, 2).flatMap((group) => group.slugs) };
  return groupsWithinRoom([merged, ...groups.slice(2)], room);
}

function kindsThatSuit(crop: CropRecord): readonly ContainerKind[] {
  return crop.suitability.container_kinds.length === 0
    ? ['plot']
    : crop.suitability.container_kinds;
}

function kindFor(slugs: readonly string[], exposure: Exposure): ContainerKind {
  const accepting = (kind: ContainerKind): number =>
    slugs.filter((slug) => {
      const crop = recordFor(slug);
      return crop !== undefined && kindsThatSuit(crop).includes(kind);
    }).length;
  return KINDS_BY_EXPOSURE[exposure].reduce((most, kind) =>
    accepting(kind) > accepting(most) ? kind : most,
  );
}

function withinRoom(
  plans: readonly ContainerPlan[],
  room: number | null,
): readonly ContainerPlan[] {
  if (room === null) return plans;
  let left = room;
  return plans.map((plan, at) => {
    const spare = left - (plans.length - 1 - at);
    const count = Math.max(COUNT_OPENS_AT, Math.min(plan.count, spare));
    left -= count;
    return { ...plan, count };
  });
}

function planterSizeFor(kind: ContainerKind, said: PlanterSize | null): PlanterSize | null {
  return isPlot(kind) ? null : (said ?? USUAL_PLANTER_SIZE);
}

function editedFor(
  plan: ContainerPlan,
  answers: OnboardingAnswers,
  exposure: Exposure,
): ContainerPlan {
  const edited = { ...plan, ...answers.containerEdits[plan.key] };
  const kind = KINDS_BY_EXPOSURE[exposure].includes(edited.kind) ? edited.kind : plan.kind;
  const type =
    edited.type !== null && CONTAINER_FORMS_BY_KIND[kind].includes(edited.type)
      ? edited.type
      : null;
  return { ...edited, kind, type, planterSize: planterSizeFor(kind, edited.planterSize) };
}

function recommendedFor(group: Group, exposure: Exposure): ContainerPlan {
  return {
    key: group.key,
    slugs: group.slugs,
    kind: kindFor(group.slugs, exposure),
    type: null,
    planterSize: null,
    depthBandId: group.key === NO_DEPTH_STATED ? null : group.key,
    lengthBandId: null,
    widthBandId: null,
    alreadyFilled: null,
    count: Math.max(COUNT_OPENS_AT, group.slugs.length),
    name: null,
  };
}

export function plansFor(
  answers: OnboardingAnswers,
  units: UnitPreferences,
  room: number | null,
): readonly ContainerPlan[] {
  const { exposure } = answers;
  if (exposure === null) return [];
  const groups = groupsWithinRoom(groupsOf(answers.picks, units.length), room);
  const edited = groups.map((group) =>
    editedFor(recommendedFor(group, exposure), answers, exposure),
  );
  return withinRoom(edited, room);
}

export function roomLeftFor(
  plans: readonly ContainerPlan[],
  key: string,
  room: number | null,
): number | null {
  if (room === null) return null;
  const others = plans
    .filter((plan) => plan.key !== key)
    .reduce((sum, plan) => sum + plan.count, 0);
  return Math.max(COUNT_OPENS_AT, room - others);
}

export interface PlantPlace {
  readonly plan: ContainerPlan;
  readonly count: number;
  readonly sharedWith: readonly string[];
}

export interface ShortlistRow {
  readonly slug: string;
  readonly name: string;
  readonly total: number;
  readonly places: readonly PlantPlace[];
}

function nameOf(slug: string): string {
  return recordFor(slug)?.common_name ?? slug;
}

export function plantAmountsIn(
  plan: ContainerPlan,
  units: UnitPreferences,
): readonly { readonly name: string; readonly count: number | null }[] {
  return plan.slugs.map((slug) => ({
    name: nameOf(slug),
    count: plantCountKnownIn(plan, recordFor(slug), units),
  }));
}

export function plantRowsOf(
  plans: readonly ContainerPlan[],
  units: UnitPreferences,
): readonly ShortlistRow[] {
  const slugs = [...new Set(plans.flatMap((plan) => plan.slugs))];
  return slugs.map((slug) => {
    const places = plans
      .filter((plan) => plan.slugs.includes(slug))
      .map((plan) => ({
        plan,
        count: plantCountIn(plan, recordFor(slug), units),
        sharedWith: plan.slugs
          .filter((other) => other !== slug)
          .map((other) => nameOf(other).toLowerCase()),
      }));
    const total = places.reduce((sum, place) => sum + place.count, 0);
    return { slug, name: nameOf(slug), total, places };
  });
}
