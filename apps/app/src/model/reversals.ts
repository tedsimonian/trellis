import {
  calendarDaySchema,
  stageKeySchema,
  type CalendarDay,
  type GardenSpace,
  type Planting,
  type PlantingStatus,
} from '@trellis/domain';
import { z } from 'zod';

const OVER: ReadonlySet<PlantingStatus> = new Set(['harvested', 'failed', 'removed']);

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
  z.strictObject({ kind: z.literal('unended'), ...aboutAPlant, on: calendarDaySchema }),
]);

export type Reversal = z.infer<typeof reversalSchema>;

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

function unsownBack(was: Planting, { spaceId, planting }: Placed): readonly Reversal[] {
  if (was.status === 'planned' || planting.status !== 'planned') return [];
  const { current_stage_key: stageKey, stage_entered_on: on } = planting;
  return [{ kind: 'unsown', spaceId, plantingId: planting.id, stageKey, on }];
}

function wateredOn(planting: Planting): CalendarDay | null {
  return planting.last_watered_on ?? null;
}

function unwateredBack(was: Planting, { spaceId, planting }: Placed): readonly Reversal[] {
  const wasOn = wateredOn(was);
  const nowOn = wateredOn(planting);
  if (wasOn === null || (nowOn !== null && nowOn >= wasOn)) return [];
  return [{ kind: 'wateredBack', spaceId, plantingId: planting.id, on: nowOn }];
}

function jobsUndone(was: Planting, { spaceId, planting }: Placed): readonly Reversal[] {
  const kept = new Set(planting.jobs_done.map((row) => row.template_id));
  return was.jobs_done
    .filter((row) => !kept.has(row.template_id))
    .map((row): Reversal => ({
      kind: 'jobUndone',
      spaceId,
      plantingId: planting.id,
      templateId: row.template_id,
    }));
}

function unendedBack(was: Planting, { spaceId, planting }: Placed): readonly Reversal[] {
  const on = was.ended_said_on;
  if (on === undefined || !OVER.has(was.status) || OVER.has(planting.status)) return [];
  return [{ kind: 'unended', spaceId, plantingId: planting.id, on }];
}

function plantReversals(was: Planting, now: Placed): readonly Reversal[] {
  return [unsownBack, unwateredBack, jobsUndone, unendedBack].flatMap((back) => back(was, now));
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
  const stands = STANDS[reversal.kind] as (planting: Planting, reversal: Reversal) => boolean;
  return stands(planting, reversal);
}

const STANDS: {
  readonly [K in Exclude<Reversal['kind'], 'gone'>]: (
    planting: Planting,
    reversal: Extract<Reversal, { kind: K }>,
  ) => boolean;
} = {
  unsown: (planting) => planting.status === 'planned',
  unended: (planting) => !OVER.has(planting.status),
  wateredBack: (planting, reversal) => (planting.last_watered_on ?? null) === reversal.on,
  jobUndone: (planting, reversal) =>
    planting.jobs_done.every((row) => row.template_id !== reversal.templateId),
};

export function sameReversal(one: Reversal, other: Reversal): boolean {
  return JSON.stringify(one) === JSON.stringify(other);
}
