import { calendarDaySchema, type Task } from '@trellis/domain';
import { storedContainerRowSchema, storedPlantingRowSchema } from '@trellis/db/garden-read';
import {
  PHONE_ANSWER_KINDS,
  STAGE_LOOK_TEMPLATE_IDS,
  type JobGround,
  type PhoneAnswer,
} from '@trellis/task-engine';
import { z } from 'zod';

import { readRows, type EngineClient } from '../supabase.js';

const phoneAnswerRowSchema = z.object({
  profile_id: z.uuid(),
  task_key: z.string().min(1),
  answer: z.enum(PHONE_ANSWER_KINDS),
  answered_on: calendarDaySchema,
  occurred_at: z.string().min(1),
  garden_space_id: z.string().min(1),
  planting_id: z.string().min(1).nullable(),
  template_id: z.string().min(1),
  window_start: z.string().min(1),
  window_end: z.string().min(1),
});

const ANSWER_COLUMNS =
  'profile_id,task_key,answer,answered_on,occurred_at,' +
  'garden_space_id:card->>garden_space_id,planting_id:card->>planting_id,' +
  'template_id:card->>template_id,window_start:card->>window_start,window_end:card->>window_end';

export type AnswerRow = z.infer<typeof phoneAnswerRowSchema>;

export function ownersAnswers(
  rows: readonly AnswerRow[],
  owners: ReadonlyMap<string, string>,
): readonly PhoneAnswer[] {
  return rows
    .filter((row) => owners.get(row.garden_space_id) === row.profile_id)
    .map((row) => ({
      task_key: row.task_key,
      answer: row.answer,
      answered_on: row.answered_on,
      occurred_at: new Date(row.occurred_at),
      card: {
        garden_space_id: row.garden_space_id,
        planting_id: row.planting_id,
        template_id: row.template_id,
        window_start: new Date(row.window_start),
        window_end: new Date(row.window_end),
      },
    }));
}

function earliestStart(tasks: readonly Task[]): Date | null {
  const starts = tasks.map((task) => task.window_start.getTime());
  return starts.length === 0 ? null : new Date(Math.min(...starts));
}

const spaceOwnerSchema = z.object({ id: z.uuid(), profile_id: z.uuid() });

async function readSpaceOwners(
  client: EngineClient,
  spaceIds: readonly string[],
): Promise<ReadonlyMap<string, string>> {
  const rows = await readRows(
    'garden_spaces',
    () =>
      client
        .from('garden_spaces')
        .select('id,profile_id')
        .in('id', [...spaceIds]),
    spaceOwnerSchema,
  );
  return new Map(rows.map((row) => [row.id, row.profile_id]));
}

// decisions/0050: which answers can reach these tasks.
export async function readPhoneAnswers(
  client: EngineClient,
  spaceIds: readonly string[],
  tasks: readonly Task[],
): Promise<readonly PhoneAnswer[]> {
  const from = earliestStart(tasks);
  if (spaceIds.length === 0 || from === null) return [];
  const owners = await readSpaceOwners(client, spaceIds);
  const rows = await readRows(
    'answers',
    () =>
      client
        .from('answers')
        .select(ANSWER_COLUMNS)
        .in('card->>garden_space_id', [...spaceIds])
        .in('profile_id', [...new Set(owners.values())])
        .gt('card->>window_end', from.toISOString()),
    phoneAnswerRowSchema,
  );
  return ownersAnswers(rows, owners);
}

export async function readLooksSaidNotYet(
  client: EngineClient,
  spaceId: string,
): Promise<readonly PhoneAnswer[]> {
  const owners = await readSpaceOwners(client, [spaceId]);
  const rows = await readRows(
    'answers',
    () =>
      client
        .from('answers')
        .select(ANSWER_COLUMNS)
        .eq('card->>garden_space_id', spaceId)
        .eq('answer', 'not-yet')
        .in('card->>template_id', [...STAGE_LOOK_TEMPLATE_IDS])
        .in('profile_id', [...new Set(owners.values())]),
    phoneAnswerRowSchema,
  );
  return ownersAnswers(rows, owners);
}

const groundContainerSchema = storedContainerRowSchema
  .pick({ id: true, kind: true })
  .extend({ garden_space_id: z.uuid() });

const groundPlantingSchema = storedPlantingRowSchema
  .pick({ id: true, container_id: true })
  .extend({ garden_space_id: z.uuid(), crops: z.object({ slug: z.string().min(1) }) });

export async function readJobGrounds(
  client: EngineClient,
  spaceIds: readonly string[],
): Promise<ReadonlyMap<string, JobGround>> {
  if (spaceIds.length === 0) return new Map();
  const containers = await readRows(
    'containers',
    () =>
      client
        .from('containers')
        .select('id,garden_space_id,kind')
        .in('garden_space_id', [...spaceIds])
        .is('archived_at', null),
    groundContainerSchema,
  );
  const plantings = await readRows(
    'plantings',
    () =>
      client
        .from('plantings')
        .select('id,garden_space_id,container_id,crops(slug)')
        .in('garden_space_id', [...spaceIds]),
    groundPlantingSchema,
  );
  return new Map(
    spaceIds.map((id) => [
      id,
      {
        id,
        containers: containers.filter((row) => row.garden_space_id === id),
        plantings: plantings
          .filter((row) => row.garden_space_id === id)
          .map((row) => ({
            id: row.id,
            container_id: row.container_id,
            crop_slug: row.crops.slug,
          })),
      },
    ]),
  );
}
