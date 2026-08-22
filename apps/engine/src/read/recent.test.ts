import { PGlite } from '@electric-sql/pglite';
import { loadAuthShim, loadMigrations } from '@trellis/db';
import { describe, expect, it } from 'vitest';

import { clientOver } from './postgrest-over-pglite.test-helper.js';
import { readDiaryWindow, readRecentTasks } from './recent.js';

/**
 * What the reviewer is told about this garden's own past, read the way a
 * scheduled pass reads it.
 *
 * Both select lists here changed on 22 August 2026 and neither had a gate:
 * `diary_entries` gained `headline`, and `tasks` went from one column to four
 * behind a Zod boundary that checks the status against the catalogue. `readRows`
 * throws on a missing column or a row that fails its schema, and `runSpacePass`
 * awaits both before the review context is built, so a select list that names a
 * column the schema does not have stops the hourly pass and with it every
 * promotion. That failure is invisible to a typechecker: the client's own
 * database type is the loose one, and the column names are strings.
 *
 * So this runs against the real migrations in an in-process PostgreSQL, as the
 * engine's own role, through the readers themselves rather than through a query
 * written for the occasion. See `postgrest-over-pglite.test-helper.ts` for what
 * makes that possible, and `garden-round-trip.test.ts` for the same shape over
 * the garden readers.
 *
 * Every row a reader is asked for arrives the way the product writes one:
 * `promote_candidate` is the only door into `tasks`, and `set_task_status` is
 * the only thing that writes a diary entry. The one exception is the curator
 * entry, which nothing in the product writes and which is here to prove the
 * actor filter bites.
 */

/** The gardener who owns everything below. Their profile id is their auth user. */
const GARDENER = '2f0d4f1e-6a52-4c3b-9a4d-11c0b7c9e001';

/** Their one place. The two spaces below both sit in it. */
const PLACE = '2f0d4f1e-6a52-4c3b-9a4d-11c0b7c9e002';

/** The space every read below is scoped to. */
const SPACE = '2f0d4f1e-6a52-4c3b-9a4d-11c0b7c9e003';

/** A second space, so a read can be shown not to reach across a gardener's own beds. */
const OTHER_SPACE = '2f0d4f1e-6a52-4c3b-9a4d-11c0b7c9e004';

/**
 * Two zones twenty-five hours apart, so their calendar dates differ at every
 * instant of every year.
 *
 * Kiritimati is UTC+14 all year and Niue is UTC-11 all year, neither observing
 * a clock change, so a date read in one is never the date read in the other.
 * That is what turns "is this field read in the garden's zone or in UTC" into a
 * question a test can answer without waiting for midnight.
 */
const FAR_EAST = 'Pacific/Kiritimati';

/** The other end of the same pair. */
const FAR_WEST = 'Pacific/Niue';

/**
 * A window ending exactly at midnight UTC, which is the sharp case.
 *
 * `lastUsableDate` steps back from an exclusive end, so a window shutting at
 * this instant leaves the whole of the day before and none of this one. Reading
 * the end instant in a zone east of UTC instead names the day after the last
 * usable one, and an expired request then reads to the reviewer as still open.
 */
const WINDOW_END = '2027-05-18T00:00:00Z';

/** The last day that window still covers, which is what every other surface names. */
const LAST_USABLE_DAY = '2027-05-17';

/** The start of the same window, a day earlier, because `window_ordered` demands one. */
const WINDOW_START = '2027-05-17T00:00:00Z';

/** A second window, a fortnight later, so two jobs can be told apart by their dates. */
const SECOND_WINDOW_START = '2027-05-31T00:00:00Z';

/** The end of that second window. */
const SECOND_WINDOW_END = '2027-06-01T00:00:00Z';

/** The last day the second window covers. */
const SECOND_LAST_USABLE_DAY = '2027-05-31';

/** Urgency, which the reviewer never reads off a past job. Any legal value does. */
const URGENCY = 3;

/** How far past the fortnight a read has to stand for the window filter to empty it. */
const BEYOND_THE_FORTNIGHT_DAYS = 30;

/** Milliseconds in one day, for standing a read outside the fortnight. */
const MILLISECONDS_PER_DAY = 86_400_000;

