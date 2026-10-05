import {
  calendarDaySchema,
  stageKeySchema,
  type GardenSpace,
  type Planting,
} from '@trellis/domain';
import { z } from 'zod';

import type { GardenEdit } from './edits';

export type Reversal = Extract<
  GardenEdit,
  { kind: 'unsown' | 'wateredBack' | 'jobUndone' | 'gone' }
>;

const aboutAPlant = { spaceId: z.string().min(1), plantingId: z.string().min(1) };

const reversalSchema = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('unsown'),
    ...aboutAPlant,
    stageKey: stageKeySchema,
    on: calendarDaySchema,
  }),
  z.strictObject({
    kind: z.literal('wateredBack'),
    ...aboutAPlant,
    on: calendarDaySchema.nullable(),
  }),
  z.strictObject({ kind: z.literal('jobUndone'), ...aboutAPlant, templateId: z.string().min(1) }),
  z.strictObject({ kind: z.literal('gone'), ...aboutAPlant, on: calendarDaySchema }),
]);

export const NO_REVERSALS: readonly Reversal[] = [];

export function reversalsFrom(stored: string | null): readonly Reversal[] {
  if (stored === null) return NO_REVERSALS;
  try {
    return z.array(reversalSchema).parse(JSON.parse(stored));
  } catch {
    return NO_REVERSALS;
  }
}

interface Placed {
  readonly spaceId: string;
  readonly planting: Planting;
}

function placedIn(spaces: readonly GardenSpace[]): ReadonlyMap<string, Placed> {
  return new Map(
    spaces.flatMap((space) =>
      space.plantings.map((planting) => [planting.id, { spaceId: space.id, planting }] as const),
    ),
  );
}

function plantReversals(was: Planting, now: Placed): readonly Reversal[] {
  const { spaceId, planting } = now;
  const plantingId = planting.id;
  const unsown: readonly Reversal[] =
    was.status !== 'planned' && planting.status === 'planned'
      ? [
          {
            kind: 'unsown',
            spaceId,
            plantingId,
            stageKey: planting.current_stage_key,
            on: planting.stage_entered_on,
          },
        ]
      : [];
  const wateredWas = was.last_watered_on;
  const wateredNow = planting.last_watered_on;
  const unwatered: readonly Reversal[] =
    wateredWas !== undefined && (wateredNow === undefined || wateredNow < wateredWas)
      ? [{ kind: 'wateredBack', spaceId, plantingId, on: wateredNow ?? null }]
      : [];
  const kept = new Set(planting.jobs_done.map((row) => row.template_id));
  const undone = was.jobs_done
    .filter((row) => !kept.has(row.template_id))
    .map((row): Reversal => ({
      kind: 'jobUndone',
      spaceId,
      plantingId,
      templateId: row.template_id,
    }));
  return [...unsown, ...unwatered, ...undone];
}

export function reversalsBetween(
  was: readonly GardenSpace[],
  now: readonly GardenSpace[],
): readonly Reversal[] {
  const before = placedIn(was);
  const after = placedIn(now);
  return [...before.values()].flatMap(({ spaceId, planting }) => {
    const placed = after.get(planting.id);
    if (placed !== undefined) return plantReversals(planting, placed);
    if (planting.started_on === undefined) return [];
    return [{ kind: 'gone' as const, spaceId, plantingId: planting.id, on: planting.started_on }];
  });
}

export function reversalStands(spaces: readonly GardenSpace[], reversal: Reversal): boolean {
  const planting = placedIn(spaces).get(reversal.plantingId)?.planting;
  if (reversal.kind === 'gone') {
    return planting === undefined && spaces.some((space) => space.id === reversal.spaceId);
  }
  if (planting === undefined) return false;
  if (reversal.kind === 'unsown') return planting.status === 'planned';
  if (reversal.kind === 'wateredBack') return (planting.last_watered_on ?? null) === reversal.on;
  return planting.jobs_done.every((row) => row.template_id !== reversal.templateId);
}

export function sameReversal(one: Reversal, other: Reversal): boolean {
  return JSON.stringify(one) === JSON.stringify(other);
}
