import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  isPlot,
  type ContainerKind,
  type Exposure,
  type UnitPreferences,
  type UnitSystem,
} from '@trellis/domain';
import { depthSuffices } from '@trellis/task-engine';

import { depthBands, figureOf } from './bands';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { COUNT_OPENS_AT, KINDS_BY_EXPOSURE } from './questions';
import type { ContainerPlan, OnboardingAnswers } from '../model/answers';

// Why the picks are grouped by depth rather than sized to the deepest: decisions/0020.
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
  if (room === null || groups.length <= Math.max(COUNT_OPENS_AT, room)) return groups;
  const [shallowest, next, ...rest] = groups;
  if (shallowest === undefined || next === undefined) return groups;
  const merged = { key: next.key, slugs: [...shallowest.slugs, ...next.slugs] };
  return groupsWithinRoom([merged, ...rest], room);
}

function kindFor(slugs: readonly string[], exposure: Exposure): ContainerKind {
  const offered = KINDS_BY_EXPOSURE[exposure];
  const stated = slugs.flatMap((slug) => {
    const kinds = recordFor(slug)?.suitability.container_kinds ?? [];
    return kinds.length === 0 ? [] : [kinds];
  });
  const shared = offered.find((kind) => stated.every((kinds) => kinds.includes(kind)));
  return shared ?? offered[0];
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

function editedFor(
  plan: ContainerPlan,
  answers: OnboardingAnswers,
  exposure: Exposure,
): ContainerPlan {
  const edited = { ...plan, ...answers.containerEdits[plan.key] };
  const offered = KINDS_BY_EXPOSURE[exposure].includes(edited.kind);
  return offered ? edited : { ...edited, kind: plan.kind };
}

function recommendedFor(group: Group, exposure: Exposure): ContainerPlan {
  return {
    key: group.key,
    slugs: group.slugs,
    kind: kindFor(group.slugs, exposure),
    material: null,
    depthBandId: group.key === NO_DEPTH_STATED ? null : group.key,
    lengthBandId: null,
    widthBandId: null,
    alreadyFilled: null,
    count: Math.max(COUNT_OPENS_AT, group.slugs.length),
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

function plotIsDescribed(plan: ContainerPlan): boolean {
  return plan.lengthBandId !== null && plan.widthBandId !== null && plan.alreadyFilled !== null;
}

export function planIsComplete(plan: ContainerPlan): boolean {
  if (plan.depthBandId === null) return false;
  return !isPlot(plan.kind) || plotIsDescribed(plan);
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

export function namesOf(plan: ContainerPlan): readonly string[] {
  return plan.slugs.flatMap((slug) => {
    const record = recordFor(slug);
    return record === undefined ? [] : [record.common_name.toLowerCase()];
  });
}