/** One job as the fixture states it, before promotion turns it into a task. */
interface Job {
  readonly candidate: string;
  readonly space: string;
  readonly headline: string;
  readonly diaryHeadline: string;
  readonly diaryNote: string;
  readonly windowStart: string;
  readonly windowEnd: string;
}

/** The frost job, whose window shuts at midnight UTC. */
const FROST: Job = {
  candidate: '2f0d4f1e-6a52-4c3b-9a4d-11c0b7c9e011',
  space: SPACE,
  headline: 'Cover the cherry tomato before tonight',
  diaryHeadline: 'Covered the cherry tomato',
  diaryNote: 'The fleece went over it before the cold night.',
  windowStart: WINDOW_START,
  windowEnd: WINDOW_END,
};

/** The watering job, which the engine later stands down. */
const WATERING: Job = {
  candidate: '2f0d4f1e-6a52-4c3b-9a4d-11c0b7c9e012',
  space: SPACE,
  headline: 'Water the raised bed',
  diaryHeadline: 'Watered the raised bed',
  diaryNote: 'The bed had a good soak.',
  windowStart: SECOND_WINDOW_START,
  windowEnd: SECOND_WINDOW_END,
};

/** A job in the other bed, which no read of the first bed may return. */
const ELSEWHERE: Job = {
  candidate: '2f0d4f1e-6a52-4c3b-9a4d-11c0b7c9e013',
  space: OTHER_SPACE,
  headline: 'Pick the beans on the balcony',
  diaryHeadline: 'Picked the beans',
  diaryNote: 'A colander of them.',
  windowStart: WINDOW_START,
  windowEnd: WINDOW_END,
};

/** The copy `promote_candidate` demands and this file never reads back. */
const CARD_BODY = 'A short line under the headline.';

/** The instruction behind the card, likewise required and unread here. */
const INSTRUCTIONS = 'What to do, at length.';

/** What the gardener will see if the job went right, likewise required. */
const SUCCESS = 'The plant is covered by dusk.';

/** A database with the real migrations applied and one gardener with two beds in it. */
async function freshDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(await loadAuthShim());
  for (const migration of await loadMigrations()) await db.exec(migration.sql);
  await db.exec(
    `INSERT INTO profiles (id, auth_user_id, timezone, first_auth_provider)
       VALUES ('${GARDENER}', '${GARDENER}', '${FAR_EAST}', 'google');
     INSERT INTO locations (id, profile_id, label, latitude, longitude, timezone, country, source)
       VALUES ('${PLACE}', '${GARDENER}', 'Home', 1.87, -157.43, '${FAR_EAST}', 'KI', 'manual');
     INSERT INTO garden_spaces
       (id, profile_id, name, exposure, placement, location_id, sun_hours_estimate, shade_level)
       VALUES
       ('${SPACE}', '${GARDENER}', 'The roof bed', 'outdoor', 'rooftop', '${PLACE}', 6, 'none'),
       ('${OTHER_SPACE}', '${GARDENER}', 'The balcony', 'outdoor', 'balcony', '${PLACE}', 4, 'light');`,
  );
  return db;
}

/** The engine's own role, which is who reads a garden's past. */
async function asEngine(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
  await db.exec(`SET ROLE trellis_app;`);
}

