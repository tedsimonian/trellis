import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  ContainerWrite,
  JournalAnswerWrite,
  PlaceWrite,
  PlantingWrite,
  SpaceWrite,
  TimeWrite,
} from '@trellis/garden';

import type { ApiEnv } from './env.js';
import { rpc } from './rpc.js';
import type { GardenSnapshot, GardenStore, JournalDay } from './store.js';
import { writeGardenObjectOnce } from './write-once.js';

function asGarden(data: unknown): GardenSnapshot {
  if (typeof data !== 'object' || data === null) {
    throw new Error('rebuild_read_garden returned no garden');
  }
  return data as GardenSnapshot;
}

function asJournalDay(data: unknown): JournalDay | null {
  if (data === null) return null;
  if (typeof data !== 'object') {
    throw new Error('rebuild_read_journal_day returned no day');
  }
  return data as JournalDay;
}

function gardenReads(client: SupabaseClient): Pick<GardenStore, 'ensurePerson' | 'readGarden'> {
  return {
    ensurePerson: (authUserId) =>
      rpc<string>(client, 'rebuild_ensure_auth_person', { p_auth_user_id: authUserId }),
    readGarden: async (personId) =>
      asGarden(await rpc<unknown>(client, 'rebuild_read_garden', { p_person_id: personId })),
  };
}

function setTrellisRole(
  client: SupabaseClient,
  personId: string,
  role: string | null,
): Promise<unknown> {
  return rpc(client, 'rebuild_set_trellis_role', { p_person_id: personId, p_role: role });
}

function setPlace(client: SupabaseClient, personId: string, place: PlaceWrite): Promise<unknown> {
  return rpc(client, 'rebuild_set_place', {
    p_person_id: personId,
    p_lookup_name: place.lookup_name,
    p_latitude: place.latitude,
    p_longitude: place.longitude,
    p_timezone: place.timezone,
    p_country_code: place.country_code,
  });
}

function setTime(client: SupabaseClient, personId: string, time: TimeWrite): Promise<unknown> {
  return rpc(client, 'rebuild_set_time', {
    p_person_id: personId,
    p_amount: time.amount,
    p_period: time.period,
  });
}

function createSpace(client: SupabaseClient, personId: string, space: SpaceWrite): Promise<string> {
  return writeGardenObjectOnce(() =>
    rpc<string>(client, 'rebuild_create_space', {
      p_person_id: personId,
      p_setting: space.setting,
      p_outdoor_kind: space.outdoor_kind,
      p_greenhouse_kind: space.greenhouse_kind,
      p_name: space.name,
    }),
  );
}

function addContainer(
  client: SupabaseClient,
  personId: string,
  container: ContainerWrite,
): Promise<string> {
  return writeGardenObjectOnce(() =>
    rpc<string>(client, 'rebuild_add_container', {
      p_person_id: personId,
      p_space_id: container.space_id,
      p_shape: container.shape,
      p_material: container.material,
      p_name: container.name,
      p_width: container.width,
      p_height: container.height,
      p_size_unit: container.size_unit,
    }),
  );
}

function addPlanting(
  client: SupabaseClient,
  personId: string,
  planting: PlantingWrite,
): Promise<string> {
  return writeGardenObjectOnce(() =>
    rpc<string>(client, 'rebuild_add_planting', {
      p_person_id: personId,
      p_container_id: planting.container_id,
      p_plant_id: planting.plant_id,
      p_catalogue_version: planting.catalogue_version,
    }),
  );
}

export function createSupabaseStore(env: ApiEnv): GardenStore {
  const client = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return {
    ...gardenReads(client),
    setTrellisRole: (personId, role) =>
      setTrellisRole(client, personId, role).then(() => undefined),
    setPlace: (personId, place) => setPlace(client, personId, place).then(() => undefined),
    setTime: (personId, time) => setTime(client, personId, time).then(() => undefined),
    createSpace: (personId, space) => createSpace(client, personId, space),
    addContainer: (personId, container) => addContainer(client, personId, container),
    addPlanting: (personId, planting) => addPlanting(client, personId, planting),
    readJournalDay: async (personId, localDate) =>
      asJournalDay(
        await rpc<unknown>(client, 'rebuild_read_journal_day', {
          p_person_id: personId,
          p_local_date: localDate,
        }),
      ),
    recordJournalAnswer: async (personId, answer) =>
      recordedAnswerId(await recordJournalAnswer(client, personId, answer)),
    findPerson: (authUserId) =>
      rpc<string | null>(client, 'rebuild_person_of', { p_auth_user_id: authUserId }),
    deleteAccount: (authUserId) =>
      rpc(client, 'rebuild_delete_account', { p_auth_user_id: authUserId }),
  };
}

function recordJournalAnswer(
  client: SupabaseClient,
  personId: string,
  answer: JournalAnswerWrite,
): Promise<unknown> {
  return rpc(client, 'rebuild_record_journal_answer', {
    p_person_id: personId,
    p_task_id: answer.task_id,
    p_outcome: answer.outcome,
    p_reason: answer.reason,
    p_note: answer.note,
  });
}

function recordedAnswerId(data: unknown): string {
  const id = answerIdField(data);
  if (typeof id !== 'string') {
    throw new Error('rebuild_record_journal_answer returned no answer');
  }
  return id;
}

function answerIdField(data: unknown): unknown {
  if (typeof data !== 'object' || data === null || !('id' in data)) return null;
  return data.id;
}
