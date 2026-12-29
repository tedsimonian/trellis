import { cropRecordSchema, type CropRecord } from '@trellis/crop-schema/pure';
import { send } from '@trellis/db/postgrest';
import { calendarDaySchema, type CalendarDay } from '@trellis/domain';
import {
  type ColdNight,
  type PageTask,
  type StoredGarden,
  storedGardenSchema,
  type WeatherWord,
} from '@trellis/journal-tasks';
import { z } from 'zod';

import { cropRowSchema } from '../rows.js';
import { type EngineClient, readRows, type RespondedWithData } from '../supabase.js';

const journalGardenSchema = z.object({
  person_id: z.uuid(),
  timezone: z.string().min(1),
  latitude: z.number(),
  longitude: z.number(),
  page_date: calendarDaySchema.nullable(),
  checked_at: z.coerce.date().nullable(),
  checked_place: z.string().nullable(),
  changed_at: z.coerce.date().nullable(),
});

export type JournalGarden = z.infer<typeof journalGardenSchema>;

export interface JournalPage {
  readonly weather_word: WeatherWord | null;
  readonly temperature_c: number | null;
  readonly checked_at: string | null;
  readonly checked_place: string;
  readonly tasks: readonly PageTask[];
}

export interface PageAddress {
  readonly personId: string;
  readonly today: CalendarDay;
}

export interface ReadCrops {
  readonly records: ReadonlyMap<string, CropRecord>;
  readonly unreadable: readonly string[];
}

interface RebuildFunctions {
  rpc(name: string, args?: Readonly<Record<string, unknown>>): PromiseLike<RespondedWithData>;
}

/**
 * Calls one of the rebuild's database functions. The generated types do not hold them, so the
 * caller's schema is what checks the answer.
 */
async function callRebuild<Answer>(
  client: EngineClient,
  call: { readonly name: string; readonly args?: Readonly<Record<string, unknown>> },
  answerSchema: z.ZodType<Answer>,
): Promise<Answer> {
  const functions: RebuildFunctions = client;
  const { data } = await send(call.name, () => functions.rpc(call.name, call.args));
  return answerSchema.parse(data);
}

export async function listJournalGardens(client: EngineClient): Promise<readonly JournalGarden[]> {
  return callRebuild(
    client,
    { name: 'rebuild_list_journal_gardens' },
    z.array(journalGardenSchema),
  );
}

/**
 * Reads everything the page is planned from. Answered jobs are always read, however old, and so are
 * frost jobs, because what was asked before a killing night decides whether it ended the plant.
 *
 * @param unansweredSince - the oldest page whose unanswered jobs are read
 */
export async function readJournalGarden(
  client: EngineClient,
  personId: string,
  unansweredSince: CalendarDay,
): Promise<StoredGarden | null> {
  return callRebuild(
    client,
    {
      name: 'rebuild_read_journal_garden',
      args: { p_person_id: personId, p_unanswered_since: unansweredSince },
    },
    storedGardenSchema.nullable(),
  );
}

const coldNightSchema = z.object({ evening: calendarDaySchema, low_c: z.number() });

export interface ColdNightsOfAPlace {
  readonly cellKey: string;
  readonly nights: readonly ColdNight[];
  readonly since: CalendarDay;
}

/** Stores a place's frosty nights once each, and gives back every one since the day asked for. */
export async function keepColdNights(
  client: EngineClient,
  { cellKey, nights, since }: ColdNightsOfAPlace,
): Promise<readonly ColdNight[]> {
  return callRebuild(
    client,
    {
      name: 'rebuild_keep_cold_nights',
      args: { p_cell_key: cellKey, p_nights: nights, p_since: since },
    },
    z.array(coldNightSchema),
  );
}

export async function writeJournalPage(
  client: EngineClient,
  { personId, today }: PageAddress,
  page: JournalPage,
): Promise<string> {
  return callRebuild(
    client,
    {
      name: 'rebuild_write_journal_page',
      args: { p_person_id: personId, p_local_date: today, p_page: page },
    },
    z.uuid(),
  );
}

/** Reads the published crop records, naming each one today's rules refuse rather than using it. */
export async function readJournalCrops(
  client: EngineClient,
  slugs: readonly string[],
): Promise<ReadCrops> {
  const records = new Map<string, CropRecord>();
  const unreadable: string[] = [];
  if (slugs.length === 0) return { records, unreadable };
  const rows = await readRows(
    'crops',
    () =>
      client
        .from('crops')
        .select('id,slug,published_version,document')
        .in('slug', [...slugs])
        .order('slug'),
    cropRowSchema,
  );
  for (const row of rows) {
    const parsed = cropRecordSchema.safeParse(row.document);
    if (parsed.success) records.set(row.slug, parsed.data);
    else unreadable.push(row.slug);
  }
  return { records, unreadable };
}