/** The signed-in mobile client, which is who answers a card. */
async function asGardener(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${GARDENER}', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/**
 * One job released, the only way a row ever reaches `tasks`.
 *
 * The candidate is written first because promotion reads its own facts off that
 * row and refuses anything the validator did not approve.
 *
 * @param db - The database.
 * @param job - The job to release.
 * @returns The task's identity.
 * @throws {Error} When promotion returned nothing.
 */
async function release(db: PGlite, job: Job): Promise<string> {
  await db.exec(`RESET ROLE;`);
  await db.query(
    `INSERT INTO task_candidates
       (id, garden_space_id, rule_id, template_id, slot_values, urgency, weather_dependent,
        window_start, window_end, justification, status)
     VALUES ($1::uuid, $2::uuid, 'rule.fixture', 'template.fixture', '{}'::jsonb,
        ${String(URGENCY)}, false, $3::timestamptz, $4::timestamptz, '{}'::jsonb, 'approved');`,
    [job.candidate, job.space, job.windowStart, job.windowEnd],
  );
  await asEngine(db);
  const promoted = await db.query<{ id: string }>(
    `SELECT promote_candidate($1::uuid, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text,
       NULL::integer) AS id;`,
    [
      job.candidate,
      job.headline,
      CARD_BODY,
      INSTRUCTIONS,
      job.diaryHeadline,
      job.diaryNote,
      SUCCESS,
    ],
  );
  const id = promoted.rows[0]?.id;
  if (id === undefined) throw new Error('promote_candidate returned nothing.');
  return id;
}

/** The gardener answering a card, which files the task's own two diary lines. */
async function complete(db: PGlite, task: string): Promise<void> {
  await asGardener(db);
  await db.query(
    `SELECT set_task_status($1::uuid, 'completed'::task_status, 'user'::status_actor,
       'user_completed'::status_reason, NULL::text, now());`,
    [task],
  );
}

/** The engine standing a job down, which files an entry in its own voice. */
async function cancel(db: PGlite, task: string, headline: string, note: string): Promise<void> {
  await asEngine(db);
  await db.query(
    `SELECT set_task_status($1::uuid, 'cancelled'::task_status, 'engine'::status_actor,
       'precondition_false'::status_reason, NULL::text, now(), $2::text, $3::text);`,
    [task, headline, note],
  );
}

/**
 * A curator note, which nothing in the product writes and the reviewer never sees.
 *
 * Hand-written for that reason: `set_task_status` can only file an entry in the
 * two voices the reader already keeps, so the actor filter has nothing to bite
 * on unless a third voice is put in the table beside them.
 */
async function fileCuratorNote(db: PGlite, body: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.query(
    `INSERT INTO diary_entries (garden_space_id, kind, effective_at, headline, body, actor)
       VALUES ($1::uuid, 'crop_correction'::diary_entry_kind, now(), $2::text, $3::text,
         'curator'::status_actor);`,
    [SPACE, 'A record was corrected', body],
  );
}

/** An instant far enough past the fortnight that no row below falls inside it. */
function beyondTheFortnight(): Date {
  return new Date(Date.now() + BEYOND_THE_FORTNIGHT_DAYS * MILLISECONDS_PER_DAY);
}

describe('what the reviewer is told this garden has already been asked to do', () => {
  it('reads every column the prompt states, off the rows promotion wrote', async () => {
    const db = await freshDatabase();
    try {
      const frost = await release(db, FROST);
      await release(db, WATERING);
      await complete(db, frost);

      await asEngine(db);
      const tasks = await readRecentTasks(clientOver(db), SPACE, new Date(), FAR_EAST);

      // Oldest first, which is the order the reader asks for and the order the
      // block reads in: a list that arrived newest first would read as the
      // product having asked for the same thing twice in the wrong order.
      expect(tasks.map((task) => task.headline)).toStrictEqual([FROST.headline, WATERING.headline]);
      // The status the gardener's own answer put on it, through the enum at the
      // boundary. `completed` is the one value the system prompt tells the
      // reviewer means the work was done.
      expect(tasks.map((task) => task.status)).toStrictEqual(['completed', 'released']);
      expect(tasks.map((task) => task.window_closes_on)).toStrictEqual([
        LAST_USABLE_DAY,
        SECOND_LAST_USABLE_DAY,
      ]);
      // Asked in the garden's own zone, which is a claim about somebody's
      // morning rather than about a window.
      for (const task of tasks) expect(task.asked_on).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    } finally {
      await db.close();
    }
  });

  it('names the last day a window covers, and never the day it expires into', async () => {
    // The regression. `window_closes_on` used to be the window end read as a
    // calendar day in the garden's own zone, which is a second reading of an
    // instant `lastUsableDate` already reads once: a window shutting at midnight
    // UTC came back as the day after the last usable one everywhere east of UTC,
    // so an expired request read to the reviewer as still open. The day belongs
    // to the job rather than to the garden, so both reads have to agree.
    const db = await freshDatabase();
    try {
      await release(db, FROST);

      await asEngine(db);
      const client = clientOver(db);
      const at = new Date();
      const east = await readRecentTasks(client, SPACE, at, FAR_EAST);
      const west = await readRecentTasks(client, SPACE, at, FAR_WEST);

      expect(east.map((task) => task.window_closes_on)).toStrictEqual([LAST_USABLE_DAY]);
      expect(west.map((task) => task.window_closes_on)).toStrictEqual([LAST_USABLE_DAY]);
      // And the day the gardener was asked really is read in their own zone, so
      // the two fields differ on purpose rather than by oversight.
      expect(east[0]?.asked_on).not.toStrictEqual(west[0]?.asked_on);
    } finally {
      await db.close();
    }
  });

  it('speaks only for the bed it was asked about', async () => {
    const db = await freshDatabase();
    try {
      await release(db, FROST);
      await release(db, ELSEWHERE);

      await asEngine(db);
      const tasks = await readRecentTasks(clientOver(db), SPACE, new Date(), FAR_EAST);

      expect(tasks.map((task) => task.headline)).toStrictEqual([FROST.headline]);
    } finally {
      await db.close();
    }
  });

  it('reaches back a fortnight and no further', async () => {
    const db = await freshDatabase();
    try {
      await release(db, FROST);

      await asEngine(db);
      const tasks = await readRecentTasks(clientOver(db), SPACE, beyondTheFortnight(), FAR_EAST);

      expect(tasks).toStrictEqual([]);
    } finally {
      await db.close();
    }
  });
});

describe('what the reviewer is told this garden has written down', () => {
  it('carries each entry with its headline as well as its body', async () => {
    const db = await freshDatabase();
    try {
      const frost = await release(db, FROST);
      const watering = await release(db, WATERING);
      await complete(db, frost);
      await cancel(db, watering, 'The watering was stood down', 'Rain covered it.');

      await asEngine(db);
      const diary = await readDiaryWindow(clientOver(db), SPACE, new Date(), FAR_EAST);

      // Both voices, oldest first, each with the two lines a diary entry is.
      // The body alone is a fragment: "Rain covered it." says nothing about
      // what was covered until the headline over it names the job.
      expect(diary.map((note) => [note.actor, note.headline, note.body])).toStrictEqual([
        ['user', FROST.diaryHeadline, FROST.diaryNote],
        ['engine', 'The watering was stood down', 'Rain covered it.'],
      ]);
      for (const note of diary) expect(note.effective_on).toMatch(/^\d{4}-\d{2}-\d{2}$/u);
    } finally {
      await db.close();
    }
  });

  it('files each entry against the day it happened in the garden own zone', async () => {
    const db = await freshDatabase();
    try {
      const frost = await release(db, FROST);
      await complete(db, frost);

      await asEngine(db);
      const client = clientOver(db);
      const at = new Date();
      const east = await readDiaryWindow(client, SPACE, at, FAR_EAST);
      const west = await readDiaryWindow(client, SPACE, at, FAR_WEST);

      expect(east[0]?.effective_on).not.toStrictEqual(west[0]?.effective_on);
    } finally {
      await db.close();
    }
  });

  it('shows the two voices a garden has and leaves a curator note out', async () => {
    const db = await freshDatabase();
    try {
      const frost = await release(db, FROST);
      await complete(db, frost);
      await fileCuratorNote(db, 'The radish record gained a citation.');

      await asEngine(db);
      const diary = await readDiaryWindow(clientOver(db), SPACE, new Date(), FAR_EAST);

      expect(diary.map((note) => note.actor)).toStrictEqual(['user']);
    } finally {
      await db.close();
    }
  });

  it('speaks only for the bed it was asked about', async () => {
    const db = await freshDatabase();
    try {
      const frost = await release(db, FROST);
      const elsewhere = await release(db, ELSEWHERE);
      await complete(db, frost);
      await complete(db, elsewhere);

      await asEngine(db);
      const diary = await readDiaryWindow(clientOver(db), SPACE, new Date(), FAR_EAST);

      expect(diary.map((note) => note.headline)).toStrictEqual([FROST.diaryHeadline]);
    } finally {
      await db.close();
    }
  });

  it('reaches back a fortnight and no further', async () => {
    const db = await freshDatabase();
    try {
      const frost = await release(db, FROST);
      await complete(db, frost);

      await asEngine(db);
      const diary = await readDiaryWindow(clientOver(db), SPACE, beyondTheFortnight(), FAR_EAST);

      expect(diary).toStrictEqual([]);
    } finally {
      await db.close();
    }
  });
});
