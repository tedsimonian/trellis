import type { TaskCandidate } from '@trellis/domain';
import type { TemplateId } from '@trellis/task-engine';

export type FirstKind = 'sowing' | 'shoots' | 'thinning' | 'plant-out' | 'pick';

export interface Moment {
  readonly id: string;
  readonly kind: FirstKind;
  readonly group: string;
}

const SOWING_FAMILIES: ReadonlySet<string> = new Set([
  'sow.indoor',
  'sow.direct',
  'sow.succession',
]);

const FIRSTS_BY_FAMILY: Readonly<Record<string, FirstKind>> = {
  thin: 'thinning',
  transplant: 'plant-out',
  harvest: 'pick',
};

const SHOOTS_TEMPLATE = 'observe.confirm.germinated' satisfies TemplateId;

export type Milestone = 'first' | 'second-sowing';

export function firstKindOf(
  candidate: Pick<TaskCandidate, 'family' | 'template_id'>,
): FirstKind | null {
  if (SOWING_FAMILIES.has(candidate.family)) return 'sowing';
  if (candidate.template_id === SHOOTS_TEMPLATE) return 'shoots';
  return FIRSTS_BY_FAMILY[candidate.family] ?? null;
}

function milestoneOf(kind: FirstKind, count: number): Milestone | null {
  if (count === 1) return 'first';
  if (count === 2 && kind === 'sowing') return 'second-sowing';
  return null;
}

export function firstsAmong(moments: readonly Moment[]): ReadonlyMap<string, Milestone> {
  const seen = new Map<string, number>();
  const firsts = new Map<string, Milestone>();
  for (const moment of moments) {
    const key = `${moment.group}:${moment.kind}`;
    const count = (seen.get(key) ?? 0) + 1;
    seen.set(key, count);
    const milestone = milestoneOf(moment.kind, count);
    if (milestone !== null) firsts.set(moment.id, milestone);
  }
  return firsts;
}
