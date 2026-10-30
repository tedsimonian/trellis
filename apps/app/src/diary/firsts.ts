import type { TaskCandidate } from '@trellis/domain';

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

const SHOOTS_TEMPLATE = 'observe.confirm.germinated';

const SOWINGS_THAT_COUNT = 2;

export function firstKindOf(
  candidate: Pick<TaskCandidate, 'family' | 'template_id'>,
): FirstKind | null {
  if (SOWING_FAMILIES.has(candidate.family)) return 'sowing';
  if (candidate.template_id === SHOOTS_TEMPLATE) return 'shoots';
  return FIRSTS_BY_FAMILY[candidate.family] ?? null;
}

function roomFor(kind: FirstKind): number {
  return kind === 'sowing' ? SOWINGS_THAT_COUNT : 1;
}

export function firstsAmong(moments: readonly Moment[]): ReadonlySet<string> {
  const seen = new Map<string, number>();
  return new Set(
    moments
      .filter((moment) => {
        const key = `${moment.group}:${moment.kind}`;
        const count = (seen.get(key) ?? 0) + 1;
        seen.set(key, count);
        return count <= roomFor(moment.kind);
      })
      .map((moment) => moment.id),
  );
}
