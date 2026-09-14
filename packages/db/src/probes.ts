import { PGlite } from '@electric-sql/pglite';
import {
  bandNamed,
  bedVolumeLitres,
  figureOf,
  type ContainerDepthBand,
  type ContainerLengthBand,
} from '@trellis/domain';

import type {
  MintedGarden,
  NewGarden,
  NewPlanting,
  NewPlantingInSpace,
  NewSpace,
} from './garden.js';
import {
  everythingUnder,
  outlivingReferences,
  stillHolding,
  type LeftBehind,
} from './left-behind.js';
import { loadAuthShim, loadMigrations } from './migrations.js';
import {
  reachedEveryView,
  viewsUnaccountedFor,
  whatIsReachableThroughAView,
  type UnaccountedViews,
  type UnassessableView,
  type ViewLeak,
  type ViewReach,
  type ViewSweep,
} from './reachable-through-a-view.js';

/**
 * What a probe expected the database to do.
 *
 * `allowed` means the statement should succeed. `rejected` means the database
 * itself should refuse it, by privilege, trigger, constraint or policy. A probe
 * that expects `rejected` and gets `allowed` is a hole in a guarantee the
 * product states outright.
 */
export type ProbeExpectation = 'allowed' | 'rejected';

/** The result of running one probe. */
export interface ProbeResult {
  readonly name: string;
  readonly expected: ProbeExpectation;
  readonly actual: ProbeExpectation;
  /** The database's own message when it refused, trimmed to its first line. */
  readonly message: string | null;
  readonly passed: boolean;
}

/** One row of the window-state table the probe report prints. */
export interface WindowStateRow {
  readonly status: string;
  readonly before: string;
  readonly inside: string;
  readonly lastDay: string;
  readonly past: string;
}

/** One status event, as the probe report prints it. */
export interface StatusEventRow {
  readonly toStatus: string;
  readonly actor: string;
  readonly backdatedHours: number;
  readonly reason: string | null;
}

/** Everything one probe run produced. */
export interface ProbeReport {
  readonly serverVersion: string;
  readonly probes: readonly ProbeResult[];
  readonly windowStates: readonly WindowStateRow[];
  readonly statusEvents: readonly StatusEventRow[];
}

/** Fixed identifiers, so the probe SQL reads as prose rather than as plumbing. */
const PROFILE_A = '11111111-1111-1111-1111-111111111111';
const PROFILE_B = '22222222-2222-2222-2222-222222222222';
const TASK_A = '33333333-3333-3333-3333-333333333333';
const TASK_B = '44444444-4444-4444-4444-444444444444';
const SPACE_A = '77777777-7777-7777-7777-777777777777';

/**
 * A third auth user, deliberately absent from the seed.
 *
 * The profile probes are the one stage that starts with no row, because what
 * they test is the moment a row first appears. It is also the profile the purge
 * probe deletes, so nothing the earlier stages built goes with it.
 */
const PROFILE_C = 'cccccccc-cccc-cccc-cccc-cccccccccccc';

/**
 * Two push tokens for one gardener, which is the case a column could not hold.
 *
 * The shape is Expo's rather than a bare string, so the probes read as the
 * thing they are about. Neither is a real token.
 */
const PUSH_TOKEN_PHONE = 'ExponentPushToken[probe-phone]';
const PUSH_TOKEN_TABLET = 'ExponentPushToken[probe-tablet]';

/** Two recorded model calls: one belonging to the seeded gardener, one to the new one. */
const AGENT_RUN_A = 'dddddddd-dddd-dddd-dddd-dddddddddddd';
const AGENT_RUN_C = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';

/**
 * The candidates the promotion and lattice stages run on, one per task they
 * need.
 *
 * Every task those stages touch is created by promoting one of these rather
 * than by inserting a row, because after 0015 the engine holds no INSERT on
 * `tasks` at all and a probe that reached around the rule it is testing would
 * prove nothing. `CANDIDATE_REFUSED` is the one that never becomes a task: it
 * sits at `rejected`, which is what promotion has to refuse.
 */
const CANDIDATE_PROMOTED = 'b0000000-0000-0000-0000-000000000001';
const CANDIDATE_CANCELLED = 'b0000000-0000-0000-0000-000000000002';
const CANDIDATE_DECLINED = 'b0000000-0000-0000-0000-000000000003';
const CANDIDATE_REFUSED = 'b0000000-0000-0000-0000-000000000004';

/**
 * The confirmation, which is the one family that files no diary entry.
 *
 * It is promoted with no diary lines at all, which is what
 * `observe.confirm.missed_job` in the template catalogue declares, and
 * completing it has to leave the book untouched. It names `TASK_A` as the job
 * it asks about, because a confirmation that could not name one would be a
 * question whose answer had nowhere to go.
 */
const CANDIDATE_QUESTION = 'b0000000-0000-0000-0000-000000000005';

/**
 * The released task the gardener gives up on, which is the one they may cancel.
 *
 * `trellis_status_change` answers `change` for a released task going to
 * `cancelled` with actor `user`, so this transition is the gardener's to make
 * and stays so. What `0046_a_gardener_writes_no_diary_line.sql` narrowed is what
 * it may carry: it takes no diary lines and files no entry, because a
 * caller-supplied line inserted here would be arbitrary prose behind a `user`
 * mark in the one record the product asks a gardener to trust.
 */
const CANDIDATE_GIVEN_UP = 'b0000000-0000-0000-0000-000000000006';

/** The six copy fields promotion takes, as one SQL argument list. */
const PROMOTION_COPY = `'Water the beetroot', 'About 1000 ml a pot.', 'Give each pot about 1000 ml at the base.', 'Watered the beetroot', 'About 1000 ml a pot.', 'The leaves lift again by evening.', 1`;

/** The two lines the engine has to supply when it cancels something. */
const CANCELLATION_COPY = `'Watering called off', '8 mm of rain fell overnight, so the bed was already wet.'`;

/** How far back the completed task is backdated, in hours. Inside its own window and in the past. */
const BACKDATE_HOURS = 20;

/**
 * The naive status function, reproduced so the defect can be demonstrated
 * rather than described.
 *
 * This is a lab artefact and it is deliberately not in any migration. It is the
 * version anyone would write from the recommendation alone: SECURITY DEFINER,
 * no explicit ownership check, no pinned search path. It lets any signed-in
 * caller complete any other caller's task, because SECURITY DEFINER runs as the
 * function owner and therefore bypasses row level security. Probe 10 asserts
 * that it does, which is what makes probe 11 worth anything.
 */
const NAIVE_STATUS_FUNCTION = `
CREATE FUNCTION naive_set_task_status(p_task uuid, p_status task_status)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $naive$
BEGIN
  UPDATE tasks SET status = p_status, status_changed_at = now() WHERE id = p_task;
END;
$naive$;
`;

/**
 * The one published crop, so a garden can plant something.
 *
 * `create_garden` resolves a planting's crop from its slug and takes the
 * version the project has published, which is the whole reason a planting does
 * not carry either. The version below is deliberately not 1, so a probe that
 * reads it back is reading the project's answer rather than a plausible
 * default.
 */
const CROP_RADISH = 'f0000000-0000-0000-0000-000000000001';
const PUBLISHED_VERSION = 4;

/**
 * Seed data for the probes: two profiles who do not know each other, one space
 * each, and one task each.
 */
const SEED = `
INSERT INTO profiles (id, auth_user_id, timezone, first_auth_provider) VALUES
  ('${PROFILE_A}', '${PROFILE_A}', 'America/Chicago', 'google'),
  ('${PROFILE_B}', '${PROFILE_B}', 'America/Chicago', 'google');

INSERT INTO climate_cells (
  cell_key, latitude, longitude, hardiness_zone, zone_source,
  mean_annual_extreme_min_c,
  last_frost_doy_p10, last_frost_doy_p50, last_frost_doy_p90,
  first_frost_doy_p10, first_frost_doy_p50, first_frost_doy_p90,
  growing_season_days, source_note, computed_at
) VALUES (
  'probe', 44.98, -93.26, '5a', 'usda_phzm', -29.2,
  105, 115, 125, 275, 285, 295, 167, 'probe fixture', now()
);

INSERT INTO locations (id, profile_id, label, latitude, longitude, timezone, country, source, climate_cell_key)
VALUES
  ('55555555-5555-5555-5555-555555555555', '${PROFILE_A}', 'A', 44.98, -93.26, 'America/Chicago', 'US', 'manual', 'probe'),
  ('66666666-6666-6666-6666-666666666666', '${PROFILE_B}', 'B', 44.98, -93.26, 'America/Chicago', 'US', 'manual', 'probe');

INSERT INTO garden_spaces (id, profile_id, name, exposure, placement, location_id, sun_hours_estimate, shade_level)
VALUES
  ('${SPACE_A}', '${PROFILE_A}', 'A bed', 'outdoor', 'backyard', '55555555-5555-5555-5555-555555555555', 6, 'none'),
  ('88888888-8888-8888-8888-888888888888', '${PROFILE_B}', 'B bed', 'outdoor', 'backyard', '66666666-6666-6666-6666-666666666666', 6, 'none');

INSERT INTO task_candidates (id, garden_space_id, rule_id, template_id, slot_values, urgency, weather_dependent, window_start, window_end, justification, status)
VALUES
  ('99999999-9999-9999-9999-999999999999', '${SPACE_A}', 'probe', 'probe', '{}', 2, false, now() - interval '2 days', now() + interval '5 days', '{}', 'approved'),
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '88888888-8888-8888-8888-888888888888', 'probe', 'probe', '{}', 2, false, now() - interval '2 days', now() + interval '5 days', '{}', 'approved');

INSERT INTO tasks (id, garden_space_id, candidate_id, template_id, slot_values, headline, card_body, instructions, diary_headline, diary_note, success_criterion, urgency, weather_dependent, window_start, window_end, created_at)
VALUES
  ('${TASK_A}', '${SPACE_A}', '99999999-9999-9999-9999-999999999999', 'probe',
   '{"volume_ml": 1000}', 'Water the radish', 'About 1000 ml a pot.', 'Give each pot about 1000 ml.',
   'Watered the radish', 'About 1000 ml a pot.', 'The leaves lift again by evening.', 2, false,
   now() - interval '2 days', now() + interval '5 days', now() - interval '2 days'),
  ('${TASK_B}', '88888888-8888-8888-8888-888888888888', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'probe',
   '{"volume_ml": 1000}', 'Water the radish', 'About 1000 ml a pot.', 'Give each pot about 1000 ml.',
   'Watered the radish', 'About 1000 ml a pot.', 'The leaves lift again by evening.', 2, false,
   now() - interval '2 days', now() + interval '5 days', now() - interval '2 days');

INSERT INTO task_status_events (task_id, to_status, actor, effective_at)
VALUES ('${TASK_A}', 'released', 'engine', now() - interval '2 days');

INSERT INTO task_candidates (id, garden_space_id, rule_id, template_id, slot_values, urgency, weather_dependent, window_start, window_end, justification, status)
VALUES
  ('${CANDIDATE_PROMOTED}', '${SPACE_A}', 'water.outdoor', 'water.outdoor.dry_spell', '{"volume_ml": 1000}', 2, true, now() - interval '1 day', now() + interval '1 day', '{}', 'approved'),
  ('${CANDIDATE_CANCELLED}', '${SPACE_A}', 'water.outdoor', 'water.outdoor.dry_spell', '{"volume_ml": 1000}', 2, true, now() - interval '1 day', now() + interval '1 day', '{}', 'approved'),
  ('${CANDIDATE_DECLINED}',  '${SPACE_A}', 'water.outdoor', 'water.outdoor.dry_spell', '{"volume_ml": 1000}', 2, true, now() - interval '1 day', now() + interval '1 day', '{}', 'approved'),
  ('${CANDIDATE_REFUSED}',   '${SPACE_A}', 'water.outdoor', 'water.outdoor.dry_spell', '{"volume_ml": 1000}', 2, true, now() - interval '1 day', now() + interval '1 day', '{}', 'rejected'),
  ('${CANDIDATE_QUESTION}',  '${SPACE_A}', 'observe.confirm', 'observe.confirm.missed_job', '{}', 2, false, now() - interval '1 day', now() + interval '1 day', '{}', 'approved'),
  ('${CANDIDATE_GIVEN_UP}',  '${SPACE_A}', 'water.outdoor', 'water.outdoor.dry_spell', '{"volume_ml": 1000}', 2, true, now() - interval '1 day', now() + interval '1 day', '{}', 'approved');

UPDATE task_candidates SET subject_task_id = '${TASK_A}' WHERE id = '${CANDIDATE_QUESTION}';

INSERT INTO crops (
  id, slug, published_version, common_name, scientific_name, crop_family,
  crop_category, lifecycle, difficulty, sun_requirement, sun_hours_min,
  frost_tolerance, container_suitable, indoor_viable, daylength_sensitivity,
  support_required, suitability_confidence, propagation_methods,
  days_to_maturity_basis, sowing_confidence, water_need, water_confidence,
  harvest_method, harvest_confidence, document, last_reviewed
) VALUES (
  '${CROP_RADISH}', 'radish', ${String(PUBLISHED_VERSION)}, 'Radish',
  'Raphanus sativus', 'brassica', 'vegetable_root', 'annual', 1, 'full_sun', 6,
  'hardy', true, 'no', 'day_neutral', 'none', 'high', '{direct_sow}',
  'sowing', 'high', 'moderate', 'high', 'lift_whole', 'high', '{}', '2026-08-01'
);
`;

/**
 * Starts an in-process PostgreSQL, applies the real migrations, and seeds it.
 *
 * The probes run against `supabase/migrations/*.sql` and not against a copy, so
 * a migration that drifts away from the design fails here rather than in
 * production.
 *
 * @returns A ready database. The caller closes it.
 */
export async function createProbeDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(await loadAuthShim());
  for (const migration of await loadMigrations()) {
    try {
      await db.exec(migration.sql);
    } catch (error) {
      throw new Error(
        `${migration.name}: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  }
  await db.exec(NAIVE_STATUS_FUNCTION);
  await db.exec(SEED);
  return db;
}

/**
 * Runs one statement and reports whether the database allowed or refused it.
 *
 * Every probe goes through here, so "rejected" always means the database itself
 * refused rather than the harness deciding it should have.
 *
 * @param db - The probe database.
 * @param name - What the probe is called in the report.
 * @param expected - What the design says should happen.
 * @param sql - The statement to attempt.
 * @returns The probe result.
 */
async function probe(
  db: PGlite,
  name: string,
  expected: ProbeExpectation,
  sql: string,
): Promise<ProbeResult> {
  try {
    await db.exec(sql);
    return { name, expected, actual: 'allowed', message: null, passed: expected === 'allowed' };
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).split('\n')[0] ?? '';
    return {
      name,
      expected,
      actual: 'rejected',
      message,
      passed: expected === 'rejected',
    };
  }
}

/**
 * Records a probe whose answer had to be counted rather than attempted.
 *
 * Row level security fails by returning nothing rather than by erroring, so a
 * hidden row and an empty table look identical to `probe`. The count travels as
 * the message whether the probe passed or failed, because the count is the
 * evidence and "0 rows" says more than "FAIL".
 *
 * @param name - What the probe is called in the report.
 * @param expected - What the design says should happen.
 * @param rows - How many rows the caller could actually see.
 * @returns The probe result.
 */
function counted(name: string, expected: ProbeExpectation, rows: number): ProbeResult {
  const actual: ProbeExpectation = rows > 0 ? 'allowed' : 'rejected';
  return {
    name,
    expected,
    actual,
    message: `visible rows: ${String(rows)}`,
    passed: actual === expected,
  };
}

/**
 * Turns a function's own boolean answer into a probe result.
 *
 * `record_notification` refuses by returning false rather than by raising,
 * because a spent budget and a task already told about are the system working
 * rather than a failure, and a caller that had to catch an exception to learn
 * "no message today" would treat both as errors. So the probe reads the answer
 * instead of reading whether the statement survived.
 *
 * @param name - What the probe is about.
 * @param expected - Whether the claim should have been granted.
 * @param granted - What the function answered.
 * @returns The result.
 */
function sent(name: string, expected: boolean, granted: boolean | undefined): ProbeResult {
  const expectation: ProbeExpectation = expected ? 'allowed' : 'rejected';
  const actual: ProbeExpectation = granted === true ? 'allowed' : 'rejected';
  return {
    name,
    expected: expectation,
    actual,
    message: `claim granted: ${String(granted ?? false)}`,
    passed: actual === expectation,
  };
}

/**
 * Runs a `count(*)` query and returns the number.
 *
 * @param db - The probe database.
 * @param sql - A query whose first column is the count.
 * @returns The count.
 */
async function countRows(db: PGlite, sql: string): Promise<number> {
  const rows = await db.query<{ count: string }>(sql);
  return Number(rows.rows[0]?.count ?? '0');
}

/** Signs a caller in as the given profile, in the role a mobile client connects as. */
async function signIn(db: PGlite, profileId: string): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '${profileId}', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/**
 * The signed-in role with no session behind it.
 *
 * Not the same as `asOwner`: this is the anonymous caller a request with no
 * valid token arrives as, which is who `ensure_profile` has to refuse.
 */
async function signedOut(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
  await db.exec(`SET ROLE authenticated;`);
}

/** Returns to the owning role, which is how a migration or a psql session connects. */
async function asOwner(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
}

/** Layer 1: the column grant, which the application role cannot talk its way past. */
async function probeColumnGrant(db: PGlite): Promise<ProbeResult[]> {
  await db.exec('SET ROLE trellis_app;');
  const results = [
    await probe(
      db,
      'app role edits instructions (column grant)',
      'rejected',
      `UPDATE tasks SET instructions = 'rewritten' WHERE id = '${TASK_A}';`,
    ),
    await probe(
      db,
      'app role edits slot_values (added column, same guard)',
      'rejected',
      `UPDATE tasks SET slot_values = '{"volume_ml": 9999}' WHERE id = '${TASK_A}';`,
    ),
  ];
  await asOwner(db);
  return results;
}

/** Layer 2: the trigger, which the owning role cannot talk its way past either. */
async function probeTrigger(db: PGlite): Promise<ProbeResult[]> {
  return [
    await probe(
      db,
      'owner edits headline (trigger)',
      'rejected',
      `UPDATE tasks SET headline = 'rewritten' WHERE id = '${TASK_A}';`,
    ),
    await probe(
      db,
      'owner edits weather_dependent (added column, trigger)',
      'rejected',
      `UPDATE tasks SET weather_dependent = true WHERE id = '${TASK_A}';`,
    ),
    await probe(
      db,
      'owner edits status (trigger allows)',
      'allowed',
      `UPDATE tasks SET status = 'released' WHERE id = '${TASK_A}';`,
    ),
  ];
}

/** Layer 3: the append-only log, and the one escape hatch deletion is allowed through. */
async function probeAppendOnlyLog(db: PGlite): Promise<ProbeResult[]> {
  return [
    await probe(
      db,
      'UPDATE a status event (append-only)',
      'rejected',
      `UPDATE task_status_events SET to_status = 'completed' WHERE task_id = '${TASK_A}';`,
    ),
    await probe(
      db,
      'DELETE a status event (append-only)',
      'rejected',
      `DELETE FROM task_status_events WHERE task_id = '${TASK_A}';`,
    ),
    await probe(
      db,
      'DELETE a task, cascading into the append-only log',
      'rejected',
      `DELETE FROM tasks WHERE id = '${TASK_A}';`,
    ),
    await probe(
      db,
      'purge a task with trellis.allow_purge set (deletion path)',
      'allowed',
      `BEGIN;
         SELECT set_config('trellis.allow_purge', 'on', true);
         DELETE FROM tasks WHERE id = '${TASK_B}';
         COMMIT;`,
    ),
  ];
}

/**
 * The status function, naive against hardened.
 *
 * The naive version is kept in the migrations purely so this probe can show the
 * defect it has: any signed-in user can complete another user's task. The
 * hardened one re-checks ownership inside the function and pins its search path.
 */
async function probeStatusFunction(db: PGlite): Promise<ProbeResult[]> {
  await db.exec(`
      INSERT INTO tasks (id, garden_space_id, candidate_id, template_id, slot_values, headline, card_body, instructions, diary_headline, diary_note, success_criterion, urgency, weather_dependent, window_start, window_end, created_at)
      VALUES ('${TASK_B}', '88888888-8888-8888-8888-888888888888', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'probe',
              '{}', 'B task', 'B card body', 'B instructions', 'B diary headline', 'B diary note', 'B success criterion', 2, false,
              now() - interval '2 days', now() + interval '5 days', now() - interval '2 days');
    `);

  await signIn(db, PROFILE_B);
  const naive = await probe(
    db,
    'NAIVE set_task_status: B completes A task (the defect)',
    'allowed',
    `SELECT naive_set_task_status('${TASK_A}', 'completed');`,
  );

  await asOwner(db);
  await db.exec(`UPDATE tasks SET status = 'released' WHERE id = '${TASK_A}';`);

  await signIn(db, PROFILE_B);
  const asStranger = [
    await probe(
      db,
      'HARDENED set_task_status: B completes A task',
      'rejected',
      `SELECT set_task_status('${TASK_A}', 'completed', 'user', 'user_completed', NULL, now() - interval '1 hour');`,
    ),
    await probe(
      db,
      "status_actor: a signed-in caller passing actor => 'engine'",
      'rejected',
      `SELECT set_task_status('${TASK_B}', 'cancelled', 'engine', 'precondition_false', NULL, now() - interval '1 hour');`,
    ),
  ];

  await signIn(db, PROFILE_A);
  const asOwnerOfTask = [
    await probe(
      db,
      'HARDENED set_task_status: effective_at in the future',
      'rejected',
      `SELECT set_task_status('${TASK_A}', 'completed', 'user', 'user_completed', NULL, now() + interval '1 hour');`,
    ),
    await probe(
      db,
      'HARDENED set_task_status: effective_at before the task',
      'rejected',
      `SELECT set_task_status('${TASK_A}', 'completed', 'user', 'user_completed', NULL, now() - interval '10 days');`,
    ),
    await probe(
      db,
      `HARDENED set_task_status: owner completes, backdated ${BACKDATE_HOURS}h`,
      'allowed',
      `SELECT set_task_status('${TASK_A}', 'completed', 'user', 'user_completed', 'did it on Saturday', now() - interval '${BACKDATE_HOURS} hours');`,
    ),
  ];

  return [naive, ...asStranger, ...asOwnerOfTask];
}

/**
 * What one client role reaches through a leaking view, in a line.
 *
 * Each table carries why it was not that role's to read, because a missing
 * grant and a policy are two different faults with two different repairs and a
 * report that said only "leaks" would leave the reader to find out which.
 *
 * @param reach - One role and the tables it reaches through the view.
 * @returns The role and its tables, for the probe's message.
 */
function describeReach(reach: ViewReach): string {
  const tables = reach.withheld
    .map((withheld) => `${withheld.table} (${withheld.reasons.join(' and ')})`)
    .join(', ');
  return `${reach.role} reaches ${tables}`;
}

/**
 * One leaking view, in a line.
 *
 * @param leak - The view and every client role it hands rows to.
 * @returns The view and its roles, for the probe's message.
 */
function describeLeak(leak: ViewLeak): string {
  return `${leak.view}: ${leak.reaches.map(describeReach).join('; ')}`;
}

/**
 * Whether one gardener can see profile A's task through the named relation.
 *
 * Asked of the table and of the view over it by `probeRowLevelSecurity` below,
 * because the whole point of the pair is that they are the same question and
 * had two different answers.
 *
 * @param db - The probe database.
 * @param relation - The table or view to read it through.
 * @param profileId - The gardener asking.
 * @returns How many rows they could see, which is nought or one.
 */
async function taskAVisibleTo(db: PGlite, relation: string, profileId: string): Promise<number> {
  await signIn(db, profileId);
  return countRows(db, `SELECT count(*)::text AS count FROM ${relation} WHERE id = '${TASK_A}';`);
}

/**
 * Row level security, which fails by returning nothing rather than by erroring.
 *
 * That is why these are counted rather than run through `probe`: a policy that
 * silently hides a row looks exactly like a query that found none.
 *
 * One task is read through two relations, `tasks` and `task_view`, because
 * those are two different questions rather than one asked twice. A view
 * runs with the rights of whoever owns it unless it is told otherwise, and
 * `0005_tasks_immutability.sql` created `task_view` without `security_invoker`,
 * so it read `tasks` as `postgres`, which owns both, and `tasks_owner_read`
 * never applied to it at all. The policy on the table was real the whole time
 * and answered correctly to anybody who read the table, so measuring the table
 * proves nothing about the view.
 * `0048_a_view_obeys_the_policies_under_it.sql` is what closes that, and these
 * are what would fail if it were taken away again.
 *
 * Both directions are asked of the view rather than the refusal alone, because
 * turning the policies on is how a leak becomes a lockout. A read that succeeds
 * and returns nothing looks exactly like an empty garden, which is what six
 * reference tables answered every signed-in gardener with until
 * `0047_a_reference_table_every_signed_in_gardener_can_read.sql`. So the
 * reading that proves profile B is refused is worth nothing without the one
 * beside it proving profile A is not.
 */
async function probeRowLevelSecurity(db: PGlite): Promise<ProbeResult[]> {
  const strangerSawTable = await taskAVisibleTo(db, 'tasks', PROFILE_B);
  const ownerSawTable = await taskAVisibleTo(db, 'tasks', PROFILE_A);
  const strangerSawView = await taskAVisibleTo(db, 'task_view', PROFILE_B);
  const ownerSawView = await taskAVisibleTo(db, 'task_view', PROFILE_A);

  return [
    counted('RLS: profile B reads profile A task', 'rejected', strangerSawTable),
    counted('RLS: profile A reads its own task', 'allowed', ownerSawTable),
    counted('RLS: profile B reads profile A task through task_view', 'rejected', strangerSawView),
    counted('RLS: profile A reads its own task through task_view', 'allowed', ownerSawView),
  ];
}

/**
 * Every table the signed-in role is granted SELECT on, and whether a policy
 * stands behind that grant.
 *
 * A grant is a permission to ask. A policy is what decides how much of the
 * answer comes back, and a table with row level security on and no policy that
 * applies answers **every** reader with nothing at all. So a `GRANT SELECT`
 * with no policy behind it is a grant that can be made inert by one statement
 * somewhere else, and that statement is not hypothetical here: Supabase runs an
 * event trigger of its own on every `CREATE TABLE` in `public` which switches
 * row level security on, so on every hosted project the trigger has already run
 * against every table this repository has ever created.
 *
 * That is why the question is asked whatever a table's row level security is
 * set to today. Asking only about the tables it is on for would answer about
 * this in-process database, where the platform trigger does not exist and the
 * answer is always yes, and answering about a database that resembles nothing
 * the product runs on is exactly how `climate_cells` and `crops` came to be
 * unreadable to every signed-in gardener from the day they were created until
 * `0047_a_reference_table_every_signed_in_gardener_can_read.sql`. What that
 * cost was a garden nobody could reach on a fresh install, reported as being
 * out of range, with a retry that could never clear it.
 *
 * Views are left out because a policy cannot be created on one, and that is a
 * limit of this probe rather than a statement that they are safe. What covers
 * them instead is `probeViewRights` below, which asks the question a view can
 * answer: whether it reads its tables as whoever queried it. `task_view` is the
 * only view in the grant list, `0005_tasks_immutability.sql` created it without
 * `security_invoker`, and a view without it evaluates row level security as its
 * own owner: measured on 1 September 2026 against the real migrations, a
 * signed-in caller reads one task of two through `tasks` and both of them
 * through `task_view`. `0048_a_view_obeys_the_policies_under_it.sql` is what
 * closed that, `probeRowLevelSecurity` above is what would fail if it were
 * taken away again, and the sweep beside it is what would report the next one.
 * The three the platform granted in `docs/hosted-schema-drift.md` are still the
 * captain's.
 *
 * The sweep is written as a statement the database refuses rather than as a
 * count, so the offending table names travel in the database's own message and
 * a reader is told which grant is inert rather than how many are.
 */
const INERT_GRANTS = `
DO $$
DECLARE inert text;
BEGIN
  SELECT string_agg(c.relname, ', ' ORDER BY c.relname) INTO inert
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relkind IN ('r', 'p')
    AND has_table_privilege('authenticated', c.oid, 'SELECT')
    AND NOT EXISTS (
      SELECT 1
      FROM pg_policy p
      WHERE p.polrelid = c.oid
        AND p.polpermissive
        AND p.polcmd IN ('r', '*')
        AND EXISTS (
          SELECT 1 FROM unnest(p.polroles) AS applies(role_oid)
          WHERE applies.role_oid = 0 OR pg_has_role('authenticated', applies.role_oid, 'USAGE')
        )
    );
  IF inert IS NOT NULL THEN
    RAISE EXCEPTION 'the signed-in role is granted SELECT with no policy behind it on: %', inert;
  END IF;
END
$$;`;

/**
 * The grant and the policy read together, which is the pair that has to hold.
 *
 * The sweep states the rule over every table there is, so a table granted
 * tomorrow is covered on the day it is granted. The two counts under it are the
 * same claim made the way a gardener meets it: these are the two reference
 * tables `restoreGarden` reads, and both answered a signed-in caller with
 * nothing on the hosted project on 1 September 2026.
 */
async function probeInertGrants(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const sweep = await probe(
    db,
    'grants: every table the signed-in role may read has a policy',
    'allowed',
    INERT_GRANTS,
  );

  await signIn(db, PROFILE_A);
  const cellSeen = await countRows(
    db,
    `SELECT count(*)::text AS count FROM climate_cells WHERE cell_key = 'probe';`,
  );
  const cropSeen = await countRows(
    db,
    `SELECT count(*)::text AS count FROM crops WHERE slug = 'radish';`,
  );

  return [
    sweep,
    counted(
      'reference: a signed-in gardener reads the cell their garden names',
      'allowed',
      cellSeen,
    ),
    counted(
      'reference: a signed-in gardener reads the crop their planting names',
      'allowed',
      cropSeen,
    ),
  ];
}

/**
 * One view the sweep refused to certify, in a line.
 *
 * It names what stopped the judgement rather than only that one did, because
 * "un-assessable" on its own leaves the reader to work out whether that means a
 * schema this does not sweep, a relation kind it has no reading for, a function
 * whose body the catalogue never parsed, or a defect.
 *
 * @param refused - The view, who reaches it, and what it depends on unmodelled.
 * @returns The view and the dependencies that stopped it being judged.
 */
function describeRefusal(refused: UnassessableView): string {
  const who = refused.reachableBy.join(' and ');
  const what = refused.unmodelled
    .map((read) => `${read.dependency}, because ${read.reason}`)
    .join(', and ');
  return `${refused.view} (read by ${who}) depends on ${what}`;
}

/**
 * How much of `public` the sweep really covered, in the words all three probes
 * open with.
 *
 * The green line these three print is the evidence this whole guard exists to
 * produce, and it has claimed more than was measured five times over. First that
 * no view ran as its owner, when an owner-rights view over a table the client can
 * already read is deliberately left alone. Then that no view read outside
 * `public`, when a view running as its invoker is never examined for that at all.
 * Then a count taken before the classification it counted, so a view the sweep
 * went on to refuse was already in the tally of the ones it had judged. And then
 * that nothing depends on anything this cannot model, on a run where a view
 * demonstrably did and a proven leak had taken it out of the refusals.
 *
 * And then a numerator counting the views the sweep reached against a denominator
 * counting every view there is, so a green run on the current tree read
 * `judged 0 of 1 view in public` with nothing anywhere saying where the one went.
 *
 * Every one of those was a hand-written sentence that stopped being true when the
 * sweep moved underneath it, so rewording is what invites the sixth. This states
 * the finished classification and nothing else: the numbers come off a sweep that
 * has already answered for every view it reached, one figure per bucket, and
 * `everyViewLandedInOneList` is what holds those buckets to `views` on the run
 * this sentence is printed on, rather than a sentence promising they do. So no
 * branch can add to a count after the sentence is built, no view falls outside
 * every figure in it, and no adjective is left carrying a claim.
 *
 * @param sweep - What the sweep found, and how much it covered.
 * @returns The clause naming what was examined and what was left unmodelled.
 */
function viewsExamined(sweep: ViewSweep): string {
  const total = sweep.views.length;
  const overAGap = sweep.judgedWithSomethingUnmodelled.length;
  return [
    `judged ${String(sweep.judged.length)} of ${String(total)} ${total === 1 ? 'view' : 'views'} in public`,
    `${String(overAGap)} of them over a dependency it could not model`,
    `refused ${String(sweep.unassessable.length)} it could not judge whole`,
    `and passed over ${String(sweep.passedOver.length)} that can hand out nothing`,
  ].join(', ');
}

/**
 * Reports whether any view can hand a client a row it could not have read from
 * the table under it.
 *
 * This exists because the fault it looks for was invisible to everything else
 * in this repository. `pnpm db:verify` builds its database from the same
 * migrations, so a view created without `security_invoker` is created that way
 * here too and every probe over it stays green; the schema comparison of the
 * day reported only what a hosted project lacked against the repository, and
 * the repository was what was wrong. The probe beside this one is no help
 * either: the policy on `tasks` is real and answers correctly to anybody
 * reading the table, so measuring the table says nothing whatever about the
 * view over it. Measured on
 * the hosted development project on 1 September 2026, before
 * `0048_a_view_obeys_the_policies_under_it.sql`: a caller carrying the
 * publishable key and no session read 0 task rows of 13 through `tasks` and 13
 * of 13 through `task_view`.
 *
 * It names no view, for the reason `left-behind.ts` names no table.
 *
 * @param sweep - What the sweep found, and how much it covered.
 * @returns The probe result.
 */
function noViewHandsOutMoreThanItsReaderHolds(sweep: ViewSweep): ProbeResult {
  const passed = sweep.leaks.length === 0;
  const where = sweep.leaks.map(describeLeak).join('; ');
  return {
    name: 'views: none hands out a row its reader could not read',
    expected: 'allowed',
    actual: passed ? 'allowed' : 'rejected',
    message: passed ? viewsExamined(sweep) : `hands out more: ${where}`,
    passed,
  };
}

/**
 * Reports whether the sweep beside this one refused to certify any view at all.
 *
 * The heading names the refusal rather than the guarantee, because the refusal
 * is the whole of what this turns on and the guarantee is wider than it. A view
 * proven to leak is reported as a leak alone, so it is absent from the refused
 * list however much of what it reads went unmodelled, and this probe therefore
 * passes on a database holding one. That is correct, since nothing was refused,
 * and it is not the sentence "every view was judged all the way down": the
 * probe beside it is what fails such a run, and the shared line under all three
 * counts the gap either way.
 *
 * The sweep models a table or a view in `public`, and a function whose body the
 * catalogue recorded. So a judged view depending on a relation in another schema,
 * a foreign table, a sequence, or a function whose body was never parsed is one
 * it cannot answer for: it does not know what that dependency withholds, so it
 * cannot say the view hands out nothing. "I cannot answer" is not "no", and a
 * sweep that quietly counted it as one would be the false assurance the sweep
 * exists to remove, so the refusal fails the run in its own right rather than
 * being folded into the leak count.
 *
 * It is reported apart from a leak because the two are different claims: one says
 * rows really are handed out, and this one says nobody here knows. A view that is
 * both is reported as a leak alone, because the proven answer is the one somebody
 * has to act on, and the gap it was answered for over is still in the line under
 * all three probes, because that line counts the whole classification rather
 * than the refusals alone.
 *
 * Nothing in the migrations depends on anything unmodelled today, which is what
 * makes the refusal affordable and is why there is no way to except a view from
 * it.
 *
 * @param sweep - What the sweep found, and how much it covered.
 * @returns The probe result.
 */
function everyJudgedViewCouldBeJudgedWhole(sweep: ViewSweep): ProbeResult {
  const passed = sweep.unassessable.length === 0;
  const where = sweep.unassessable.map(describeRefusal).join('; ');
  return {
    name: 'views: the sweep refused to certify none',
    expected: 'allowed',
    actual: passed ? 'allowed' : 'rejected',
    message: passed ? viewsExamined(sweep) : `cannot model: ${where}`,
    passed,
  };
}

/**
 * One clause of the partition failure, or nothing where that way of failing did
 * not happen.
 *
 * @param label - What this set of names is, said as the report says it.
 * @param views - The views in it, sorted.
 * @returns The clause, or an empty list where there is nothing to say.
 */
function unaccountedClause(label: string, views: readonly string[]): readonly string[] {
  return views.length > 0 ? [`${label}: ${views.join(', ')}`] : [];
}

/**
 * Which views the three buckets lost, duplicated or invented, in a line.
 *
 * It names them rather than saying the partition broke, because the three ways
 * to break it are three different defects: a view the walk dropped before it was
 * classified, a view two answers both claim, and a name counted that the sweep
 * never swept. A reader handed only the first of those has to go back into the
 * walk to find out which.
 *
 * @param missed - What the buckets failed to account for exactly once.
 * @returns One clause per way it failed, joined.
 */
function describeUnaccounted(missed: UnaccountedViews): string {
  return [
    ...unaccountedClause('in no list', missed.inNoList),
    ...unaccountedClause('in more than one list', missed.inMoreThanOneList),
    ...unaccountedClause('counted but never swept', missed.countedButNeverSwept),
  ].join('; ');
}

/**
 * Reports whether the sweep really did put every view in `public` into exactly
 * one of its three lists, on the run the two probes beside this one report on.
 *
 * The line all three print is built from one figure per bucket, and it can only
 * be read as a statement about `public` while those buckets account for every
 * view in it. That was held by a sentence in a docblock and by one assertion
 * over the eighteen-view fixture, and neither reaches this run: the fifth form
 * of the overclaim was a `continue` in the walk that dropped a view out of every
 * bucket, and the next skip guarded on something the fixture happens not to hold
 * would once again print `judged 0 of 1 view in public` against the real
 * migrations with nothing anywhere failing.
 *
 * It is a failing probe rather than a thrown error because this guard exists to
 * refuse rather than to certify quietly, so a broken partition belongs in the
 * same shape as a proven leak. A throw reads as the tool being broken rather
 * than the schema being wrong, and it loses the names.
 *
 * @param sweep - What the sweep found, and how much it covered.
 * @returns The probe result.
 */
export function everyViewLandedInOneList(sweep: ViewSweep): ProbeResult {
  const passed = reachedEveryView(sweep);
  const where = describeUnaccounted(viewsUnaccountedFor(sweep));
  return {
    name: 'views: every one in public landed in exactly one list',
    expected: 'allowed',
    actual: passed ? 'allowed' : 'rejected',
    message: passed ? viewsExamined(sweep) : `unaccounted for: ${where}`,
    passed,
  };
}

/**
 * The question `probeRowLevelSecurity` asks of `task_view` by name, asked of
 * every view in `public` instead.
 *
 * The two are different claims and both are wanted. That one reads one task
 * through one view four times over and is the acceptance test for
 * `0048_a_view_obeys_the_policies_under_it.sql`: it names the view, it names
 * the row, and it would fail if the migration were taken away again. It says
 * nothing whatever about the second view somebody writes tomorrow, because a
 * probe that names a relation can only ever speak for that relation.
 *
 * This names none, for the reason `left-behind.ts` names no table. It asks the
 * catalogue which views exist, which client roles may select from them, and
 * what each of them reads, so a view added after today is swept on the day it
 * is added rather than on the day somebody remembers to write a probe for it.
 *
 * The sweep's three answers are reported as three probes rather than one, so a
 * run that fails says which of them failed: rows are handed out, a view could
 * not be judged all the way down, or the three lists the shared line is built
 * from do not account for every view in `public`.
 */
async function probeViewRights(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const sweep = await whatIsReachableThroughAView(db);

  return [
    noViewHandsOutMoreThanItsReaderHolds(sweep),
    everyJudgedViewCouldBeJudgedWhole(sweep),
    everyViewLandedInOneList(sweep),
  ];
}

/** The two check constraints the typed actor added. */
async function probeActorConstraints(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  return [
    await probe(
      db,
      "actor_profile_iff_user: an 'engine' event with a profile id",
      'rejected',
      `INSERT INTO task_status_events (task_id, to_status, actor, actor_profile_id, effective_at)
         VALUES ('${TASK_A}', 'cancelled', 'engine', '${PROFILE_A}', now());`,
    ),
    await probe(
      db,
      "agent_cannot_complete: an 'agent' event with to_status completed",
      'rejected',
      `INSERT INTO task_status_events (task_id, to_status, actor, effective_at)
         VALUES ('${TASK_A}', 'completed', 'agent', now());`,
    ),
  ];
}

/** Signs the caller in as the engine, which is the role with no session behind it. */
async function asEngine(db: PGlite): Promise<void> {
  await db.exec(`RESET ROLE;`);
  await db.exec(`SELECT set_config('request.jwt.claim.sub', '', false);`);
  await db.exec(`SET ROLE trellis_app;`);
}

/**
 * The task promotion produced from one candidate.
 *
 * Read back rather than captured from the function's return value, because
 * every probe runs its statement through `exec` so that a refusal is the
 * database refusing rather than the harness deciding.
 *
 * @param db - The probe database.
 * @param candidate - The candidate the task should cite.
 * @returns The task id, or the empty string where nothing was promoted.
 */
async function taskFor(db: PGlite, candidate: string): Promise<string> {
  const rows = await db.query<{ id: string }>(
    `SELECT id FROM tasks WHERE candidate_id = '${candidate}';`,
  );
  return rows.rows[0]?.id ?? '';
}

/**
 * Promotion: the only door into `tasks`, and what it refuses to be told.
 *
 * The first probe is the one that makes the rest worth anything. Before 0015
 * the engine held table-level INSERT and promotion was a convention; the engine
 * inserting a task by hand now fails on privilege, so every task after this
 * point in the suite exists because the function made it.
 *
 * The rest are the three claims the function makes. Only an approved candidate
 * is promoted, because the review pass is veto-only and a vetoed or rejected
 * candidate must have no path to a task at all. A candidate is promoted once,
 * enforced by a unique constraint rather than by a read followed by a write, so
 * two concurrent passes cannot both pass it. And the task's own facts come off
 * the candidate rather than off the caller, so promotion cannot move work into
 * another gardener's space or widen a window the validator sized.
 */
async function probePromotion(db: PGlite): Promise<ProbeResult[]> {
  await asEngine(db);
  const byHand = await probe(
    db,
    'tasks: the engine inserts a task directly',
    'rejected',
    `INSERT INTO tasks (garden_space_id, candidate_id, template_id, slot_values, headline, card_body, instructions, diary_headline, diary_note, success_criterion, urgency, weather_dependent, window_start, window_end)
       VALUES ('${SPACE_A}', '${CANDIDATE_PROMOTED}', 'probe', '{}', 'h', 'c', 'i', 'dh', 'dn', 's', 2, false, now(), now() + interval '1 day');`,
  );
  const notApproved = await probe(
    db,
    'promote_candidate: a candidate the validator rejected',
    'rejected',
    `SELECT promote_candidate('${CANDIDATE_REFUSED}', ${PROMOTION_COPY});`,
  );
  const noHeadline = await probe(
    db,
    'promote_candidate: a task with a blank headline',
    'rejected',
    `SELECT promote_candidate('${CANDIDATE_PROMOTED}', '  ', 'c', 'i', 'dh', 'dn', 's', 1);`,
  );
  const promoted = await probe(
    db,
    'promote_candidate: the engine promotes an approved candidate',
    'allowed',
    `SELECT promote_candidate('${CANDIDATE_PROMOTED}', ${PROMOTION_COPY});`,
  );
  const twice = await probe(
    db,
    'promote_candidate: the same candidate a second time',
    'rejected',
    `SELECT promote_candidate('${CANDIDATE_PROMOTED}', ${PROMOTION_COPY});`,
  );
  // Every structural fact on the task, checked against the candidate it came
  // from. A single count, because any one of them differing is the same defect:
  // promotion decided something it was not allowed to decide.
  const fromTheCandidate = await countRows(
    db,
    `SELECT count(*)::text AS count
       FROM tasks t JOIN task_candidates c ON c.id = t.candidate_id
      WHERE c.id = '${CANDIDATE_PROMOTED}'
        AND t.garden_space_id = c.garden_space_id
        AND t.template_id = c.template_id
        AND t.slot_values = c.slot_values
        AND t.urgency = c.urgency
        AND t.weather_dependent = c.weather_dependent
        AND t.window_start = c.window_start
        AND t.window_end = c.window_end
        AND t.status = 'released';`,
  );
  const released = await countRows(
    db,
    `SELECT count(*)::text AS count FROM task_status_events e
       JOIN tasks t ON t.id = e.task_id
      WHERE t.candidate_id = '${CANDIDATE_PROMOTED}'
        AND e.from_status IS NULL AND e.to_status = 'released' AND e.actor = 'engine';`,
  );

  await signIn(db, PROFILE_A);
  const asTheGardener = await probe(
    db,
    'promote_candidate: the signed-in gardener promotes',
    'rejected',
    `SELECT promote_candidate('${CANDIDATE_CANCELLED}', ${PROMOTION_COPY});`,
  );

  await asOwner(db);
  return [
    byHand,
    notApproved,
    noHeadline,
    promoted,
    twice,
    counted(
      'promote_candidate: the task carries the candidate own facts',
      'allowed',
      fromTheCandidate,
    ),
    counted('promote_candidate: the log opens with a release event', 'allowed', released),
    asTheGardener,
  ];
}

/**
 * The status lattice, and the one row of it that comes from the vision.
 *
 * A repeat is not a failure and is not an event: a phone that was out of signal
 * retries what it could not send, and the retry of a completion that already
 * landed must leave the log and the diary exactly as they were. A completion is
 * final, because it is a fact the gardener reported and nothing the engine later
 * concludes overrides it. And a gardener's completion beats the engine's
 * cancellation, which is the whole of "the user's input is always the source of
 * truth" written as one transition.
 */
async function probeStatusLattice(db: PGlite): Promise<ProbeResult[]> {
  await asEngine(db);
  await db.exec(`SELECT promote_candidate('${CANDIDATE_CANCELLED}', ${PROMOTION_COPY});`);
  const cancelled = await taskFor(db, CANDIDATE_CANCELLED);
  const promoted = await taskFor(db, CANDIDATE_PROMOTED);

  const engineCancels = await probe(
    db,
    'set_task_status: the engine cancels, with its reason in words',
    'allowed',
    `SELECT set_task_status('${cancelled}', 'cancelled', 'engine', 'rain_satisfied', '8 mm overnight', now(), ${CANCELLATION_COPY});`,
  );

  await signIn(db, PROFILE_A);
  const completes = await probe(
    db,
    'set_task_status: the gardener completes a released task',
    'allowed',
    `SELECT set_task_status('${promoted}', 'completed', 'user', 'user_completed', NULL, now());`,
  );
  const again = await probe(
    db,
    'set_task_status: the same completion sent a second time',
    'allowed',
    `SELECT set_task_status('${promoted}', 'completed', 'user', 'user_completed', NULL, now());`,
  );
  const wroteOnce = await countRows(
    db,
    `SELECT count(*)::text AS count FROM task_status_events
      WHERE task_id = '${promoted}' AND to_status = 'completed';`,
  );
  const beatsTheEngine = await probe(
    db,
    'set_task_status: the gardener completes what the engine cancelled',
    'allowed',
    `SELECT set_task_status('${cancelled}', 'completed', 'user', 'user_completed', NULL, now());`,
  );
  const bothKept = await countRows(
    db,
    `SELECT count(*)::text AS count FROM task_status_events
      WHERE task_id = '${cancelled}' AND to_status IN ('cancelled', 'completed');`,
  );
  const backwards = await probe(
    db,
    'set_task_status: a released status, which only promotion writes',
    'rejected',
    `SELECT set_task_status('${promoted}', 'released', 'user', NULL, NULL, now());`,
  );

  await asEngine(db);
  const engineOverrides = await probe(
    db,
    'set_task_status: the engine cancels what the gardener completed',
    'rejected',
    `SELECT set_task_status('${promoted}', 'cancelled', 'engine', 'precondition_false', NULL, now(), ${CANCELLATION_COPY});`,
  );

  await asOwner(db);
  return [
    engineCancels,
    completes,
    again,
    counted('set_task_status: the repeat appended nothing', 'allowed', wroteOnce),
    beatsTheEngine,
    counted('set_task_status: the log keeps both the cancel and the answer', 'allowed', bothKept),
    backwards,
    engineOverrides,
  ];
}

/**
 * The diary, written in the same transaction and never by the caller.
 *
 * Where the words come from is the whole of this stage. A completion files the
 * task's own two lines, written from the template it was written from, and a
 * client that could supply its own would be able to write anything into the one
 * record the product asks a gardener to trust. A cancellation is the agent
 * explaining its own decision, no template covers it, and a nullable parameter
 * is how "it always says why" becomes optional in practice, so it is refused
 * without both lines. A gardener saying they did not do something files nothing:
 * `diary_entry_kind.task_expired` scopes that entry to the engine, because an
 * assumption is worth writing down and a fact the gardener just stated is not.
 *
 * The rule is about the actor and not about the status, which is what
 * `0046_a_gardener_writes_no_diary_line.sql` corrected: reading the status left
 * a released task cancelled by its own gardener carrying the caller's prose into
 * a `user`-marked entry. So a `user` call supplies neither line at any status,
 * and a `user` call that is not a completion files no entry at all.
 */
async function probeDiaryWrite(db: PGlite): Promise<ProbeResult[]> {
  await asEngine(db);
  await db.exec(`SELECT promote_candidate('${CANDIDATE_DECLINED}', ${PROMOTION_COPY});`);
  await db.exec(`SELECT promote_candidate('${CANDIDATE_GIVEN_UP}', ${PROMOTION_COPY});`);
  const declined = await taskFor(db, CANDIDATE_DECLINED);
  const givenUp = await taskFor(db, CANDIDATE_GIVEN_UP);
  const promoted = await taskFor(db, CANDIDATE_PROMOTED);
  const cancelled = await taskFor(db, CANDIDATE_CANCELLED);

  const halfAPair = await probe(
    db,
    'promote_candidate: a task with a diary headline and no note',
    'rejected',
    `SELECT promote_candidate('${CANDIDATE_QUESTION}', 'Did you water it?', 'c', 'i', 'Watered it', NULL, 's', NULL);`,
  );
  const question = await probe(
    db,
    'promote_candidate: a confirmation, which files no diary entry',
    'allowed',
    `SELECT promote_candidate('${CANDIDATE_QUESTION}', 'Did you water it?', 'c', 'i', NULL, NULL, 's', NULL);`,
  );
  const questionTask = await taskFor(db, CANDIDATE_QUESTION);
  // Promotion copies the reference off the candidate like every other
  // structural fact, so a confirmation reaches the phone able to say which job
  // it is about.
  const namesItsSubject = await countRows(
    db,
    `SELECT count(*)::text AS count FROM tasks WHERE id = '${questionTask}' AND subject_task_id = '${TASK_A}';`,
  );
  const itself = await probe(
    db,
    'tasks: a question that asks about itself',
    'rejected',
    `UPDATE tasks SET subject_task_id = id WHERE id = '${questionTask}';`,
  );

  const silentCancel = await probe(
    db,
    'set_task_status: a cancellation with no reason in words',
    'rejected',
    `SELECT set_task_status('${declined}', 'cancelled', 'engine', 'precondition_false', NULL, now());`,
  );

  await signIn(db, PROFILE_A);
  const ownWords = await probe(
    db,
    'set_task_status: the gardener supplies the diary lines',
    'rejected',
    `SELECT set_task_status('${declined}', 'completed', 'user', 'user_completed', NULL, now(), 'Mine', 'My own note.');`,
  );
  const declines = await probe(
    db,
    'set_task_status: the gardener says the job was not done',
    'allowed',
    `SELECT set_task_status('${declined}', 'expired', 'user', 'user_declined', NULL, now());`,
  );
  const ownWordsOnACancel = await probe(
    db,
    'set_task_status: the gardener cancels with lines of their own',
    'rejected',
    `SELECT set_task_status('${givenUp}', 'cancelled', 'user', 'user_declined', NULL, now(), 'Mine', 'My own note.');`,
  );
  const givesUp = await probe(
    db,
    'set_task_status: the gardener cancels their own released task',
    'allowed',
    `SELECT set_task_status('${givenUp}', 'cancelled', 'user', 'user_declined', NULL, now());`,
  );
  const nothingFiledOnACancel = await countRows(
    db,
    `SELECT count(*)::text AS count FROM diary_entries WHERE task_id = '${givenUp}';`,
  );
  const nothingFiled = await countRows(
    db,
    `SELECT count(*)::text AS count FROM diary_entries WHERE task_id = '${declined}';`,
  );
  const fromTheTask = await countRows(
    db,
    `SELECT count(*)::text AS count FROM diary_entries d JOIN tasks t ON t.id = d.task_id
      WHERE d.task_id = '${promoted}' AND d.kind = 'task_completed' AND d.actor = 'user'
        AND d.headline = t.diary_headline AND d.body = t.diary_note;`,
  );
  const inTheEngineVoice = await countRows(
    db,
    `SELECT count(*)::text AS count FROM diary_entries
      WHERE task_id = '${cancelled}' AND kind = 'task_cancelled' AND actor = 'engine'
        AND headline = 'Watering called off';`,
  );

  const answered = await probe(
    db,
    'set_task_status: the gardener answers a confirmation',
    'allowed',
    `SELECT set_task_status('${questionTask}', 'completed', 'user', 'user_completed', NULL, now());`,
  );
  const questionFiled = await countRows(
    db,
    `SELECT count(*)::text AS count FROM diary_entries WHERE task_id = '${questionTask}';`,
  );

  await signIn(db, PROFILE_B);
  const strangerSaw = await countRows(
    db,
    `SELECT count(*)::text AS count FROM diary_entries WHERE task_id = '${promoted}';`,
  );

  await asOwner(db);
  return [
    halfAPair,
    question,
    counted(
      'promote_candidate: the question names the job it asks about',
      'allowed',
      namesItsSubject,
    ),
    itself,
    silentCancel,
    ownWords,
    declines,
    counted('diary_entries: a declined job writes nothing', 'rejected', nothingFiled),
    ownWordsOnACancel,
    givesUp,
    counted(
      'diary_entries: a gardener cancellation writes nothing',
      'rejected',
      nothingFiledOnACancel,
    ),
    answered,
    counted('diary_entries: an answered question writes nothing', 'rejected', questionFiled),
    counted('diary_entries: the completion carries the task own two lines', 'allowed', fromTheTask),
    counted(
      'diary_entries: the cancellation carries the engine own words',
      'allowed',
      inTheEngineVoice,
    ),
    counted('diary_entries: a stranger reads that entry', 'rejected', strangerSaw),
  ];
}

/**
 * The two ways a profile row can go wrong before `ensure_profile` is reached.
 *
 * The first is the trap the schema used to carry: `profiles.id` defaulted to a
 * fresh uuid while every policy compares it against `auth.uid()`, so a row
 * inserted without an explicit id was accepted and then invisible to its own
 * owner. The second is the standing rule that the signed-in role writes nothing
 * directly, anywhere.
 */
async function probeProfileWritePaths(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const asDatabaseOwner = [
    await probe(
      db,
      'profiles: a row with no id, which the dropped default invented',
      'rejected',
      `INSERT INTO profiles (auth_user_id, timezone, first_auth_provider)
         VALUES ('${PROFILE_C}', 'America/Chicago', 'google');`,
    ),
    await probe(
      db,
      'profiles: a row whose id is not its auth user (the trap)',
      'rejected',
      `INSERT INTO profiles (id, auth_user_id, timezone, first_auth_provider)
         VALUES (gen_random_uuid(), '${PROFILE_C}', 'America/Chicago', 'google');`,
    ),
  ];

  await signIn(db, PROFILE_C);
  const asClient = await probe(
    db,
    'profiles: the signed-in role inserts its own row directly',
    'rejected',
    `INSERT INTO profiles (id, auth_user_id, timezone, first_auth_provider)
       VALUES ('${PROFILE_C}', '${PROFILE_C}', 'America/Chicago', 'google');`,
  );

  await signedOut(db);
  const anonymous = await probe(
    db,
    'ensure_profile: a caller with no session',
    'rejected',
    `SELECT ensure_profile('America/Chicago', 'en-US', 'google');`,
  );

  return [...asDatabaseOwner, asClient, anonymous];
}

/**
 * Signing in, and then signing in again.
 *
 * Three claims, in the order the product makes them: a first sign-in leaves
 * exactly one row, that row is keyed so its owner can actually see it, and a
 * second sign-in changes nothing at all. The second call passes a different
 * time zone on purpose, because "ensure" has to mean left alone rather than
 * written again.
 */
async function probeProfileCreation(db: PGlite): Promise<ProbeResult[]> {
  await signIn(db, PROFILE_C);
  const first = await probe(
    db,
    'ensure_profile: first sign-in',
    'allowed',
    `SELECT ensure_profile('America/Chicago', 'en-US', 'google');`,
  );
  const visibleToItsOwner = await countRows(
    db,
    `SELECT count(*)::text AS count FROM profiles WHERE id = '${PROFILE_C}';`,
  );

  const second = await probe(
    db,
    'ensure_profile: signing in again',
    'allowed',
    `SELECT ensure_profile('Europe/Berlin', 'de-DE', 'google');`,
  );

  await asOwner(db);
  const rowsForTheAuthUser = await countRows(
    db,
    `SELECT count(*)::text AS count FROM profiles WHERE auth_user_id = '${PROFILE_C}';`,
  );
  const unchanged = await countRows(
    db,
    `SELECT count(*)::text AS count FROM profiles
       WHERE id = '${PROFILE_C}' AND timezone = 'America/Chicago' AND locale = 'en-US';`,
  );

  return [
    first,
    counted(
      'ensure_profile: the new row is visible to its own owner',
      'allowed',
      visibleToItsOwner,
    ),
    second,
    counted(
      'ensure_profile: still exactly one row for the auth user',
      'allowed',
      rowsForTheAuthUser,
    ),
    counted('ensure_profile: the second sign-in rewrote nothing', 'allowed', unchanged),
  ];
}

/**
 * The five answers onboarding and the You screen collect, read back by the
 * gardener who gave them.
 *
 * One of the five is no longer collected anywhere: `daily_digest_enabled` is
 * superseded by `notification_preferences` as of 0051 and read by nothing. It
 * stays in this read because the question here is whether a column is reachable
 * at all, which is as true of a column nothing asks for as of one that ships.
 *
 * A column nobody can read is a silent failure, so this is the check that the
 * table-level GRANT SELECT in 0006 really does cover a column added later and
 * that the read policies scope the new ones exactly as they scope the rest of
 * the row. The delivery hour is bounded here too, because it is the only one of
 * the five whose vocabulary is a range rather than a Postgres type.
 */
async function probeOnboardingAnswers(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET purpose = 'food' WHERE id = '${SPACE_A}';`);

  const hourOutOfRange = await probe(
    db,
    'profiles: a delivery hour of 24',
    'rejected',
    `UPDATE profiles SET digest_hour_local = 24 WHERE id = '${PROFILE_A}';`,
  );

  await signIn(db, PROFILE_A);
  const ownSettings = await countRows(
    db,
    `SELECT count(*)::text AS count FROM profiles
       WHERE id = '${PROFILE_A}'
         AND weekly_time_budget = 'ten_minutes'
         AND daily_digest_enabled
         AND digest_hour_local = 7;`,
  );
  const ownPurpose = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces WHERE id = '${SPACE_A}' AND purpose = 'food';`,
  );

  await signIn(db, PROFILE_B);
  const strangerPurpose = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces WHERE id = '${SPACE_A}' AND purpose = 'food';`,
  );

  await asOwner(db);
  return [
    hourOutOfRange,
    counted(
      'profiles: the gardener reads their own budget, digest and hour',
      'allowed',
      ownSettings,
    ),
    counted('garden_spaces: the gardener reads what their own bed is for', 'allowed', ownPurpose),
    counted('garden_spaces: a stranger reads what that bed is for', 'rejected', strangerPurpose),
  ];
}

/**
 * Where the probe garden is, which is how its rows are found again without the
 * identity Postgres minted for them.
 */
const PROBE_PLACE = 'Probe garden';

/** The cell that place rounds onto, at a tenth of a degree. */
const PROBE_CELL = '45.0_-93.3';

/**
 * Two median last frosts for one cell, ten days apart.
 *
 * The second gardener writes the moved one. Ten days is far enough that a
 * rewrite could not be mistaken for the same measurement arriving twice.
 */
const MEASURED_FROST_DOY = 115;
const MOVED_FROST_DOY = 125;

/**
 * How the probe garden's raised bed was answered, which is three bands.
 *
 * The band is what the gardener pressed and the centimetres beside it are
 * derived from it, which is the whole of what
 * `0056_what_the_gardener_said_about_a_container.sql` stores. Three different
 * bands, so a read-back can say which column it found rather than matching one
 * figure in three places.
 */
const PROBE_BED_DEPTH_BAND: ContainerDepthBand = '20cm-30cm';
const PROBE_BED_LENGTH_BAND: ContainerLengthBand = '1m-2m';
const PROBE_BED_WIDTH_BAND: ContainerLengthBand = 'under-1m';

/**
 * The centimetres each of those bands means.
 *
 * Read through `figureOf` rather than written down beside the band, because a
 * figure typed out by hand is a figure that can disagree with the answer above
 * it, and a container whose band and figure disagree is the one state this
 * whole migration says cannot exist. It is also the same derivation the phone
 * makes, so the probes send the document the product would send.
 */
const PROBE_BED_DEPTH_CM = figureOf(bandNamed('depth', PROBE_BED_DEPTH_BAND));
const PROBE_BED_LENGTH_CM = figureOf(bandNamed('length', PROBE_BED_LENGTH_BAND));
const PROBE_BED_WIDTH_CM = figureOf(bandNamed('width', PROBE_BED_WIDTH_BAND));

/** What those three sides multiply out to, which is what a bed states as its volume. */
const PROBE_BED_VOLUME_L = bedVolumeLitres(
  PROBE_BED_LENGTH_CM,
  PROBE_BED_WIDTH_CM,
  PROBE_BED_DEPTH_CM,
);

/**
 * A whole garden, in the document `create_garden` takes.
 *
 * Typed as `NewGarden` rather than written out as JSON, so the document the
 * probes send is the document `@trellis/db/garden` builds for the phone. A
 * field renamed on one side fails to compile here rather than passing a probe
 * against a shape nothing produces.
 *
 * @param lastFrostDoy - The median last spring frost this caller measured.
 * @returns The garden.
 */
function probeGarden(lastFrostDoy: number): NewGarden {
  return {
    // What the gardener said they would give, which the function writes onto
    // the caller's own profile. It is not the columns' default, so a probe can
    // tell an answer that travelled from one that never did.
    time_investment: { amount: 30, unit: 'minute', period: 'week' },
    climate_cell: {
      cell_key: PROBE_CELL,
      latitude: 45,
      longitude: -93.3,
      hardiness_zone: '5a',
      zone_source: 'derived',
      derived_hardiness_zone: '5a',
      mean_annual_extreme_min_c: -29.2,
      last_frost_doy_p10: 105,
      last_frost_doy_p50: lastFrostDoy,
      last_frost_doy_p90: 135,
      first_frost_doy_p10: 275,
      first_frost_doy_p50: 285,
      first_frost_doy_p90: 295,
      growing_season_days: 167,
      soil_temp_10c_doy: 120,
      source_note: 'a probe',
      computed_at: '2026-08-14T00:00:00Z',
    },
    location: {
      label: PROBE_PLACE,
      latitude: 44.98,
      longitude: -93.26,
      timezone: 'America/Chicago',
      country: 'US',
      admin1: 'Minnesota',
      source: 'gps',
    },
    space: {
      name: 'One raised bed',
      exposure: 'outdoor',
      placement: 'backyard',
      purpose: 'food',
      aspect_degrees: 180,
      sun_hours_estimate: 6,
      shade_level: 'none',
      grow_light: 'none',
    },
    greenhouse: null,
    containers: [
      {
        key: 'bed',
        kind: 'raised_bed',
        label: 'one raised bed',
        // Answered as a band and derived into a figure, which is what the app
        // writes and what `0056_what_the_gardener_said_about_a_container.sql`
        // keeps: every one of them is read back below, because a garden that
        // came back without its bands would come back claiming the gardener had
        // measured the bed, and one that came back without its sides is the
        // defect 0056 fixed in `add_space`.
        depth_cm: PROBE_BED_DEPTH_CM,
        depth_band: PROBE_BED_DEPTH_BAND,
        length_cm: PROBE_BED_LENGTH_CM,
        length_band: PROBE_BED_LENGTH_BAND,
        width_cm: PROBE_BED_WIDTH_CM,
        width_band: PROBE_BED_WIDTH_BAND,
        volume_l: PROBE_BED_VOLUME_L,
        growing_medium: 'raised_bed_mix',
        // The gardener said the bed was already full when they described it,
        // which is what stops the acquisition rule sending them for compost.
        // Read back below, beside the fill it holds, because the two answer
        // different questions and 0036 gives each its own column.
        already_filled: true,
        quantity: 1,
      },
    ],
    plantings: [
      {
        key: 'the radish',
        container_key: 'bed',
        crop_slug: 'radish',
        cultivar: null,
        quantity: 1,
        propagation_method: 'direct_sow',
        source: 'seed',
        // A radish is only ever sown where it grows, so the flow that built this
        // garden knew the answer and wrote it. A crop that can be started either
        // way arrives here as null and is answered afterwards; see the probes
        // for `set_planting_raised_under_cover`.
        raised_under_cover: false,
        started_at: null,
        current_stage_key: 'sown',
        stage_entered_at: '2026-08-14T12:00:00Z',
        planting_year_index: 1,
        status: 'planned',
        // The same as the plant added afterwards below: a garden the phone has
        // only just described has watered nothing and begun no run.
        last_watered_on: null,
        hardening_off_days_done: 0,
        last_hardened_off_on: null,
      },
    ],
  };
}

/** The ordinary garden, which every refusal below is one change away from. */
const PROBE_GARDEN: NewGarden = probeGarden(MEASURED_FROST_DOY);

/** The same garden with its planting changed, which is what each refusal is. */
function plantedWith(patch: Partial<NewPlanting>): NewGarden {
  return {
    ...PROBE_GARDEN,
    plantings: PROBE_GARDEN.plantings.map((planting) => ({ ...planting, ...patch })),
  };
}

/**
 * An outdoor space carrying a greenhouse profile, which the domain forbids.
 *
 * A greenhouse profile on a space that is not one would make the engine refuse
 * to assemble the garden at all, and it would do so long after the gardener had
 * finished onboarding.
 */
const GLASS_OUTDOORS: NewGarden = {
  ...PROBE_GARDEN,
  greenhouse: {
    structure: 'freestanding_glass',
    heating: 'none',
    heater_set_point_c: null,
    ventilation: 'manual_vents_only',
    shading: 'none',
    thermometer: 'none',
    glazing_layers: null,
    floor_area_m2: null,
  },
};

/**
 * The same garden as a build already in a gardener's hand sends it.
 *
 * A band and no investment at all. `create_garden` goes on reading
 * `time_budget` for exactly this caller and fills the three parts in from the
 * band it was sent, so that gardener records the week they answered rather than
 * landing on the columns' default.
 *
 * The band is an extra key rather than a field, in the shape `probeBed` already
 * uses, because `NewGarden` does not carry one: what this repository builds is
 * the free figure the gardener really gave, and a band is a shape only a build
 * that has not been replaced yet produces.
 *
 * @param lastFrostDoy - The median last spring frost this caller measured.
 * @returns The document.
 */
function gardenFromAnOlderBuild(
  lastFrostDoy: number,
): NewGarden & { readonly time_budget: string } {
  return { ...probeGarden(lastFrostDoy), time_investment: null, time_budget: 'thirty_minutes' };
}

/** One garden, as the argument of a `create_garden` call. */
function asArgument(garden: NewGarden): string {
  return `$garden$${JSON.stringify(garden)}$garden$::jsonb`;
}

/**
 * The garden onboarding writes, and the four things that make it safe to let a
 * phone write one.
 *
 * That the profile comes from the session, so a caller cannot build a garden
 * under somebody else's account. That the signed-in role still holds no INSERT
 * privilege on any of the five tables this touches, so the function is the only
 * door. That the shared climate cell is written once and never rewritten, so
 * the second gardener in a town cannot move the first one's frost dates. And
 * that a planting can only name a crop this project has published and a
 * container the same document declares, because a garden that half resolves is
 * a garden the engine cannot plan for.
 */
async function probeGardenCreation(db: PGlite): Promise<ProbeResult[]> {
  await signedOut(db);
  const anonymous = await probe(
    db,
    'create_garden: no session at all',
    'rejected',
    `SELECT create_garden(${asArgument(PROBE_GARDEN)});`,
  );

  await signIn(db, PROFILE_A);
  const direct = await probe(
    db,
    'garden_spaces: the phone inserts a space itself',
    'rejected',
    `INSERT INTO garden_spaces (profile_id, name, exposure, placement, location_id, sun_hours_estimate, shade_level)
       VALUES ('${PROFILE_A}', 'Sneaked in', 'outdoor', 'backyard', '55555555-5555-5555-5555-555555555555', 6, 'none');`,
  );
  const written = await probe(
    db,
    'create_garden: the gardener writes their own garden',
    'allowed',
    `SELECT create_garden(${asArgument(PROBE_GARDEN)});`,
  );
  const unpublished = await probe(
    db,
    'create_garden: a crop this project has not published',
    'rejected',
    `SELECT create_garden(${asArgument(plantedWith({ crop_slug: 'sea-kale' }))});`,
  );
  const strayContainer = await probe(
    db,
    'create_garden: a container the document does not declare',
    'rejected',
    `SELECT create_garden(${asArgument(plantedWith({ container_key: 'elsewhere' }))});`,
  );
  const glassOutdoors = await probe(
    db,
    'create_garden: an outdoor space carrying a greenhouse profile',
    'rejected',
    `SELECT create_garden(${asArgument(GLASS_OUTDOORS)});`,
  );

  // Exactly one, joined the whole way down. It is the written garden read back
  // in one query, and it is also the proof that the three refusals above left
  // nothing behind: a function that raises rolls its whole statement back, so a
  // second space here would mean a garden had been written in half.
  const ownGarden = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count
       FROM garden_spaces s
       JOIN locations   l ON l.id = s.location_id
       JOIN containers  c ON c.garden_space_id = s.id
       JOIN plantings   p ON p.container_id = c.id
      WHERE s.profile_id = '${PROFILE_A}'
        AND l.label = '${PROBE_PLACE}'
        AND l.climate_cell_key = '${PROBE_CELL}'
        AND s.purpose = 'food'
        AND c.growing_medium = 'raised_bed_mix'
        AND c.already_filled
        AND p.crop_id = '${CROP_RADISH}'
        AND p.crop_version = ${String(PUBLISHED_VERSION)}
        AND p.propagation_method = 'direct_sow';`,
  );
  // How big the bed is, in all seven columns, because two separate faults land
  // in exactly this row and neither shows anywhere else. `add_space` is what
  // `create_garden` writes a container through, and until
  // `0056_what_the_gardener_said_about_a_container.sql` it named neither
  // `length_cm` nor `width_cm` at all, so a bed described at setting up reached
  // the account as a volume with no sides. The three bands go the same way: drop
  // one from that INSERT and the row comes back saying the gardener measured a
  // side they pressed a band for, which every reader would then believe.
  const bedSize = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count
       FROM containers c
       JOIN garden_spaces s ON s.id = c.garden_space_id
       JOIN locations     l ON l.id = s.location_id
      WHERE s.profile_id = '${PROFILE_A}'
        AND l.label = '${PROBE_PLACE}'
        AND c.depth_cm  = ${String(PROBE_BED_DEPTH_CM)}
        AND c.depth_band  = '${PROBE_BED_DEPTH_BAND}'
        AND c.length_cm = ${String(PROBE_BED_LENGTH_CM)}
        AND c.length_band = '${PROBE_BED_LENGTH_BAND}'
        AND c.width_cm  = ${String(PROBE_BED_WIDTH_CM)}
        AND c.width_band  = '${PROBE_BED_WIDTH_BAND}'
        AND c.volume_l  = ${String(PROBE_BED_VOLUME_L)};`,
  );

  await signIn(db, PROFILE_B);
  const strangerGarden = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces s
       JOIN locations l ON l.id = s.location_id
      WHERE l.label = '${PROBE_PLACE}';`,
  );
  // The same coordinate, measured differently, and sent by a build that still
  // answers the weekly question as a band. The write succeeds, which is the
  // point: the second gardener gets their garden and the first one keeps the
  // frost dates their season was planned against.
  const second = await probe(
    db,
    'create_garden: a second gardener in the same cell',
    'allowed',
    `SELECT create_garden(${asArgument(gardenFromAnOlderBuild(MOVED_FROST_DOY))});`,
  );

  await asOwner(db);
  const cellHeld = await countRows(
    db,
    `SELECT count(*)::text AS count FROM climate_cells
      WHERE cell_key = '${PROBE_CELL}' AND last_frost_doy_p50 = ${String(MEASURED_FROST_DOY)};`,
  );
  // That band, read back as the figure everything downstream reads. Nothing
  // about the word `thirty_minutes` says thirty minutes a week except the table
  // the function looks it up in, so this is that lookup measured rather than
  // assumed: without it a gardener whose build still sends a band would be
  // planned for on the lowest answer there is.
  const olderBuildsWeek = await countRows(
    db,
    `SELECT count(*)::text AS count FROM profiles
      WHERE id = '${PROFILE_B}' AND time_investment_amount = 30
        AND time_investment_unit = 'minute' AND time_investment_period = 'week';`,
  );

  return [
    anonymous,
    direct,
    written,
    unpublished,
    strayContainer,
    glassOutdoors,
    counted('create_garden: the garden it wrote, whole and joined up', 'allowed', ownGarden),
    counted(
      'containers: the bed comes back with every side and every band it was given',
      'allowed',
      bedSize,
    ),
    counted('garden_spaces: a stranger reads that garden', 'rejected', strangerGarden),
    second,
    counted('climate_cells: the first measurement of a cell stands', 'allowed', cellHeld),
    counted(
      'create_garden: a band and no figure still wrote the figure',
      'allowed',
      olderBuildsWeek,
    ),
  ];
}

/**
 * One planting for a space that already exists, in the document the function
 * takes.
 *
 * A bought plant rather than a seed, deliberately. The bed the stage above
 * wrote already holds a sown radish, so this row differs from that one in every
 * column the flow decides, and a read-back can say which of the two it found
 * rather than counting rows and hoping.
 *
 * @param space - The space it goes into.
 * @param container - The container in that space it stands in.
 * @returns The document.
 */
function probePlanting(space: string, container: string): NewPlantingInSpace {
  return {
    garden_space_id: space,
    container_id: container,
    crop_slug: 'radish',
    cultivar: null,
    quantity: 1,
    propagation_method: 'seedling_purchase',
    source: 'seedling',
    // Somebody else raised it, which is under cover by definition.
    raised_under_cover: true,
    started_at: null,
    current_stage_key: 'seedling',
    stage_entered_at: '2026-08-17T12:00:00Z',
    planting_year_index: 1,
    status: 'planned',
    // Nothing has been done to it on any day yet, which is what a plant the
    // gardener has only just chosen says about both answers.
    last_watered_on: null,
    hardening_off_days_done: 0,
    last_hardened_off_on: null,
  };
}

/** One planting, as the argument of an `add_planting` call. */
function asPlantingArgument(planting: NewPlantingInSpace): string {
  return `$planting$${JSON.stringify(planting)}$planting$::jsonb`;
}

/**
 * Reads one identifier back, which is how a probe names a row whose identity
 * Postgres minted.
 *
 * @param db - The probe database.
 * @param sql - A query whose first column is called `id`.
 * @returns The identifier, or the empty string when the query found nothing.
 */
async function idOf(db: PGlite, sql: string): Promise<string> {
  const rows = await db.query<{ id: string }>(sql);
  return rows.rows[0]?.id ?? '';
}

/**
 * The plant a gardener adds to a space they already have, and the five things
 * that make it safe to let a phone write one.
 *
 * That the space is found by its identifier and the caller's own profile in one
 * predicate, so a hand-made request naming somebody else's bed is refused. That
 * the container has to be in that space, because a planting carries both
 * columns and nothing else makes them agree. That the crop has to be one this
 * project has published, for the reason a garden's plantings do. That the
 * signed-in role still holds no INSERT privilege on `plantings`, so the
 * function is the only door. And that a space the gardener has put behind them
 * is not a place a plant can go into.
 */
async function probeAddPlanting(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const space = await idOf(
    db,
    `SELECT s.id::text AS id FROM garden_spaces s
       JOIN locations l ON l.id = s.location_id
      WHERE s.profile_id = '${PROFILE_A}' AND l.label = '${PROBE_PLACE}';`,
  );
  const container = await idOf(
    db,
    `SELECT id::text AS id FROM containers WHERE garden_space_id = '${space}';`,
  );
  const planting = probePlanting(space, container);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'add_planting: no session at all',
    'rejected',
    `SELECT add_planting(${asPlantingArgument(planting)});`,
  );

  // The same document, sent by the gardener next door. It names a real space
  // and a real container in it, so the only thing refusing it is ownership.
  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'add_planting: a space belonging to somebody else',
    'rejected',
    `SELECT add_planting(${asPlantingArgument(planting)});`,
  );

  await signIn(db, PROFILE_A);
  const direct = await probe(
    db,
    'plantings: the phone inserts a planting itself',
    'rejected',
    `INSERT INTO plantings (garden_space_id, container_id, crop_id, crop_version, quantity,
                            propagation_method, source, current_stage_key, stage_entered_at,
                            planting_year_index, status)
       VALUES ('${space}', '${container}', '${CROP_RADISH}', ${String(PUBLISHED_VERSION)}, 1,
               'seedling_purchase', 'seedling', 'seedling', now(), 1, 'planned');`,
  );
  const unpublished = await probe(
    db,
    'add_planting: a crop this project has not published',
    'rejected',
    `SELECT add_planting(${asPlantingArgument({ ...planting, crop_slug: 'sea-kale' })});`,
  );
  // A space of the caller's own, and a container that is not in it. Ownership
  // passes and the second check is the one that refuses.
  const strayContainer = await probe(
    db,
    'add_planting: a container that is not in that space',
    'rejected',
    `SELECT add_planting(${asPlantingArgument({ ...planting, garden_space_id: SPACE_A })});`,
  );
  const written = await probe(
    db,
    'add_planting: the gardener adds a plant to a space they have',
    'allowed',
    `SELECT add_planting(${asPlantingArgument(planting)});`,
  );

  // The row it wrote, named by the columns the flow decided rather than by an
  // identifier. Exactly one, because the sown radish already in that bed shares
  // its crop and its container and differs in both of these.
  const boughtPlant = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings
      WHERE garden_space_id = '${space}'
        AND container_id = '${container}'
        AND crop_id = '${CROP_RADISH}'
        AND crop_version = ${String(PUBLISHED_VERSION)}
        AND source = 'seedling'
        AND propagation_method = 'seedling_purchase';`,
  );
  // And two in the bed altogether, which is the proof the three refusals above
  // left nothing behind: a function that raises rolls its whole statement back.
  const bedHoldsBoth = await countRows(
    db,
    `SELECT (count(*) = 2)::int::text AS count FROM plantings
      WHERE garden_space_id = '${space}';`,
  );

  await signIn(db, PROFILE_B);
  const strangerReads = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings WHERE garden_space_id = '${space}';`,
  );

  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'add_planting: a space the gardener has put behind them',
    'rejected',
    `SELECT add_planting(${asPlantingArgument(planting)});`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);

  return [
    anonymous,
    stranger,
    direct,
    unpublished,
    strayContainer,
    written,
    counted('add_planting: the plant it wrote, as the flow decided it', 'allowed', boughtPlant),
    counted('add_planting: the bed now holds both plantings', 'allowed', bedHoldsBoth),
    counted('plantings: a stranger reads that plant', 'rejected', strangerReads),
    archived,
  ];
}
/**
 * Where the identity garden is written.
 *
 * A place of its own so that nothing here disturbs the counts the two stages
 * above make about the garden at `PROBE_PLACE`, and so that a row found by an
 * identity can be shown to be the row that identity was minted for.
 */
const IDENTITY_PLACE = 'Identity garden';

/** The same garden the phone writes, at that place. */
const IDENTITY_GARDEN: NewGarden = {
  ...PROBE_GARDEN,
  location: { ...PROBE_GARDEN.location, label: IDENTITY_PLACE },
};

/** The name the identity garden's own document gives its container. */
const IDENTITY_CONTAINER_KEY = 'bed';

/** The name it gives the radish standing in that container. */
const IDENTITY_PLANTING_KEY = 'the radish';

/**
 * The identities `create_garden` answered with.
 *
 * Read as the typed document `@trellis/db/garden` declares rather than as a
 * bare identifier, so a function that answered with a different shape fails
 * here rather than passing a probe against something nothing produces.
 *
 * @param db - The probe database.
 * @param garden - The garden to write.
 * @returns What the function said it had minted.
 * @throws {Error} When the call answered with nothing at all.
 */
async function mintedBy(db: PGlite, garden: NewGarden): Promise<MintedGarden> {
  const rows = await db.query<{ minted: MintedGarden }>(
    `SELECT create_garden(${asArgument(garden)}) AS minted;`,
  );
  const minted = rows.rows[0]?.minted;
  if (minted === undefined) throw new Error('create_garden answered with nothing.');
  return minted;
}

/**
 * The whole of the path a phone takes to add a plant, and the four things that
 * make it a path at all.
 *
 * That `create_garden` hands back the identity of the space it wrote, so the
 * caller holds the first of the two columns a planting carries. That it hands
 * back each container's under the name the caller's own document gave it, so
 * the caller holds the second without ever having to guess or read one back.
 * That it hands back the place it minted, which is the identity `add_space`
 * takes and the one a bed described afterwards would otherwise mint a second
 * copy of. That it hands back each planting's too, which is the identity a count
 * changed on that group is written by. That `add_planting` takes a plant
 * addressed by nothing but the first two, which is what the app can actually
 * supply. And that the plant is then in the database, which is the whole point:
 * it is no longer only on the handset, so losing the handset no longer loses
 * it.
 *
 * Every identifier here is one Postgres minted and the probe read; not one of
 * them is written down in this file.
 */
async function probeGardenIdentities(db: PGlite): Promise<ProbeResult[]> {
  await signIn(db, PROFILE_B);
  const minted = await mintedBy(db, IDENTITY_GARDEN);
  const container = minted.containers[IDENTITY_CONTAINER_KEY] ?? '';

  await asOwner(db);
  const namesSpace = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count
       FROM garden_spaces s
       JOIN locations l ON l.id = s.location_id
      WHERE s.id = '${minted.space}'
        AND s.profile_id = '${PROFILE_B}'
        AND l.label = '${IDENTITY_PLACE}';`,
  );
  const namesContainer = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM containers
      WHERE id = '${container}' AND garden_space_id = '${minted.space}';`,
  );
  const namesPlanting = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM plantings
      WHERE id = '${minted.plantings?.[IDENTITY_PLANTING_KEY] ?? ''}'
        AND garden_space_id = '${minted.space}'
        AND container_id = '${container}'
        AND crop_id = '${CROP_RADISH}';`,
  );
  const namesPlace = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count
       FROM locations l JOIN garden_spaces s ON s.location_id = l.id
      WHERE l.id = '${minted.location ?? ''}'
        AND s.id = '${minted.space}'
        AND l.profile_id = '${PROFILE_B}'
        AND l.label = '${IDENTITY_PLACE}';`,
  );

  await signIn(db, PROFILE_B);
  const added = await probe(
    db,
    'add_planting: a plant addressed by nothing but the identities it was given',
    'allowed',
    `SELECT add_planting(${asPlantingArgument(probePlanting(minted.space, container))});`,
  );

  await asOwner(db);
  // The bought plant, told apart from the sown radish the garden arrived with by
  // every column the flow decides. Read back by the same two identities it was
  // sent to, which is what proves they name the bed the gardener was looking at.
  const readBack = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM plantings
      WHERE garden_space_id = '${minted.space}'
        AND container_id = '${container}'
        AND crop_id = '${CROP_RADISH}'
        AND source = 'seedling'
        AND propagation_method = 'seedling_purchase';`,
  );

  return [
    counted(
      'create_garden: the space its identities name is the space it wrote',
      'allowed',
      namesSpace,
    ),
    counted(
      'create_garden: the container its identities name is the container it wrote',
      'allowed',
      namesContainer,
    ),
    counted(
      'create_garden: the plant its identities name is the plant it wrote',
      'allowed',
      namesPlanting,
    ),
    counted(
      'create_garden: the place its identities name is the place it minted',
      'allowed',
      namesPlace,
    ),
    added,
    counted(
      'plantings: the plant a phone added, read back by those identities',
      'allowed',
      readBack,
    ),
  ];
}

/**
 * The read that gives a gardener their garden back, and the six things it rests
 * on.
 *
 * A garden that is written and never read is a garden the gardener cannot see.
 * Until this read existed a replaced handset put its owner back through setting
 * up as though they had nothing, with every row of their garden still sitting
 * here. The read itself needs no function: `authenticated` already holds SELECT
 * on all of it and the read policies scope every table to the caller, so what
 * these probes state is that the scoping really does hold across a join five
 * tables deep.
 *
 * That the whole garden comes back joined up, from the space down to the slug a
 * curated record is keyed on, because a garden that half resolves is a garden
 * the app cannot draw. That a stranger reads none of it, which is the same
 * guarantee the write side has and is worth restating over the join. That the
 * cell the garden's place sits in is readable, because a plan cannot be built
 * without it and the cell reaches the gardener through
 * `climate_cells_reference_read` rather than through a policy that scopes it to
 * them, which is
 * `0047_a_reference_table_every_signed_in_gardener_can_read.sql`. That the week
 * the gardener answered comes back as the week they
 * answered rather than as the column's default, which is what `0020` is for.
 * That a space the gardener has put behind them is not read back, so a bed they
 * have finished with does not return to their garden. And that no session at all
 * reads nothing.
 */
async function probeGardenReadBack(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const space = await idOf(
    db,
    `SELECT s.id::text AS id FROM garden_spaces s
       JOIN locations l ON l.id = s.location_id
      WHERE s.profile_id = '${PROFILE_A}' AND l.label = '${PROBE_PLACE}';`,
  );

  await signIn(db, PROFILE_A);
  // The whole garden in one join, ending on the slug rather than on the crop
  // identity: a planting names a crop by identity here and by slug everywhere
  // above, and that join is the one the app cannot do without.
  const wholeGarden = await countRows(
    db,
    `SELECT (count(*) = 2)::int::text AS count
       FROM garden_spaces s
       JOIN locations   l ON l.id = s.location_id
       JOIN containers  c ON c.garden_space_id = s.id
       JOIN plantings   p ON p.container_id = c.id
       JOIN crops       k ON k.id = p.crop_id
      WHERE s.id = '${space}'
        AND s.archived_at IS NULL
        AND l.climate_cell_key = '${PROBE_CELL}'
        AND k.slug = 'radish';`,
  );
  const ownCell = await countRows(
    db,
    `SELECT count(*)::text AS count FROM climate_cells cc
       JOIN locations l ON l.climate_cell_key = cc.cell_key
       JOIN garden_spaces s ON s.location_id = l.id
      WHERE s.id = '${space}';`,
  );
  // The week the garden was written with, in the three parts the gardener gave
  // it in and which the planner crosses to one figure. It is not the columns'
  // default, because a default coming back would be a plan rebuilt smaller than
  // the gardener asked for, with nothing on any screen to say why.
  const ownWeek = await countRows(
    db,
    `SELECT count(*)::text AS count FROM profiles
      WHERE id = '${PROFILE_A}' AND time_investment_amount = 30
        AND time_investment_unit = 'minute' AND time_investment_period = 'week';`,
  );
  // The band, standing exactly where 0012's own default left it. This document
  // states a figure, so there is no band to write, and writing one anyway would
  // record a coarser answer than the one the gardener gave.
  const bandUnmoved = await countRows(
    db,
    `SELECT count(*)::text AS count FROM profiles
      WHERE id = '${PROFILE_A}' AND weekly_time_budget = 'ten_minutes';`,
  );

  await signIn(db, PROFILE_B);
  const strangerGarden = await countRows(
    db,
    `SELECT count(*)::text AS count
       FROM garden_spaces s
       JOIN containers c ON c.garden_space_id = s.id
       JOIN plantings  p ON p.container_id = c.id
      WHERE s.id = '${space}';`,
  );

  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces
      WHERE id = '${space}' AND archived_at IS NULL;`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);

  await signedOut(db);
  const anonymous = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces WHERE id = '${space}';`,
  );

  return [
    counted('garden_spaces: the gardener reads their whole garden back', 'allowed', wholeGarden),
    counted('climate_cells: the gardener reads the cell their garden sits in', 'allowed', ownCell),
    counted('profiles: the week a garden was written with is the week held', 'allowed', ownWeek),
    counted('profiles: a garden that states a figure writes no band', 'allowed', bandUnmoved),
    counted('garden_spaces: a stranger reads none of that garden', 'rejected', strangerGarden),
    counted('garden_spaces: a space put behind them is not read back', 'rejected', archived),
    counted('garden_spaces: no session at all reads no garden', 'rejected', anonymous),
  ];
}

/** What the gardener calls the bed they describe once they already have one. */
const SECOND_BED_NAME = 'A second bed';

/** What they call the one after that, which is described beside a retired bed. */
const LATER_BED_NAME = 'A bed described later still';

/**
 * The bed a gardener describes after setting up, in the document the write
 * takes.
 *
 * At the place they already gave, deliberately: `onboarding/carry-over.ts`
 * carries the place over rather than asking for it a second time, because where
 * a garden is is an account fact and every space of a garden carries the same
 * one. It differs from the first bed in every column the flow decides, so a
 * read-back can say which of the two it found rather than counting rows and
 * hoping.
 */
const SECOND_BED: NewGarden = {
  ...PROBE_GARDEN,
  space: { ...PROBE_GARDEN.space, name: SECOND_BED_NAME, purpose: 'flowers' },
  containers: [
    {
      key: 'pots',
      kind: 'pot',
      label: 'three pots',
      depth_cm: 25,
      depth_band: '20cm-30cm',
      length_cm: null,
      length_band: null,
      width_cm: null,
      width_band: null,
      volume_l: 12,
      growing_medium: 'soilless_potting_mix',
      // Nobody was asked, which is the null every container written before
      // 0036 carries and which the engine reads as "not filled".
      already_filled: null,
      quantity: 3,
    },
  ],
  plantings: PROBE_GARDEN.plantings.map((planting) => ({ ...planting, container_key: 'pots' })),
};

/** The same bed again, under its own name so the counts above stay readable. */
const BED_BESIDE_A_RETIRED_ONE: NewGarden = {
  ...SECOND_BED,
  space: { ...SECOND_BED.space, name: LATER_BED_NAME },
};

/**
 * The bed a gardener describes once they already have a garden, and the five
 * things that make it safe to let a phone write one.
 *
 * `create_garden` is what writes it and there is no second function, because a
 * bed is a place with containers and plants in it and that is exactly what this
 * function already takes: `apps/app/src/onboarding/use-onboarding.ts` sends the
 * flow that adds a bed through the same write as the flow that sets a garden up,
 * and `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where the
 * bed is shown coming back afterwards. What these probes state is that the
 * second call really does add a bed rather than disturb the one already there.
 *
 * That the caller's own profile is where it lands, because that comes from the
 * session and no document can name another gardener's. That the first bed keeps
 * every plant it had, so describing a new one costs the gardener nothing. That
 * the shared climate cell keeps its first measurement, so a second bed does not
 * move the frost dates the first bed's season was planned against. That the
 * signed-in role still holds no INSERT privilege on `locations` or `containers`,
 * which are the two tables a bed brings with it and which no earlier probe
 * covers. And that a bed put behind them neither refuses a new one nor returns
 * with it.
 */
async function probeSecondSpace(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const firstBed = await idOf(
    db,
    `SELECT s.id::text AS id FROM garden_spaces s
       JOIN locations l ON l.id = s.location_id
      WHERE s.profile_id = '${PROFILE_A}' AND l.label = '${PROBE_PLACE}';`,
  );
  const plantsBefore = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings WHERE garden_space_id = '${firstBed}';`,
  );

  await signIn(db, PROFILE_A);
  const directLocation = await probe(
    db,
    'locations: the phone inserts a place itself',
    'rejected',
    `INSERT INTO locations (profile_id, label, latitude, longitude, timezone, country, source, climate_cell_key)
       VALUES ('${PROFILE_A}', 'Sneaked in', 44.98, -93.26, 'America/Chicago', 'US', 'manual', '${PROBE_CELL}');`,
  );
  const directContainer = await probe(
    db,
    'containers: the phone inserts a container itself',
    'rejected',
    `INSERT INTO containers (garden_space_id, kind, label, depth_cm, growing_medium, quantity)
       VALUES ('${firstBed}', 'pot', 'Sneaked in', 25, 'soilless_potting_mix', 1);`,
  );
  const described = await probe(
    db,
    'create_garden: the gardener describes a second bed',
    'allowed',
    `SELECT create_garden(${asArgument(SECOND_BED)});`,
  );

  await asOwner(db);
  // The new bed, joined the whole way down and named by the columns the flow
  // decided rather than by an identifier.
  const secondBed = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count
       FROM garden_spaces s
       JOIN locations   l ON l.id = s.location_id
       JOIN containers  c ON c.garden_space_id = s.id
       JOIN plantings   p ON p.container_id = c.id
      WHERE s.profile_id = '${PROFILE_A}'
        AND s.name = '${SECOND_BED_NAME}'
        AND s.purpose = 'flowers'
        AND l.label = '${PROBE_PLACE}'
        AND l.climate_cell_key = '${PROBE_CELL}'
        AND c.kind = 'pot'
        AND c.growing_medium = 'soilless_potting_mix'
        AND p.crop_id = '${CROP_RADISH}';`,
  );
  const firstBedUntouched = await countRows(
    db,
    `SELECT (count(*) = ${String(plantsBefore)})::int::text AS count
       FROM plantings WHERE garden_space_id = '${firstBed}';`,
  );
  const cellHeld = await countRows(
    db,
    `SELECT count(*)::text AS count FROM climate_cells
      WHERE cell_key = '${PROBE_CELL}' AND last_frost_doy_p50 = ${String(MEASURED_FROST_DOY)};`,
  );

  await signIn(db, PROFILE_B);
  const strangerReads = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces WHERE name = '${SECOND_BED_NAME}';`,
  );

  // The bed the gardener has finished with. Describing another one is still
  // theirs to do, and the one they retired stays retired.
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${firstBed}';`);
  await signIn(db, PROFILE_A);
  const besideARetiredBed = await probe(
    db,
    'create_garden: a bed described beside one put behind them',
    'allowed',
    `SELECT create_garden(${asArgument(BED_BESIDE_A_RETIRED_ONE)});`,
  );
  const retiredStaysRetired = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces
      WHERE id = '${firstBed}' AND archived_at IS NULL;`,
  );

  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${firstBed}';`);

  return [
    directLocation,
    directContainer,
    described,
    counted('create_garden: the second bed it wrote, whole and joined up', 'allowed', secondBed),
    counted('plantings: the first bed keeps every plant it had', 'allowed', firstBedUntouched),
    counted("climate_cells: a second bed leaves the first bed's frost dates", 'allowed', cellHeld),
    counted('garden_spaces: a stranger reads that second bed', 'rejected', strangerReads),
    besideARetiredBed,
    counted(
      'garden_spaces: a bed put behind them stays behind them',
      'rejected',
      retiredStaysRetired,
    ),
  ];
}

/** What the gardener calls the bed they join to the place they already have. */
const JOINED_BED_NAME = 'A bed in the place already given';

/**
 * How deep the grow bag in that bed is, and how much it holds.
 *
 * Written down rather than derived, because this is the other half of what the
 * size columns can say: a figure somebody stated outright, with no band behind
 * it. A grow bag slumps and states no box to multiply out, so its volume is its
 * own figure too.
 */
const PROBE_BAG_DEPTH_CM = 25;
const PROBE_BAG_VOLUME_L = 40;

/**
 * A bed for a place that already exists, in the document `add_space` takes.
 *
 * The place is filled in by the caller below, because it is an identity
 * Postgres minted rather than anything a fixture can state. Everything else
 * differs from the beds above in the columns the flow decides, so a read-back
 * can say which bed it found rather than counting rows and hoping.
 *
 * `time_budget` is not a field of this document and is sent all the same. It is
 * how the probes state that a key the function does not name is ignored rather
 * than written: the week is the gardener's answer to a question a bed never
 * asks, and a bed that could rewrite it would let a stale handset overwrite an
 * answer they have since corrected.
 *
 * @param place - The `locations` row it joins.
 * @returns The document.
 */
function probeBed(place: string): NewSpace & { readonly time_budget: string } {
  return {
    location_id: place,
    time_budget: 'ten_minutes',
    space: { ...PROBE_GARDEN.space, name: JOINED_BED_NAME, purpose: 'trying_it' },
    greenhouse: null,
    containers: [
      {
        key: 'trough',
        kind: 'grow_bag',
        label: 'one grow bag',
        // A depth somebody stated rather than a band anybody pressed, which is
        // how every garden in `data/fixtures` describes one and is read back
        // below: a null band that came back as anything else would report this
        // gardener as having pressed a band they never saw.
        depth_cm: PROBE_BAG_DEPTH_CM,
        depth_band: null,
        length_cm: null,
        length_band: null,
        width_cm: null,
        width_band: null,
        volume_l: PROBE_BAG_VOLUME_L,
        growing_medium: 'soilless_potting_mix',
        already_filled: null,
        quantity: 1,
      },
    ],
    plantings: PROBE_GARDEN.plantings.map((planting) => ({
      ...planting,
      container_key: 'trough',
    })),
  };
}

/** One bed, as the argument of an `add_space` call. */
function asBedArgument(bed: NewSpace): string {
  return `$bed$${JSON.stringify(bed)}$bed$::jsonb`;
}

/** A place nothing at all names, so a caller cannot tell it from one that is not theirs. */
const NO_SUCH_PLACE = '99999999-9999-4999-8999-999999999999';

/**
 * The bed that joins the place a gardener already gave, and the six things that
 * make it safe to let a phone write one.
 *
 * `create_garden` mints a `locations` row on every call, and the flow that adds
 * a bed used to be `create_garden` again, so a gardener with four beds had four
 * rows for the one town they typed once. `placeFor` in
 * `apps/app/src/garden/identities.ts` calls that place an account fact and
 * `onboarding/carry-over.ts` never asks for it twice, so the database was
 * disagreeing with the product about what a garden is.
 * `0021_add_space.sql` is the write that stops it, and
 * `apps/app/src/garden/one-place-for-every-bed.test.ts` is where three beds are
 * shown ending up with one place.
 *
 * That the place is found by its identifier and the caller's own profile in one
 * predicate, so a bed cannot be hung off somebody else's town, and a place that
 * is not theirs is refused in the same words one that does not exist gets. That
 * the bed itself lands whole, joined the whole way down, in that same row. That
 * describing it adds no place at all, which is the count the whole change is
 * about. That the beds already there keep every plant they had. That a key the
 * document does not name is ignored, which is what keeps the gardener's week
 * theirs. And that a stranger reads none of it.
 */
async function probeAddSpace(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const place = await idOf(
    db,
    `SELECT l.id::text AS id FROM locations l
      JOIN garden_spaces s ON s.location_id = l.id
     WHERE s.profile_id = '${PROFILE_A}' AND l.label = '${PROBE_PLACE}'
     ORDER BY s.created_at LIMIT 1;`,
  );
  const placesBefore = await countRows(
    db,
    `SELECT count(*)::text AS count FROM locations WHERE profile_id = '${PROFILE_A}';`,
  );
  const plantsBefore = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings p
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.profile_id = '${PROFILE_A}';`,
  );

  await signedOut(db);
  const anonymous = await probe(
    db,
    'add_space: no session at all',
    'rejected',
    `SELECT add_space(${asBedArgument(probeBed(place))});`,
  );

  // The same document, sent by the gardener next door. It names a real place,
  // so the only thing refusing it is ownership.
  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'add_space: a place belonging to somebody else',
    'rejected',
    `SELECT add_space(${asBedArgument(probeBed(place))});`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'add_space: a place nothing at all names',
    'rejected',
    `SELECT add_space(${asBedArgument(probeBed(NO_SUCH_PLACE))});`,
  );
  const glassOutdoors = await probe(
    db,
    'add_space: an outdoor bed carrying a greenhouse profile',
    'rejected',
    `SELECT add_space(${asBedArgument({ ...probeBed(place), greenhouse: GLASS_OUTDOORS.greenhouse })});`,
  );
  const described = await probe(
    db,
    'add_space: the gardener describes a bed in the place they already gave',
    'allowed',
    `SELECT add_space(${asBedArgument(probeBed(place))});`,
  );

  await asOwner(db);
  // The new bed, joined the whole way down and named by the columns the flow
  // decided rather than by an identifier. It is in the place the first bed sits
  // in, which is the whole of what this write is for.
  const joinedBed = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count
       FROM garden_spaces s
       JOIN containers  c ON c.garden_space_id = s.id
       JOIN plantings   p ON p.container_id = c.id
      WHERE s.profile_id = '${PROFILE_A}'
        AND s.name = '${JOINED_BED_NAME}'
        AND s.purpose = 'trying_it'
        AND s.location_id = '${place}'
        AND c.kind = 'grow_bag'
        AND p.crop_id = '${CROP_RADISH}';`,
  );
  // How big that bag is, which nobody pressed a band for. A null band is a
  // statement rather than a silence: `sizeAnswerFor` in `@trellis/domain` reads
  // it as the figure beside it being what somebody stated, so a write path that
  // dropped a band the caller sent would be putting words in a gardener's mouth
  // and a write path that invented one would be doing the same the other way.
  const bagSize = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count
       FROM containers c
       JOIN garden_spaces s ON s.id = c.garden_space_id
      WHERE s.profile_id = '${PROFILE_A}'
        AND s.name = '${JOINED_BED_NAME}'
        AND c.depth_cm = ${String(PROBE_BAG_DEPTH_CM)}
        AND c.volume_l = ${String(PROBE_BAG_VOLUME_L)}
        AND c.depth_band  IS NULL
        AND c.length_cm   IS NULL AND c.length_band IS NULL
        AND c.width_cm    IS NULL AND c.width_band  IS NULL;`,
  );
  // No place was added, which is the count the change is about. The four
  // refusals above left nothing behind either: a function that raises rolls its
  // whole statement back.
  const placesHeld = await countRows(
    db,
    `SELECT (count(*) = ${String(placesBefore)})::int::text AS count
       FROM locations WHERE profile_id = '${PROFILE_A}';`,
  );
  const bedsUntouched = await countRows(
    db,
    `SELECT (count(*) = ${String(plantsBefore + 1)})::int::text AS count
       FROM plantings p JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.profile_id = '${PROFILE_A}';`,
  );
  // The week the gardener answered at setting up, which the document tried to
  // move and could not. All four columns of it, because a bed may move none of
  // them: the figure is what the garden was written with, and the band is the
  // default nothing on this road has ever written.
  const ownWeek = await countRows(
    db,
    `SELECT count(*)::text AS count FROM profiles
      WHERE id = '${PROFILE_A}' AND weekly_time_budget = 'ten_minutes'
        AND time_investment_amount = 30 AND time_investment_unit = 'minute'
        AND time_investment_period = 'week';`,
  );

  await signIn(db, PROFILE_B);
  const strangerReads = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces WHERE name = '${JOINED_BED_NAME}';`,
  );

  return [
    anonymous,
    stranger,
    nowhere,
    glassOutdoors,
    described,
    counted('add_space: the bed it wrote, in the place already given', 'allowed', joinedBed),
    counted(
      'containers: a size somebody stated comes back stating no band at all',
      'allowed',
      bagSize,
    ),
    counted('locations: describing a bed adds no place', 'allowed', placesHeld),
    counted('plantings: every bed already there keeps its plants', 'allowed', bedsUntouched),
    counted('profiles: a bed cannot rewrite the week the gardener answered', 'allowed', ownWeek),
    counted('garden_spaces: a stranger reads that bed', 'rejected', strangerReads),
  ];
}

/** A row nothing at all names, so a caller cannot tell it from one that is not theirs. */
const NO_SUCH_ROW = '99999999-9999-4999-8999-999999999998';

/**
 * The two answers a gardener changes about a garden they already have, and the
 * six things that make it safe to let a phone change one.
 *
 * Every write above this one adds a row. These two change a row that is already
 * there, which is what a gardener does when they correct what a bed is for or
 * count a group again, and until `0022_changing_a_bed_and_its_plants.sql`
 * neither reached the account at all.
 * `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where both are
 * shown surviving a reinstall.
 *
 * That the row is found by its identifier and the caller's own profile in one
 * predicate, so a hand-made request naming somebody else's garden is refused,
 * and in the same words a row that does not exist gets. That a planting is
 * reached through the space that holds it, because a planting carries no profile
 * of its own. That the signed-in role holds no UPDATE privilege on either table,
 * so the functions are the only door. That the change lands on the one row it
 * named and on nothing else. That a count of nothing is refused by the column
 * the schema already put the floor on. And that a bed the gardener has put
 * behind them takes no change at all, for the reason it takes no plant.
 */
async function probeGardenEdits(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);

  await signedOut(db);
  const anonymousPurpose = await probe(
    db,
    'set_space_purpose: no session at all',
    'rejected',
    `SELECT set_space_purpose('${space}', 'flowers');`,
  );
  const anonymousCount = await probe(
    db,
    'set_planting_quantity: no session at all',
    'rejected',
    `SELECT set_planting_quantity('${planting}', 4::smallint);`,
  );

  // The same two calls, made by the gardener next door. Each names a real row,
  // so the only thing refusing them is ownership.
  await signIn(db, PROFILE_B);
  const strangerPurpose = await probe(
    db,
    'set_space_purpose: a bed belonging to somebody else',
    'rejected',
    `SELECT set_space_purpose('${space}', 'flowers');`,
  );
  const strangerCount = await probe(
    db,
    'set_planting_quantity: a plant belonging to somebody else',
    'rejected',
    `SELECT set_planting_quantity('${planting}', 4::smallint);`,
  );

  await signIn(db, PROFILE_A);
  const nowherePurpose = await probe(
    db,
    'set_space_purpose: a bed nothing at all names',
    'rejected',
    `SELECT set_space_purpose('${NO_SUCH_ROW}', 'flowers');`,
  );
  const nowhereCount = await probe(
    db,
    'set_planting_quantity: a plant nothing at all names',
    'rejected',
    `SELECT set_planting_quantity('${NO_SUCH_ROW}', 4::smallint);`,
  );
  const directPurpose = await probe(
    db,
    'garden_spaces: the phone changes what a bed is for itself',
    'rejected',
    `UPDATE garden_spaces SET purpose = 'flowers' WHERE id = '${space}';`,
  );
  const directCount = await probe(
    db,
    'plantings: the phone changes a count itself',
    'rejected',
    `UPDATE plantings SET quantity = 4 WHERE id = '${planting}';`,
  );
  const noPurpose = await probe(
    db,
    'set_space_purpose: a bed that is for nothing',
    'rejected',
    `SELECT set_space_purpose('${space}', NULL);`,
  );
  const noPlants = await probe(
    db,
    'set_planting_quantity: a group of no plants at all',
    'rejected',
    `SELECT set_planting_quantity('${planting}', 0::smallint);`,
  );
  const purposeChanged = await probe(
    db,
    'set_space_purpose: the gardener says what their own bed is for',
    'allowed',
    `SELECT set_space_purpose('${space}', 'flowers');`,
  );
  const countChanged = await probe(
    db,
    'set_planting_quantity: the gardener counts their own group again',
    'allowed',
    `SELECT set_planting_quantity('${planting}', 4::smallint);`,
  );

  await asOwner(db);
  const bedSaysSo = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM garden_spaces
      WHERE id = '${space}' AND purpose = 'flowers';`,
  );
  const groupSaysSo = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM plantings
      WHERE id = '${planting}' AND quantity = 4;`,
  );
  // The bed described in the same place, which the flow above left saying what
  // it was described as. A change that reached a second row would show here.
  const otherBed = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM garden_spaces
      WHERE profile_id = '${PROFILE_A}' AND name = '${JOINED_BED_NAME}'
        AND purpose = 'trying_it';`,
  );
  const otherGroups = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings p
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.profile_id = '${PROFILE_A}' AND p.id <> '${planting}' AND p.quantity <> 1;`,
  );

  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archivedPurpose = await probe(
    db,
    'set_space_purpose: a bed the gardener has put behind them',
    'rejected',
    `SELECT set_space_purpose('${space}', 'both');`,
  );
  const archivedCount = await probe(
    db,
    'set_planting_quantity: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_planting_quantity('${planting}', 5::smallint);`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);

  return [
    anonymousPurpose,
    anonymousCount,
    strangerPurpose,
    strangerCount,
    nowherePurpose,
    nowhereCount,
    directPurpose,
    directCount,
    noPurpose,
    noPlants,
    purposeChanged,
    countChanged,
    counted('garden_spaces: the bed now says what it is for', 'allowed', bedSaysSo),
    counted('plantings: the group now holds what it was counted as', 'allowed', groupSaysSo),
    counted('garden_spaces: every other bed keeps what it is for', 'allowed', otherBed),
    counted('plantings: every other group keeps what it held', 'rejected', otherGroups),
    archivedPurpose,
    archivedCount,
  ];
}

/**
 * A plant moved from one container to another, which is the one thing a garden
 * could never say about a plant it already held.
 *
 * `0042_a_plant_can_move.sql` is one setter, and what is proved here is the
 * privilege model every other client-writable thing in this schema keeps, plus
 * the two rules the column itself rests on.
 *
 * **Both rows are found in one predicate.** A planting is reached through the
 * bed that holds it and the destination through that same bed, so a container
 * naming another gardener's bed and one naming nothing at all are refused in
 * the same words. That is what stops the two columns on a planting disagreeing
 * about which garden it is in.
 *
 * **A move is not a one-way answer.** Nothing is lost by making one and the
 * plant can be moved straight back, which is why the app asks it on an ordinary
 * choice screen rather than through the destructive confirmation.
 */
async function probeMovingAPlant(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);
  const bed = await idOf(
    db,
    `SELECT container_id::text AS id FROM plantings WHERE id = '${planting}';`,
  );

  await signIn(db, PROFILE_A);
  const added = await probe(
    db,
    'add_container: the gardener describes somewhere else to put a plant',
    'allowed',
    `SELECT add_container('${space}', '{"kind":"pot","label":"the moving pot","quantity":1,"depth_cm":25,"growing_medium":"soilless_potting_mix"}'::jsonb);`,
  );
  await asOwner(db);
  const pot = await idOf(
    db,
    `SELECT id::text AS id FROM containers
      WHERE garden_space_id = '${space}' AND label = 'the moving pot' LIMIT 1;`,
  );

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_planting_container: no session at all',
    'rejected',
    `SELECT set_planting_container('${planting}', '${pot}');`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_planting_container: a plant belonging to somebody else',
    'rejected',
    `SELECT set_planting_container('${planting}', '${pot}');`,
  );

  await signIn(db, PROFILE_A);
  const direct = await probe(
    db,
    'plantings: the phone moves a plant by writing the column',
    'rejected',
    `UPDATE plantings SET container_id = '${pot}' WHERE id = '${planting}';`,
  );
  const nowhere = await probe(
    db,
    'set_planting_container: a plant nothing at all names',
    'rejected',
    `SELECT set_planting_container('${NO_SUCH_ROW}', '${pot}');`,
  );
  const nothingToStandIn = await probe(
    db,
    'set_planting_container: a container nothing at all names',
    'rejected',
    `SELECT set_planting_container('${planting}', '${NO_SUCH_ROW}');`,
  );
  const moved = await probe(
    db,
    'set_planting_container: the gardener moves the plant',
    'allowed',
    `SELECT set_planting_container('${planting}', '${pot}');`,
  );
  const standsInThePot = await countRows(
    db,
    `SELECT (container_id = '${pot}')::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );
  const movedBack = await probe(
    db,
    'set_planting_container: the gardener moves it straight back',
    'allowed',
    `SELECT set_planting_container('${planting}', '${bed}');`,
  );
  const standsInTheBed = await countRows(
    db,
    `SELECT (container_id = '${bed}')::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );
  const putAway = await probe(
    db,
    'archive_container: the gardener takes the pot out again',
    'allowed',
    `SELECT archive_container('${pot}', ${TAKEN_OUT_ON});`,
  );
  const intoAnArchivedOne = await probe(
    db,
    'set_planting_container: a container the gardener has put behind them',
    'rejected',
    `SELECT set_planting_container('${planting}', '${pot}');`,
  );

  // The pot was this probe's own fixture, so the owning role takes the row out
  // rather than leaving it archived in the bed. `probeTakingThingsOut` reaches
  // for the lowest-numbered container of the same space to prove the last live
  // one cannot come out, and `archive_container` returns silently on a
  // container that is already archived, so a row left here decides that probe
  // by the draw of a uuid rather than by the schema.
  await asOwner(db);
  await db.exec(`DELETE FROM containers WHERE id = '${pot}';`);

  return [
    added,
    anonymous,
    stranger,
    direct,
    nowhere,
    nothingToStandIn,
    moved,
    counted(
      'plantings: the plant stands in the container it was moved to',
      'allowed',
      standsInThePot,
    ),
    movedBack,
    counted('plantings: and moving it back really moves it back', 'allowed', standsInTheBed),
    putAway,
    intoAnArchivedOne,
  ];
}

/**
 * A bed at rest, and the two dates that keep the offer from repeating.
 *
 * `0039_a_bed_can_rest.sql` is three columns and three functions, and what is
 * proved here is the privilege model every other client-writable thing in this
 * schema keeps, plus the two rules the columns themselves rest on.
 *
 * **Resting is not forward only and the other two are.** A day rests the bed and
 * null starts it again, so refusing to move that date backwards would refuse the
 * gardener's own answer; the two the offer keeps answer "when did this last
 * happen", so an older day says nothing new and is ignored rather than refused.
 *
 * **A bed cannot have been rested tomorrow.** Resting records something the
 * gardener has just done, which is where it parts from `shade_up_until`.
 */
async function probeResting(db: PGlite): Promise<ProbeResult[]> {
  const { space } = await theBedWithASeedIn(db);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_space_resting: no session at all',
    'rejected',
    `SELECT set_space_resting('${space}', CURRENT_DATE);`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_space_resting: a bed belonging to somebody else',
    'rejected',
    `SELECT set_space_resting('${space}', CURRENT_DATE);`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'set_space_resting: a bed nothing at all names',
    'rejected',
    `SELECT set_space_resting('${NO_SUCH_ROW}', CURRENT_DATE);`,
  );
  const direct = await probe(
    db,
    'garden_spaces: the phone rests a bed by writing the column',
    'rejected',
    `UPDATE garden_spaces SET resting_since = CURRENT_DATE WHERE id = '${space}';`,
  );
  const tomorrow = await probe(
    db,
    'set_space_resting: a day that has not happened yet',
    'rejected',
    `SELECT set_space_resting('${space}', CURRENT_DATE + 1);`,
  );
  const rested = await probe(
    db,
    'set_space_resting: the gardener rests the bed',
    'allowed',
    `SELECT set_space_resting('${space}', CURRENT_DATE);`,
  );
  const restingNow = await countRows(
    db,
    `SELECT (resting_since = CURRENT_DATE)::int::text AS count
       FROM garden_spaces WHERE id = '${space}';`,
  );
  const startedAgain = await probe(
    db,
    'set_space_resting: the gardener starts planning for it again',
    'allowed',
    `SELECT set_space_resting('${space}', NULL);`,
  );
  const tendedNow = await countRows(
    db,
    `SELECT (resting_since IS NULL)::int::text AS count
       FROM garden_spaces WHERE id = '${space}';`,
  );

  const offered = await probe(
    db,
    'record_rest_offer: the product says it asked today',
    'allowed',
    `SELECT record_rest_offer('${space}', CURRENT_DATE);`,
  );
  const older = await probe(
    db,
    'record_rest_offer: an older day arrives afterwards',
    'allowed',
    `SELECT record_rest_offer('${space}', CURRENT_DATE - 30);`,
  );
  const heldTheLaterDay = await countRows(
    db,
    `SELECT (rest_offered_on = CURRENT_DATE)::int::text AS count
       FROM garden_spaces WHERE id = '${space}';`,
  );
  const noDay = await probe(
    db,
    'record_rest_offer: an offer with no day on it',
    'rejected',
    `SELECT record_rest_offer('${space}', NULL);`,
  );
  const tending = await probe(
    db,
    'set_still_tending: the gardener says they are still there',
    'allowed',
    `SELECT set_still_tending('${space}', CURRENT_DATE);`,
  );
  const leftItResting = await countRows(
    db,
    `SELECT (resting_since IS NULL)::int::text AS count
       FROM garden_spaces WHERE id = '${space}';`,
  );

  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'set_space_resting: a bed they have put behind them',
    'rejected',
    `SELECT set_space_resting('${space}', CURRENT_DATE);`,
  );
  await asOwner(db);
  await db.exec(
    `UPDATE garden_spaces
        SET archived_at = NULL, rest_offered_on = NULL, still_tending_said_on = NULL
      WHERE id = '${space}';`,
  );

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    tomorrow,
    rested,
    counted('garden_spaces: the bed is now resting', 'allowed', restingNow),
    startedAgain,
    counted('garden_spaces: the bed is being tended again', 'allowed', tendedNow),
    offered,
    older,
    counted('garden_spaces: the offer keeps the later day', 'allowed', heldTheLaterDay),
    noDay,
    tending,
    counted('garden_spaces: saying so never starts a bed again', 'allowed', leftItResting),
    archived,
  ];
}

/**
 * What a space lets a gardener change afterwards, and what it does not.
 *
 * `0040_what_a_space_lets_you_change.sql` is the six setters behind the settings
 * screen. What is proved here is the same privilege model, and the two rules
 * that are this migration's own: a house is the only thing that can be told what
 * is fitted in it, and a container joins a space the caller owns or joins
 * nothing.
 */
async function probeSpaceSettings(db: PGlite): Promise<ProbeResult[]> {
  const { space } = await theBedWithASeedIn(db);
  await asOwner(db);
  const container = await idOf(
    db,
    `SELECT id::text AS id FROM containers WHERE garden_space_id = '${space}' LIMIT 1;`,
  );

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_space_sun: no session at all',
    'rejected',
    `SELECT set_space_sun('${space}', 4, 'partial');`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_space_sun: a bed belonging to somebody else',
    'rejected',
    `SELECT set_space_sun('${space}', 4, 'partial');`,
  );
  const strangerAdds = await probe(
    db,
    'add_container: a bed belonging to somebody else',
    'rejected',
    `SELECT add_container('${space}', '{"kind":"pot","label":"one pot","quantity":1,"depth_cm":25,"growing_medium":"soilless_potting_mix"}'::jsonb);`,
  );

  await signIn(db, PROFILE_A);
  const direct = await probe(
    db,
    'garden_spaces: the phone writes the sun columns itself',
    'rejected',
    `UPDATE garden_spaces SET sun_hours_estimate = 4 WHERE id = '${space}';`,
  );
  const sun = await probe(
    db,
    'set_space_sun: the gardener corrects the sun',
    'allowed',
    `SELECT set_space_sun('${space}', 4, 'partial');`,
  );
  const bothMoved = await countRows(
    db,
    `SELECT (sun_hours_estimate = 4 AND shade_level = 'partial')::int::text AS count
       FROM garden_spaces WHERE id = '${space}';`,
  );
  const unwatched = await probe(
    db,
    'set_space_sun: the gardener says they have not watched the bed',
    'allowed',
    `SELECT set_space_sun('${space}', NULL, 'none');`,
  );
  const figureCleared = await countRows(
    db,
    `SELECT (sun_hours_estimate IS NULL AND shade_level = 'none')::int::text AS count
       FROM garden_spaces WHERE id = '${space}';`,
  );
  const noWord = await probe(
    db,
    'set_space_sun: a request naming neither half',
    'rejected',
    `SELECT set_space_sun('${space}', NULL, NULL);`,
  );
  const notAHouse = await probe(
    db,
    'set_greenhouse_thermometer: a bed that is not under glass',
    'rejected',
    `SELECT set_greenhouse_thermometer('${space}', 'digital_hygrometer');`,
  );
  const resized = await probe(
    db,
    'set_container_size: the gardener measures the bed again',
    'allowed',
    `SELECT set_container_size('${container}', 45, '30cm-60cm', NULL, NULL, NULL, NULL, 500);`,
  );
  const sizeMoved = await countRows(
    db,
    `SELECT (depth_cm = 45 AND depth_band = '30cm-60cm' AND volume_l = 500)::int::text AS count
       FROM containers WHERE id = '${container}';`,
  );
  const noDepth = await probe(
    db,
    'set_container_size: a container with no depth to root in',
    'rejected',
    `SELECT set_container_size('${container}', NULL, NULL, NULL, NULL, NULL, NULL, 500);`,
  );
  // A band with no figure beside it is half an answer: the figure is what every
  // rule reads and the band is what a correction re-derives it from.
  const bandWithNoFigure = await probe(
    db,
    'set_container_size: a band with no figure behind it',
    'rejected',
    `SELECT set_container_size('${container}', 45, '30cm-60cm', NULL, '1m-2m', NULL, NULL, 500);`,
  );
  const counting = await probe(
    db,
    'set_container_quantity: the gardener counts them again',
    'allowed',
    `SELECT set_container_quantity('${container}', 3::smallint);`,
  );
  const noneOfThem = await probe(
    db,
    'set_container_quantity: a bed holding none of a thing',
    'rejected',
    `SELECT set_container_quantity('${container}', 0::smallint);`,
  );
  const countMoved = await countRows(
    db,
    `SELECT (quantity = 3)::int::text AS count FROM containers WHERE id = '${container}';`,
  );
  const added = await probe(
    db,
    'add_container: the gardener describes one more thing to plant in',
    'allowed',
    `SELECT add_container('${space}', '{"kind":"pot","label":"one pot","quantity":1,"depth_cm":25,"depth_band":"20cm-30cm","growing_medium":"soilless_potting_mix"}'::jsonb);`,
  );
  const nowHoldsTwo = await countRows(
    db,
    `SELECT (count(*) > 1)::int::text AS count FROM containers
      WHERE garden_space_id = '${space}';`,
  );

  await asOwner(db);
  await db.exec(`DELETE FROM containers WHERE garden_space_id = '${space}' AND label = 'one pot';`);
  // Every column `set_container_size` moved, put back to what `create_garden`
  // wrote. All seven, because that call nulls the two sides as well as moving
  // the depth, and a reset that restored only what it noticed would leave the
  // bed standing for the rest of this run with sides no document ever removed.
  await db.exec(
    `UPDATE containers
        SET depth_cm    = ${String(PROBE_BED_DEPTH_CM)},
            depth_band  = '${PROBE_BED_DEPTH_BAND}',
            length_cm   = ${String(PROBE_BED_LENGTH_CM)},
            length_band = '${PROBE_BED_LENGTH_BAND}',
            width_cm    = ${String(PROBE_BED_WIDTH_CM)},
            width_band  = '${PROBE_BED_WIDTH_BAND}',
            volume_l    = ${String(PROBE_BED_VOLUME_L)},
            quantity    = 1
      WHERE id = '${container}';`,
  );
  await db.exec(
    `UPDATE garden_spaces SET sun_hours_estimate = 6, shade_level = 'none' WHERE id = '${space}';`,
  );

  return [
    anonymous,
    stranger,
    strangerAdds,
    direct,
    sun,
    counted('garden_spaces: the hours and the word moved together', 'allowed', bothMoved),
    unwatched,
    counted('garden_spaces: a bed nobody has watched holds no figure', 'allowed', figureCleared),
    noWord,
    notAHouse,
    bandWithNoFigure,
    resized,
    counted('containers: the bed is the size it was measured at', 'allowed', sizeMoved),
    noDepth,
    counting,
    noneOfThem,
    counted('containers: the group holds what it was counted as', 'allowed', countMoved),
    added,
    counted('containers: the space now holds both of them', 'allowed', nowHoldsTwo),
  ];
}

/**
 * A job that only ever happens once, and the record that keeps it done.
 *
 * `ruleSupport` fires on the stage the plant is standing at and reads nothing an
 * answer could write, so a cherry tomato walked alone through one recorded
 * season was handed twenty-six staking cards and answered every one of them
 * Done. `planting_jobs_done` is what the rule reads now.
 *
 * What is proved here is the privilege model, which is the one every other
 * per-person write in this schema keeps, and the one place this table parts from
 * `planting_supply_marks`: an answer that arrives twice keeps the first day.
 * A supply mark is a state the gardener can take back; this is a fact about a
 * day that has already happened.
 */
async function probeJobsDone(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_job_done: no session at all',
    'rejected',
    `SELECT set_job_done('${planting}', 'support.stake', DATE '2027-07-15');`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_job_done: a plant belonging to somebody else',
    'rejected',
    `SELECT set_job_done('${planting}', 'support.stake', DATE '2027-07-15');`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'set_job_done: a plant nothing at all names',
    'rejected',
    `SELECT set_job_done('${NO_SUCH_ROW}', 'support.stake', DATE '2027-07-15');`,
  );
  const direct = await probe(
    db,
    'planting_jobs_done: the phone writes the row itself',
    'rejected',
    `INSERT INTO planting_jobs_done (planting_id, template_id, done_on)
       VALUES ('${planting}', 'support.stake', DATE '2027-07-15');`,
  );
  const said = await probe(
    db,
    'set_job_done: the gardener says the stake went in',
    'allowed',
    `SELECT set_job_done('${planting}', 'support.stake', DATE '2027-07-15');`,
  );
  const again = await probe(
    db,
    'set_job_done: the same answer arrives a second time',
    'allowed',
    `SELECT set_job_done('${planting}', 'support.stake', DATE '2027-08-01');`,
  );
  const readsOwn = await countRows(
    db,
    `SELECT count(*)::text AS count FROM planting_jobs_done
      WHERE planting_id = '${planting}' AND template_id = 'support.stake';`,
  );
  const keptTheFirstDay = await countRows(
    db,
    `SELECT (done_on = DATE '2027-07-15')::int::text AS count FROM planting_jobs_done
      WHERE planting_id = '${planting}' AND template_id = 'support.stake';`,
  );

  await signIn(db, PROFILE_B);
  const strangerReads = await countRows(
    db,
    `SELECT count(*)::text AS count FROM planting_jobs_done
      WHERE planting_id = '${planting}';`,
  );

  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'set_job_done: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_job_done('${planting}', 'thin.seedlings', DATE '2027-05-02');`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);
  await db.exec(`DELETE FROM planting_jobs_done WHERE planting_id = '${planting}';`);

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    said,
    again,
    counted(
      'planting_jobs_done: saying it twice is one row the gardener reads',
      'allowed',
      readsOwn,
    ),
    counted('planting_jobs_done: the first day is the one that stands', 'allowed', keptTheFirstDay),
    counted('planting_jobs_done: a stranger reads it', 'rejected', strangerReads),
    archived,
  ];
}

/**
 * The day a probe says a plant got water.
 *
 * Relative to `now()` rather than a written date, for the reason `SOWN_ON` above
 * is: both writes refuse a day that has not happened, so a fixed calendar date
 * would start failing on the day the clock passed it and would meanwhile hide
 * every refusal these probes are really about behind that one.
 */
const WATERED_ON = "(now() - interval '3 days')::date";

/** An earlier day, for the probe that a record only ever moves forward. */
const WATERED_EARLIER = "(now() - interval '10 days')::date";

/** A later one, for the probe that a second answer does replace the first. */
const WATERED_LATER = "(now() - interval '1 day')::date";

/**
 * What the gardener did on the day, and the two writes that keep it.
 *
 * Both watering rules hold the next card back on `plantings.last_watered_on`,
 * and `hardeningChain` reads the count and the day beside it to decide the next
 * day of a run and the day the plants can go out. All three lived and died on
 * the handset until `0031_what_the_gardener_did_on_the_day.sql`, so a gardener
 * who reinstalled mid-season was asked to water everything on the first morning
 * back and to start a fortnight of hardening off again.
 *
 * What is proved here is the privilege model, which is the one every other
 * per-person write in this schema keeps, and the one rule that is this pair's
 * own: a record moves forward and never back. A day earlier than the one held
 * changes nothing, and a count behind the one held changes nothing, so a second
 * handset that is out of date cannot undo a garden the first one has answered
 * for.
 */
async function probeWhatWasDoneOnTheDay(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_planting_watered: no session at all',
    'rejected',
    `SELECT set_planting_watered('${planting}', ${WATERED_ON});`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_planting_watered: a plant belonging to somebody else',
    'rejected',
    `SELECT set_planting_watered('${planting}', ${WATERED_ON});`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'set_planting_watered: a plant nothing at all names',
    'rejected',
    `SELECT set_planting_watered('${NO_SUCH_ROW}', ${WATERED_ON});`,
  );
  const direct = await probe(
    db,
    'plantings: the phone writes the day itself',
    'rejected',
    `UPDATE plantings SET last_watered_on = ${WATERED_ON} WHERE id = '${planting}';`,
  );
  const tomorrow = await probe(
    db,
    'set_planting_watered: a day that has not happened',
    'rejected',
    `SELECT set_planting_watered('${planting}', (now() + interval '3 days')::date);`,
  );
  const said = await probe(
    db,
    'set_planting_watered: the gardener says they watered',
    'allowed',
    `SELECT set_planting_watered('${planting}', ${WATERED_ON});`,
  );
  const backwards = await probe(
    db,
    'set_planting_watered: an earlier day arrives afterwards',
    'allowed',
    `SELECT set_planting_watered('${planting}', ${WATERED_EARLIER});`,
  );
  const heldTheLaterDay = await countRows(
    db,
    `SELECT (last_watered_on = ${WATERED_ON})::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );
  const again = await probe(
    db,
    'set_planting_watered: the plant is watered again',
    'allowed',
    `SELECT set_planting_watered('${planting}', ${WATERED_LATER});`,
  );
  const movedForward = await countRows(
    db,
    `SELECT (last_watered_on = ${WATERED_LATER})::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );

  const noRun = await probe(
    db,
    'set_hardening_progress: a run that has not begun',
    'rejected',
    `SELECT set_hardening_progress('${planting}', 0::smallint, ${WATERED_ON});`,
  );

  // As the owning role, because the signed-in one holds no UPDATE on `plantings`
  // at all and a refusal from the grant would say nothing about the constraint.
  // The pair is what stops a day being counted twice, so it is worth proving
  // that the table refuses half of it even to a caller that may write the table.
  await asOwner(db);
  const halfARun = await probe(
    db,
    'plantings: a count with no day it was counted on',
    'rejected',
    `UPDATE plantings SET hardening_off_days_done = 4 WHERE id = '${planting}';`,
  );

  await signIn(db, PROFILE_A);
  const counting = await probe(
    db,
    'set_hardening_progress: the gardener is four days in',
    'allowed',
    `SELECT set_hardening_progress('${planting}', 4::smallint, ${WATERED_ON});`,
  );
  const behind = await probe(
    db,
    'set_hardening_progress: a handset that is two days behind',
    'allowed',
    `SELECT set_hardening_progress('${planting}', 2::smallint, ${WATERED_EARLIER});`,
  );
  const keptTheRun = await countRows(
    db,
    `SELECT (hardening_off_days_done = 4 AND last_hardened_off_on = ${WATERED_ON})::int::text
             AS count
       FROM plantings WHERE id = '${planting}';`,
  );

  await signIn(db, PROFILE_B);
  const strangerReads = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings
      WHERE id = '${planting}' AND last_watered_on IS NOT NULL;`,
  );

  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'set_planting_watered: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_planting_watered('${planting}', ${WATERED_LATER});`,
  );
  const archivedRun = await probe(
    db,
    'set_hardening_progress: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_hardening_progress('${planting}', 9::smallint, ${WATERED_LATER});`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);
  await db.exec(
    `UPDATE plantings
        SET last_watered_on = NULL, hardening_off_days_done = 0, last_hardened_off_on = NULL
      WHERE id = '${planting}';`,
  );

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    tomorrow,
    said,
    backwards,
    counted('plantings: the later day is the one that stands', 'allowed', heldTheLaterDay),
    again,
    counted('plantings: a later watering does replace it', 'allowed', movedForward),
    noRun,
    halfARun,
    counting,
    behind,
    counted('plantings: the run stays where the gardener left it', 'allowed', keptTheRun),
    counted('plantings: a stranger reads what was done on the day', 'rejected', strangerReads),
    archived,
    archivedRun,
  ];
}

/**
 * The day a probe says the shade over a bed comes off.
 *
 * Ahead of `now()` rather than behind it, which is what tells this field apart
 * from every other date on a planting: the cloth is standing until then. The
 * write therefore has no "cannot be after today" guard to probe, and these
 * relative days are what say so out loud.
 */
const SHADE_UNTIL = "(now() + interval '4 days')::date";

/** A nearer day, for the probe that the record only ever moves further out. */
const SHADE_NEARER = "(now() + interval '1 day')::date";

/** A further one, for the probe that a longer spell does replace the first. */
const SHADE_FURTHER = "(now() + interval '9 days')::date";

/**
 * What the shade over a bed is standing until, which is the answer that stops a
 * cover card coming back every morning.
 *
 * `ruleHeatProtect` asks a gardener to shade one crop in one container for a run
 * of hot days, and until 21 August 2026 nothing recorded that they had, so a
 * scheduled pass raised the card again the next morning and the morning after
 * for as long as the run stayed in the forecast.
 *
 * What is proved here is the privilege model, which is the one every other
 * per-person write in this schema keeps, and the two rules that are this
 * write's own. That the record moves further out and never nearer, so a second
 * handset holding a shorter spell cannot uncover a bed. And that a day in the
 * future is accepted rather than refused, which is the opposite of every other
 * date a gardener sends: this one says when the cloth comes off.
 */
async function probeShadeStanding(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_planting_shade_up: no session at all',
    'rejected',
    `SELECT set_planting_shade_up('${planting}', ${SHADE_UNTIL});`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_planting_shade_up: a plant belonging to somebody else',
    'rejected',
    `SELECT set_planting_shade_up('${planting}', ${SHADE_UNTIL});`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'set_planting_shade_up: a plant nothing at all names',
    'rejected',
    `SELECT set_planting_shade_up('${NO_SUCH_ROW}', ${SHADE_UNTIL});`,
  );
  const direct = await probe(
    db,
    'plantings: the phone writes the day the shade comes off itself',
    'rejected',
    `UPDATE plantings SET shade_up_until = ${SHADE_UNTIL} WHERE id = '${planting}';`,
  );
  const said = await probe(
    db,
    'set_planting_shade_up: the gardener says the cloth is up until Friday',
    'allowed',
    `SELECT set_planting_shade_up('${planting}', ${SHADE_UNTIL});`,
  );
  const nearer = await probe(
    db,
    'set_planting_shade_up: a shorter spell arrives afterwards',
    'allowed',
    `SELECT set_planting_shade_up('${planting}', ${SHADE_NEARER});`,
  );
  const heldTheFurtherDay = await countRows(
    db,
    `SELECT (shade_up_until = ${SHADE_UNTIL})::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );
  const longer = await probe(
    db,
    'set_planting_shade_up: the heat runs on and the cloth stays up',
    'allowed',
    `SELECT set_planting_shade_up('${planting}', ${SHADE_FURTHER});`,
  );
  const movedOut = await countRows(
    db,
    `SELECT (shade_up_until = ${SHADE_FURTHER})::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );

  await signIn(db, PROFILE_B);
  const strangerReads = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings
      WHERE id = '${planting}' AND shade_up_until IS NOT NULL;`,
  );

  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'set_planting_shade_up: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_planting_shade_up('${planting}', ${SHADE_FURTHER});`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);
  await db.exec(`UPDATE plantings SET shade_up_until = NULL WHERE id = '${planting}';`);

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    said,
    nearer,
    counted('plantings: the further day is the one that stands', 'allowed', heldTheFurtherDay),
    longer,
    counted('plantings: a longer spell does replace it', 'allowed', movedOut),
    counted('plantings: a stranger reads how long the cloth is up', 'rejected', strangerReads),
    archived,
  ];
}

/**
 * A day the gardener said the crop was still going, which is behind `now()` the
 * way every answer about something that has already happened is.
 */
const STILL_PICKING_ON = "(now() - interval '2 days')::date";

/** An earlier one, for the probe that the record only ever moves forward. */
const STILL_PICKING_EARLIER = "(now() - interval '9 days')::date";

/** A later one, for the probe that a fresher answer does replace the first. */
const STILL_PICKING_LATER = "(now() - interval '1 day')::date";

/**
 * What the product saw before it asks whether a crop is finished.
 *
 * Two radish sowings from April 2027 were still `active` in April 2028, still
 * being handed watering, ready-check and heat cards every morning, because a
 * crop picked again and again has no ending the product can work out on its own.
 * `askIfFinished` reads both of these columns to decide whether to ask, and both
 * are on the account rather than on the device because the scheduled pass has no
 * answer log at all and a second handset has none of the first one's.
 *
 * What is proved here is the privilege model, which is the one every other
 * per-person write in this schema keeps, and the one rule each write has of its
 * own. That the run of empty-handed trips out is a settled count and really does
 * come back down, because a crop between flushes has not stopped and a
 * forward-only guard would say it had. And that the day the gardener said there
 * was more to come only ever moves forward, so a phone that was out of signal
 * cannot re-open a question they have already answered, and that it clears the
 * run in the same statement, because those trips out are what the answer was
 * about.
 */
async function probeIsItFinished(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_planting_empty_handed_pickings: no session at all',
    'rejected',
    `SELECT set_planting_empty_handed_pickings('${planting}', 3);`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_planting_still_picking: a plant belonging to somebody else',
    'rejected',
    `SELECT set_planting_still_picking('${planting}', ${STILL_PICKING_ON});`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'set_planting_empty_handed_pickings: a plant nothing at all names',
    'rejected',
    `SELECT set_planting_empty_handed_pickings('${NO_SUCH_ROW}', 3);`,
  );
  const direct = await probe(
    db,
    'plantings: the phone writes the empty-handed run itself',
    'rejected',
    `UPDATE plantings SET empty_handed_pickings = 3 WHERE id = '${planting}';`,
  );
  const negative = await probe(
    db,
    'set_planting_empty_handed_pickings: fewer trips out than none',
    'rejected',
    `SELECT set_planting_empty_handed_pickings('${planting}', -1);`,
  );
  const ahead = await probe(
    db,
    'set_planting_still_picking: a day that has not happened yet',
    'rejected',
    `SELECT set_planting_still_picking('${planting}', (now() + interval '3 days')::date);`,
  );
  const wentOut = await probe(
    db,
    'set_planting_empty_handed_pickings: three trips out with nothing to pick',
    'allowed',
    `SELECT set_planting_empty_handed_pickings('${planting}', 3);`,
  );
  const counted3 = await countRows(
    db,
    `SELECT (empty_handed_pickings = 3)::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );
  const pickedSomething = await probe(
    db,
    'set_planting_empty_handed_pickings: the next picking finds something',
    'allowed',
    `SELECT set_planting_empty_handed_pickings('${planting}', 0);`,
  );
  const backToNought = await countRows(
    db,
    `SELECT (empty_handed_pickings = 0)::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );

  await db.exec(`SELECT set_planting_empty_handed_pickings('${planting}', 2);`);
  const moreToCome = await probe(
    db,
    'set_planting_still_picking: the gardener says the crop is still going',
    'allowed',
    `SELECT set_planting_still_picking('${planting}', ${STILL_PICKING_ON});`,
  );
  const clearedTheRun = await countRows(
    db,
    `SELECT (empty_handed_pickings = 0 AND still_picking_said_on = ${STILL_PICKING_ON})::int::text
       AS count FROM plantings WHERE id = '${planting}';`,
  );
  const older = await probe(
    db,
    'set_planting_still_picking: an older answer arrives afterwards',
    'allowed',
    `SELECT set_planting_still_picking('${planting}', ${STILL_PICKING_EARLIER});`,
  );
  const heldTheLaterDay = await countRows(
    db,
    `SELECT (still_picking_said_on = ${STILL_PICKING_ON})::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );
  const fresher = await probe(
    db,
    'set_planting_still_picking: they say it again a day later',
    'allowed',
    `SELECT set_planting_still_picking('${planting}', ${STILL_PICKING_LATER});`,
  );
  const movedOn = await countRows(
    db,
    `SELECT (still_picking_said_on = ${STILL_PICKING_LATER})::int::text AS count
       FROM plantings WHERE id = '${planting}';`,
  );

  await signIn(db, PROFILE_B);
  const strangerReads = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings
      WHERE id = '${planting}' AND still_picking_said_on IS NOT NULL;`,
  );

  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'set_planting_empty_handed_pickings: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_planting_empty_handed_pickings('${planting}', 3);`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);
  await db.exec(
    `UPDATE plantings SET empty_handed_pickings = 0, still_picking_said_on = NULL
      WHERE id = '${planting}';`,
  );

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    negative,
    ahead,
    wentOut,
    counted('plantings: the run of empty-handed trips out is what was said', 'allowed', counted3),
    pickedSomething,
    counted('plantings: a picking that found something clears the run', 'allowed', backToNought),
    moreToCome,
    counted(
      'plantings: saying there is more to come clears the run with it',
      'allowed',
      clearedTheRun,
    ),
    older,
    counted('plantings: the later day is the one that stands', 'allowed', heldTheLaterDay),
    fresher,
    counted('plantings: a fresher answer does replace it', 'allowed', movedOn),
    counted('plantings: a stranger reads what somebody else is picking', 'rejected', strangerReads),
    archived,
  ];
}

/**
 * What the gardener already has, which is the answer that closes a seed job.
 *
 * The acquisition family refuses to raise a job for a supply marked `have_it`,
 * and until 20 August 2026 nothing anywhere wrote one, so a seed job the
 * gardener had satisfied came back every morning its window covered.
 *
 * What is proved here is the privilege model the answer travels under, which is
 * the one every other per-person write in this schema keeps. That the signed-in
 * role holds no INSERT on the table at all, so the function is the only door.
 * That the row is reached through the space that holds the plant, because a
 * planting carries no profile of its own, and that a hand-made request naming
 * somebody else's plant is refused in the same words one naming nothing gets.
 * That saying it twice is the same row rather than a second one, because this
 * is what the gardener has rather than a history of what they have said. And
 * that a bed they have put behind them takes no answer at all, for the reason it
 * takes no plant.
 */
async function probeSupplyMarks(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_supply_mark: no session at all',
    'rejected',
    `SELECT set_supply_mark('${planting}', 'seed', 'have_it');`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_supply_mark: a plant belonging to somebody else',
    'rejected',
    `SELECT set_supply_mark('${planting}', 'seed', 'have_it');`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'set_supply_mark: a plant nothing at all names',
    'rejected',
    `SELECT set_supply_mark('${NO_SUCH_ROW}', 'seed', 'have_it');`,
  );
  const direct = await probe(
    db,
    'planting_supply_marks: the phone writes what it has itself',
    'rejected',
    `INSERT INTO planting_supply_marks (planting_id, supply, mark)
       VALUES ('${planting}', 'seed', 'have_it');`,
  );
  const said = await probe(
    db,
    'set_supply_mark: the gardener says they have the seed for their own plant',
    'allowed',
    `SELECT set_supply_mark('${planting}', 'seed', 'have_it');`,
  );
  const changedMind = await probe(
    db,
    'set_supply_mark: the gardener finds the packet empty and takes it back',
    'allowed',
    `SELECT set_supply_mark('${planting}', 'seed', 'need_it');`,
  );
  const readsOwn = await countRows(
    db,
    `SELECT count(*)::text AS count FROM planting_supply_marks
      WHERE planting_id = '${planting}' AND supply = 'seed' AND mark = 'need_it';`,
  );

  await signIn(db, PROFILE_B);
  const strangerReads = await countRows(
    db,
    `SELECT count(*)::text AS count FROM planting_supply_marks
      WHERE planting_id = '${planting}';`,
  );

  await asOwner(db);
  const onlyOneRow = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM planting_supply_marks
      WHERE planting_id = '${planting}' AND supply = 'seed';`,
  );
  const otherSupplies = await countRows(
    db,
    `SELECT count(*)::text AS count FROM planting_supply_marks
      WHERE planting_id = '${planting}' AND supply <> 'seed';`,
  );

  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'set_supply_mark: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_supply_mark('${planting}', 'container', 'have_it');`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);
  await db.exec(`DELETE FROM planting_supply_marks WHERE planting_id = '${planting}';`);

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    said,
    changedMind,
    counted('planting_supply_marks: the gardener reads what they said', 'allowed', readsOwn),
    counted('planting_supply_marks: a stranger reads it', 'rejected', strangerReads),
    counted('planting_supply_marks: saying it twice is one row', 'allowed', onlyOneRow),
    counted('planting_supply_marks: no other supply was answered', 'rejected', otherSupplies),
    archived,
  ];
}

/** What the gardener types over the phrase setting up derived for their bed. */
const RENAMED_BED = 'Back beds';

/** The same, for the thing the plants are in, which is the caption the card was written for. */
const RENAMED_CONTAINER = 'Bed one';

/** A name of nothing but spaces, which is a name of nothing. */
const BLANK_NAME = '   ';

/**
 * The gardener's own word for a bed and for what the plants are in, and the
 * seven things that make it safe to let a phone change one.
 *
 * Setting up writes both names and until `0025_what_a_gardener_calls_a_bed.sql`
 * nothing could change either, so a gardener who mistyped a bed's name lived
 * with it and a container kept the phrase the flow derived for it.
 * `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where both are
 * shown surviving a reinstall.
 *
 * That the row is found by its identifier and the caller's own profile in one
 * predicate, so a request naming somebody else's garden is refused in the words
 * a row that does not exist gets. That a container is reached through the space
 * that holds it, because a container carries no profile of its own. That the
 * signed-in role holds no UPDATE privilege on either table, so the functions are
 * the only door. That a name of nothing but spaces is refused rather than
 * written, and that a name is trimmed on the way in. That the change lands on
 * the one row it named and on nothing else. And that a bed the gardener has put
 * behind them takes no change at all, for the reason it takes no plant.
 */
async function probeGardenNaming(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const space = await idOf(
    db,
    `SELECT s.id::text AS id FROM garden_spaces s
       JOIN locations l ON l.id = s.location_id
      WHERE s.profile_id = '${PROFILE_A}' AND l.label = '${PROBE_PLACE}'
        AND s.name = '${PROBE_GARDEN.space.name}'
      ORDER BY s.created_at LIMIT 1;`,
  );
  const container = await idOf(
    db,
    `SELECT id::text AS id FROM containers WHERE garden_space_id = '${space}' LIMIT 1;`,
  );

  await signedOut(db);
  const anonymousName = await probe(
    db,
    'set_space_name: no session at all',
    'rejected',
    `SELECT set_space_name('${space}', '${RENAMED_BED}');`,
  );
  const anonymousLabel = await probe(
    db,
    'set_container_label: no session at all',
    'rejected',
    `SELECT set_container_label('${container}', '${RENAMED_CONTAINER}');`,
  );

  // The same two calls, made by the gardener next door. Each names a real row,
  // so the only thing refusing them is ownership.
  await signIn(db, PROFILE_B);
  const strangerName = await probe(
    db,
    'set_space_name: a bed belonging to somebody else',
    'rejected',
    `SELECT set_space_name('${space}', '${RENAMED_BED}');`,
  );
  const strangerLabel = await probe(
    db,
    'set_container_label: a container belonging to somebody else',
    'rejected',
    `SELECT set_container_label('${container}', '${RENAMED_CONTAINER}');`,
  );

  await signIn(db, PROFILE_A);
  const nowhereName = await probe(
    db,
    'set_space_name: a bed nothing at all names',
    'rejected',
    `SELECT set_space_name('${NO_SUCH_ROW}', '${RENAMED_BED}');`,
  );
  const nowhereLabel = await probe(
    db,
    'set_container_label: a container nothing at all names',
    'rejected',
    `SELECT set_container_label('${NO_SUCH_ROW}', '${RENAMED_CONTAINER}');`,
  );
  const directName = await probe(
    db,
    'garden_spaces: the phone renames a bed itself',
    'rejected',
    `UPDATE garden_spaces SET name = '${RENAMED_BED}' WHERE id = '${space}';`,
  );
  const directLabel = await probe(
    db,
    'containers: the phone renames a container itself',
    'rejected',
    `UPDATE containers SET label = '${RENAMED_CONTAINER}' WHERE id = '${container}';`,
  );
  const blankName = await probe(
    db,
    'set_space_name: a bed called nothing at all',
    'rejected',
    `SELECT set_space_name('${space}', '${BLANK_NAME}');`,
  );
  const blankLabel = await probe(
    db,
    'set_container_label: a container called nothing at all',
    'rejected',
    `SELECT set_container_label('${container}', '${BLANK_NAME}');`,
  );
  const named = await probe(
    db,
    'set_space_name: the gardener calls their own bed what they call it',
    'allowed',
    `SELECT set_space_name('${space}', '  ${RENAMED_BED}  ');`,
  );
  const labelled = await probe(
    db,
    'set_container_label: the gardener names the thing the plants are in',
    'allowed',
    `SELECT set_container_label('${container}', '${RENAMED_CONTAINER}');`,
  );

  await asOwner(db);
  // The name as the gardener typed it, with what they did not type taken off:
  // a name padded with spaces would pass every length check and read as blank
  // wherever it is drawn.
  const bedSaysSo = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM garden_spaces
      WHERE id = '${space}' AND name = '${RENAMED_BED}';`,
  );
  const containerSaysSo = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM containers
      WHERE id = '${container}' AND label = '${RENAMED_CONTAINER}';`,
  );
  // The bed described in the same place, which nothing here named. A rename that
  // reached a second row would show here.
  const otherBed = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM garden_spaces
      WHERE profile_id = '${PROFILE_A}' AND name = '${JOINED_BED_NAME}';`,
  );

  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archivedName = await probe(
    db,
    'set_space_name: a bed the gardener has put behind them',
    'rejected',
    `SELECT set_space_name('${space}', 'Anything else');`,
  );
  const archivedLabel = await probe(
    db,
    'set_container_label: a container in a bed they have put behind them',
    'rejected',
    `SELECT set_container_label('${container}', 'Anything else');`,
  );

  // Both names put back, because every probe after this one finds the garden by
  // the name setting up gave it.
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);
  await db.exec(
    `UPDATE garden_spaces SET name = '${PROBE_GARDEN.space.name}' WHERE id = '${space}';`,
  );
  await db.exec(
    `UPDATE containers SET label = '${PROBE_GARDEN.containers[0]?.label ?? ''}' WHERE id = '${container}';`,
  );

  return [
    anonymousName,
    anonymousLabel,
    strangerName,
    strangerLabel,
    nowhereName,
    nowhereLabel,
    directName,
    directLabel,
    blankName,
    blankLabel,
    named,
    labelled,
    counted('garden_spaces: the bed is called what the gardener typed', 'allowed', bedSaysSo),
    counted(
      "containers: the container carries the gardener's own word",
      'allowed',
      containerSaysSo,
    ),
    counted('garden_spaces: every other bed keeps its name', 'allowed', otherBed),
    archivedName,
    archivedLabel,
  ];
}

/**
 * The bed the plant probes work on, and the seed standing in it.
 *
 * One reading rather than one per probe. `probePlantingSown` puts the seed in
 * the ground, `probePlantingCover` says where it was raised, `probePlantingStage`
 * moves it along its spine, `probeGardenEdits` changes what the gardener said
 * about it and `probeSupplyMarks` says whether they have what it needs, so all
 * five are about the same plant in the same bed and each one used to find it
 * again for itself.
 *
 * Read as the owning role, because the point is to name the row rather than to
 * prove anything about who may see it. Each probe signs in for itself
 * afterwards.
 *
 * @param db - The probe database.
 * @returns The bed and the plant, by identifier.
 */
async function theBedWithASeedIn(
  db: PGlite,
): Promise<{ readonly space: string; readonly planting: string }> {
  await asOwner(db);
  const space = await idOf(
    db,
    `SELECT s.id::text AS id FROM garden_spaces s
       JOIN locations l ON l.id = s.location_id
      WHERE s.profile_id = '${PROFILE_A}' AND l.label = '${PROBE_PLACE}'
        AND s.name = '${PROBE_GARDEN.space.name}'
      ORDER BY s.created_at LIMIT 1;`,
  );
  const planting = await idOf(
    db,
    `SELECT id::text AS id FROM plantings
      WHERE garden_space_id = '${space}' AND source = 'seed' LIMIT 1;`,
  );
  return { space, planting };
}

/** The day a probe says a seed went into the ground, which has to be in the past. */
const SOWN_ON = "(now() - interval '1 day')";

/** A second, different day, for the probe that a repeat never rewrites the first. */
const SOWN_LATER = "(now() - interval '2 days')";

/**
 * A seed going into the ground, and the six things that make it safe to let a
 * phone say so.
 *
 * `planting_status` has two halves and until `0023_a_seed_in_the_ground.sql`
 * nothing joined them in the account. A planting is written `planned` by every
 * flow the product has, the gardener answering its sowing job Done is the only
 * event that can honestly move it, and that answer lived and died on the
 * handset. `apps/app/src/garden/comes-back-after-a-reinstall.test.ts` is where
 * the seed is shown staying in the ground across a reinstall.
 *
 * That the row is found by its identifier and the caller's own profile in one
 * predicate, so a request naming somebody else's plant is refused in the same
 * words one naming nothing gets. That the signed-in role holds no UPDATE
 * privilege on `plantings`, so the function is the only door. That a day after
 * today is refused, because a seed cannot have gone in tomorrow. That a plant
 * already standing in the ground is answered rather than refused, which is what
 * makes a phone that was out of signal safe to retry. That the retry writes
 * nothing, so the day the gardener gave the first time is the day that stands.
 * And that a bed the gardener has put behind them takes no change at all, for
 * the reason it takes no plant.
 */
async function probePlantingSown(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);
  // The stage the plant is parked on, read rather than named. This function
  // does not move it and the probe below says so, so what it is matters less
  // than that it is the same afterwards.
  const stage = await idOf(
    db,
    `SELECT current_stage_key::text AS id FROM plantings WHERE id = '${planting}';`,
  );

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_planting_sown: no session at all',
    'rejected',
    `SELECT set_planting_sown('${planting}', ${SOWN_ON});`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_planting_sown: a plant belonging to somebody else',
    'rejected',
    `SELECT set_planting_sown('${planting}', ${SOWN_ON});`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'set_planting_sown: a plant nothing at all names',
    'rejected',
    `SELECT set_planting_sown('${NO_SUCH_ROW}', ${SOWN_ON});`,
  );
  const direct = await probe(
    db,
    'plantings: the phone puts a seed in the ground itself',
    'rejected',
    `UPDATE plantings SET status = 'active' WHERE id = '${planting}';`,
  );
  const tomorrow = await probe(
    db,
    'set_planting_sown: a day that has not happened yet',
    'rejected',
    `SELECT set_planting_sown('${planting}', now() + interval '3 days');`,
  );
  const sown = await probe(
    db,
    'set_planting_sown: the gardener says their own seed went in',
    'allowed',
    `SELECT set_planting_sown('${planting}', ${SOWN_ON});`,
  );
  const again = await probe(
    db,
    'set_planting_sown: the same seed, sent again after no signal',
    'allowed',
    `SELECT set_planting_sown('${planting}', ${SOWN_LATER});`,
  );

  await asOwner(db);
  const growing = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM plantings
      WHERE id = '${planting}' AND status = 'active'
        AND started_at::date = ${SOWN_ON}::date
        AND stage_entered_at::date = ${SOWN_ON}::date;`,
  );
  const stageHeld = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM plantings
      WHERE id = '${planting}' AND current_stage_key = '${stage}';`,
  );
  // Every other plant this gardener has, which a change reaching a second row
  // would show as growing.
  const otherPlants = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings p
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.profile_id = '${PROFILE_A}' AND p.id <> '${planting}'
        AND p.status <> 'planned';`,
  );

  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  const behindThem = await idOf(
    db,
    `SELECT id::text AS id FROM plantings
      WHERE garden_space_id = '${space}' AND status = 'planned' LIMIT 1;`,
  );
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'set_planting_sown: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_planting_sown('${behindThem}', ${SOWN_ON});`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    tomorrow,
    sown,
    again,
    counted('plantings: the plant is now growing, from the day it went in', 'allowed', growing),
    counted('plantings: the stage it stands on did not move', 'allowed', stageHeld),
    counted('plantings: every other plant is still only chosen', 'rejected', otherPlants),
    archived,
  ];
}

/**
 * Where a plant was started, which is the third answer a gardener changes.
 *
 * Its own probe rather than more of the two above, because it is the only answer
 * of the three that appears on a row rather than moving on one. A plant of a
 * crop the record settles is written with it; a plant of a crop that can be sown
 * either way is written with nothing and gains the answer when the gardener
 * presses Done on one of the two sowing jobs, which is the only moment anything
 * honestly knows. So the probe empties the column first, which is exactly the
 * state every row written before `0024_how_a_planting_was_started.sql` is in,
 * and then answers it.
 *
 * Null is refused for the reason `set_space_purpose` refuses it: null is what
 * the column already holds for a plant nobody has told, so a request carrying
 * one would be the app un-answering a question on the gardener's behalf.
 *
 * @param db - The probe database.
 * @returns The results.
 */
async function probePlantingCover(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);
  // The state every row written before the column existed is in, and the state a
  // crop that can be sown either way is created in.
  await db.exec(`UPDATE plantings SET raised_under_cover = NULL WHERE id = '${planting}';`);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_planting_raised_under_cover: no session at all',
    'rejected',
    `SELECT set_planting_raised_under_cover('${planting}', true);`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'set_planting_raised_under_cover: a plant belonging to somebody else',
    'rejected',
    `SELECT set_planting_raised_under_cover('${planting}', true);`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'set_planting_raised_under_cover: a plant nothing at all names',
    'rejected',
    `SELECT set_planting_raised_under_cover('${NO_SUCH_ROW}', true);`,
  );
  const direct = await probe(
    db,
    'plantings: the phone says where a plant was started itself',
    'rejected',
    `UPDATE plantings SET raised_under_cover = true WHERE id = '${planting}';`,
  );
  const unsaid = await probe(
    db,
    'set_planting_raised_under_cover: un-saying an answer',
    'rejected',
    `SELECT set_planting_raised_under_cover('${planting}', NULL);`,
  );
  const answered = await probe(
    db,
    'set_planting_raised_under_cover: the gardener says they sowed it in a tray',
    'allowed',
    `SELECT set_planting_raised_under_cover('${planting}', true);`,
  );

  await asOwner(db);
  const plantSaysSo = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM plantings
      WHERE id = '${planting}' AND raised_under_cover;`,
  );
  // The bought plant added to the same bed, written with its own answer and
  // never touched. A change that reached a second row would show here.
  const otherPlants = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings p
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.profile_id = '${PROFILE_A}' AND p.id <> '${planting}'
        AND p.source = 'seedling' AND p.raised_under_cover IS DISTINCT FROM true;`,
  );

  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'set_planting_raised_under_cover: a plant in a bed they have put behind them',
    'rejected',
    `SELECT set_planting_raised_under_cover('${planting}', false);`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    unsaid,
    answered,
    counted('plantings: the plant now says where it was started', 'allowed', plantSaysSo),
    counted('plantings: every other plant keeps its own answer', 'rejected', otherPlants),
    archived,
  ];
}

/** The day a probe says the gardener looked at their plant, which is in the past. */
const LOOKED_ON = "(now() - interval '1 day')";

/**
 * A plant the gardener has looked at, and the seven things that make it safe to
 * let a phone move a stage.
 *
 * Every curated crop record gates its second stage on something only a person
 * standing in the garden can know, so a stage is the one thing about a plant
 * that no amount of arithmetic reaches and a phone is the only thing that can
 * report it. `0026_what_a_plant_looks_like.sql` is the write path and it is
 * also where this table's first row is decided.
 *
 * That the row is found by its identifier and the caller's own profile in one
 * predicate. That the signed-in role holds no UPDATE on `plantings` and no
 * privilege at all on `planting_stage_events`, so the function is the only door
 * to either. That a day after today is refused. That a plant still standing
 * `planned` is refused rather than answered, so an advance that arrives before
 * its sowing stays owed instead of being dropped. That a claim at or behind
 * where the plant already stands writes nothing and is answered, which is what
 * makes a phone that was out of signal safe to retry. That the log gains exactly
 * one row for one arrival, carrying the stage it came from. And that the log is
 * append-only, like the status events beside it.
 *
 * @param db - The probe database.
 * @returns The results.
 */
async function probePlantingStage(db: PGlite): Promise<ProbeResult[]> {
  // The plant `probePlantingSown` put in the ground, which is the only one in
  // this garden that could have reached anything.
  const { space, planting } = await theBedWithASeedIn(db);
  // Where it stands, read rather than named, because what the probe is about is
  // that it moves one step forward from wherever that is.
  const stage = await idOf(
    db,
    `SELECT current_stage_key::text AS id FROM plantings WHERE id = '${planting}';`,
  );
  const chosen = await idOf(
    db,
    `SELECT id::text AS id FROM plantings
      WHERE garden_space_id = '${space}' AND status = 'planned' LIMIT 1;`,
  );

  await signedOut(db);
  const anonymous = await probe(
    db,
    'advance_planting_stage: no session at all',
    'rejected',
    `SELECT advance_planting_stage('${planting}', 'germinated', ${LOOKED_ON});`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'advance_planting_stage: a plant belonging to somebody else',
    'rejected',
    `SELECT advance_planting_stage('${planting}', 'germinated', ${LOOKED_ON});`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'advance_planting_stage: a plant nothing at all names',
    'rejected',
    `SELECT advance_planting_stage('${NO_SUCH_ROW}', 'germinated', ${LOOKED_ON});`,
  );
  const directStage = await probe(
    db,
    'plantings: the phone moves a stage itself',
    'rejected',
    `UPDATE plantings SET current_stage_key = 'harvest' WHERE id = '${planting}';`,
  );
  const directLog = await probe(
    db,
    'planting_stage_events: the phone writes the log itself',
    'rejected',
    `INSERT INTO planting_stage_events (planting_id, to_stage, actor, effective_at)
          VALUES ('${planting}', 'harvest', 'user', now());`,
  );
  const tomorrow = await probe(
    db,
    'advance_planting_stage: a day nobody has lived through yet',
    'rejected',
    `SELECT advance_planting_stage('${planting}', 'germinated', now() + interval '3 days');`,
  );
  const notInTheGround = await probe(
    db,
    'advance_planting_stage: a plant that is still only chosen',
    'rejected',
    `SELECT advance_planting_stage('${chosen}', 'germinated', ${LOOKED_ON});`,
  );
  const backwards = await probe(
    db,
    'advance_planting_stage: a stage it has already passed',
    'allowed',
    `SELECT advance_planting_stage('${planting}', '${stage}', ${LOOKED_ON});`,
  );
  const looked = await probe(
    db,
    'advance_planting_stage: the gardener says they can see shoots',
    'allowed',
    `SELECT advance_planting_stage('${planting}', 'germinated', ${LOOKED_ON});`,
  );
  const again = await probe(
    db,
    'advance_planting_stage: the same answer, sent again after no signal',
    'allowed',
    `SELECT advance_planting_stage('${planting}', 'germinated', ${LOOKED_ON});`,
  );

  await asOwner(db);
  const standing = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM plantings
      WHERE id = '${planting}' AND current_stage_key = 'germinated'
        AND stage_entered_at::date = ${LOOKED_ON}::date
        AND status = 'active'
        AND started_at::date = ${SOWN_ON}::date;`,
  );
  const logged = await countRows(
    db,
    `SELECT (count(*) = 1)::int::text AS count FROM planting_stage_events
      WHERE planting_id = '${planting}' AND from_stage = '${stage}'
        AND to_stage = 'germinated' AND actor = 'user'
        AND effective_at::date = ${LOOKED_ON}::date
        AND evidence IS NULL;`,
  );
  // Every other plant this gardener has. A change reaching a second row would
  // show as one standing somewhere its own spine never took it.
  const otherPlants = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings p
       JOIN garden_spaces s ON s.id = p.garden_space_id
      WHERE s.profile_id = '${PROFILE_A}' AND p.id <> '${planting}'
        AND p.current_stage_key = 'germinated';`,
  );

  // The owning role rather than the gardener, because the gardener is refused a
  // row above by having no privilege at all and that proves nothing about the
  // trigger. This is the same reading `agent_runs` takes of its own log.
  const amended = await probe(
    db,
    'planting_stage_events: the owning role amends an arrival (append-only)',
    'rejected',
    `UPDATE planting_stage_events SET to_stage = 'harvest' WHERE planting_id = '${planting}';`,
  );
  const removed = await probe(
    db,
    'planting_stage_events: the owning role takes an arrival back (append-only)',
    'rejected',
    `DELETE FROM planting_stage_events WHERE planting_id = '${planting}';`,
  );
  const cascaded = await probe(
    db,
    'plantings: deleting a plant, cascading into the append-only log',
    'rejected',
    `DELETE FROM plantings WHERE id = '${planting}';`,
  );
  // The one hatch account deletion needs, rolled back so the garden the probes
  // after this one read is the garden they were left.
  const purgeable = await probe(
    db,
    'plantings: the same delete with trellis.allow_purge set (deletion path)',
    'allowed',
    `BEGIN;
       SELECT set_config('trellis.allow_purge', 'on', true);
       DELETE FROM plantings WHERE id = '${planting}';
     ROLLBACK;`,
  );

  await db.exec(`UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`);
  await signIn(db, PROFILE_A);
  const archived = await probe(
    db,
    'advance_planting_stage: a plant in a bed they have put behind them',
    'rejected',
    `SELECT advance_planting_stage('${planting}', 'seedling', ${LOOKED_ON});`,
  );
  await asOwner(db);
  await db.exec(`UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';`);

  return [
    anonymous,
    stranger,
    nowhere,
    directStage,
    directLog,
    tomorrow,
    notInTheGround,
    backwards,
    looked,
    again,
    counted('plantings: the plant now stands where the gardener says', 'allowed', standing),
    counted('planting_stage_events: one arrival, from where it stood', 'allowed', logged),
    counted('plantings: no other plant moved', 'rejected', otherPlants),
    amended,
    removed,
    cascaded,
    purgeable,
    archived,
  ];
}

/**
 * The way the product reaches a phone, and the three things about a token that
 * decided the shape.
 *
 * That it belongs to an installation rather than to a person, so one gardener
 * registers two and keeps both. That it rotates, and moves with a handset, so
 * the newest claim on one wins in a single statement rather than leaving two
 * rows disagreeing about who a phone belongs to. And that it is a credential,
 * so the signed-in role can write one through the function and can neither
 * insert one directly nor read the table back.
 */
async function probePushDevices(db: PGlite): Promise<ProbeResult[]> {
  await signedOut(db);
  const anonymous = await probe(
    db,
    'register_push_device: a caller with no session',
    'rejected',
    `SELECT register_push_device('${PUSH_TOKEN_PHONE}');`,
  );

  await signIn(db, PROFILE_A);
  const registered = await probe(
    db,
    'register_push_device: the gardener registers their phone',
    'allowed',
    `SELECT register_push_device('${PUSH_TOKEN_PHONE}');`,
  );
  const secondDevice = await probe(
    db,
    'register_push_device: the same gardener registers a tablet too',
    'allowed',
    `SELECT register_push_device('${PUSH_TOKEN_TABLET}');`,
  );
  const empty = await probe(
    db,
    'register_push_device: an empty token',
    'rejected',
    `SELECT register_push_device('   ');`,
  );
  const direct = await probe(
    db,
    'push_devices: the signed-in role inserts a token directly',
    'rejected',
    `INSERT INTO push_devices (token, profile_id)
       VALUES ('${PUSH_TOKEN_PHONE}', '${PROFILE_A}');`,
  );
  const readBack = await probe(
    db,
    'push_devices: the signed-in role reads the table back',
    'rejected',
    `SELECT count(*) FROM push_devices;`,
  );

  // The handset changes hands. One statement has to start reaching its new
  // owner and stop reaching the old one, which is what the token being the
  // primary key buys.
  await signIn(db, PROFILE_B);
  await db.exec(`SELECT register_push_device('${PUSH_TOKEN_PHONE}');`);

  await db.exec('RESET ROLE;');
  await db.exec('SET ROLE trellis_app;');
  const engineSawBoth = await countRows(
    db,
    `SELECT count(*)::text AS count FROM push_devices WHERE profile_id = '${PROFILE_A}';`,
  );
  const engineSawTheMove = await countRows(
    db,
    `SELECT count(*)::text AS count FROM push_devices
       WHERE token = '${PUSH_TOKEN_PHONE}' AND profile_id = '${PROFILE_B}';`,
  );

  await asOwner(db);
  return [
    anonymous,
    registered,
    secondDevice,
    empty,
    direct,
    readBack,
    counted(
      'push_devices: the gardener the phone left keeps their tablet',
      'allowed',
      engineSawBoth,
    ),
    counted('push_devices: the phone now reaches its new owner', 'allowed', engineSawTheMove),
  ];
}

/**
 * The two notification tables, which had a schema and no writer until 0016.
 *
 * `record_notification` is a claim rather than a receipt: it is called before
 * the push leaves, so a crash between the two costs a message rather than
 * producing a second one. Everything below is that claim being refused for one
 * of the two reasons it can be, plus the privileges around it.
 *
 * The daily budget is the load-bearing one, because it is the whole anti-fatigue
 * design in a single count: one digest a day per gardener, and the frost
 * interrupt not counted at all. It is checked under an advisory lock on the
 * profile, so the probe that asks for a second digest in the same day is asking
 * the same question two concurrent passes would.
 */
async function probeNotifications(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const notified = await taskFor(db, CANDIDATE_QUESTION);

  await asEngine(db);
  const first = await probe(
    db,
    'record_notification: the day the first digest',
    'allowed',
    `SELECT record_notification('${PROFILE_A}', 'digest.active', 'Thin the radishes',
       ARRAY['${notified}']::uuid[], now() - interval '3 hours', 1);`,
  );
  const budgetSpent = await countRows(
    db,
    `SELECT count(*)::text AS count FROM notification_sends
       WHERE profile_id = '${PROFILE_A}' AND kind = 'digest.active';`,
  );
  const claimed = await countRows(
    db,
    `SELECT count(*)::text AS count FROM task_notifications
       WHERE task_id = '${notified}' AND kind = 'digest.active';`,
  );

  // A second digest inside the same day, naming a task nothing has claimed yet.
  // The budget is what refuses it, and it refuses without raising, because a
  // spent budget is the system working rather than a failure.
  const secondToday = await db.query<{ sent: boolean }>(
    `SELECT record_notification('${PROFILE_A}', 'digest.quiet', 'Nothing to do today',
       ARRAY[]::uuid[], now() - interval '3 hours', 1) AS sent;`,
  );
  const sameTaskAgain = await db.query<{ sent: boolean }>(
    `SELECT record_notification('${PROFILE_A}', 'digest.active', 'Thin the radishes',
       ARRAY['${notified}']::uuid[], now() + interval '1 day', 1) AS sent;`,
  );
  // The interrupt spends no budget at all, which is what "bypasses the daily
  // cap" has to mean on the day the cap is already spent.
  const interrupt = await db.query<{ sent: boolean }>(
    `SELECT record_notification('${PROFILE_A}', 'frost.interrupt', 'Frost tonight',
       ARRAY['${notified}']::uuid[], NULL, NULL) AS sent;`,
  );
  const halfBudgeted = await probe(
    db,
    'record_notification: a day with no cap beside it',
    'rejected',
    `SELECT record_notification('${PROFILE_A}', 'frost.interrupt', 'Frost tonight',
       ARRAY['${notified}']::uuid[], now(), NULL);`,
  );
  const wordless = await probe(
    db,
    'record_notification: a send with nothing recorded of what it said',
    'rejected',
    `SELECT record_notification('${PROFILE_A}', 'digest.quiet', '  ', ARRAY[]::uuid[], NULL, NULL);`,
  );
  const byHand = await probe(
    db,
    'notification_sends: the engine inserts a send directly',
    'rejected',
    `INSERT INTO notification_sends (profile_id, kind, payload_summary)
       VALUES ('${PROFILE_A}', 'digest.quiet', 'by hand');`,
  );
  const claimByHand = await probe(
    db,
    'task_notifications: the engine claims a task directly',
    'rejected',
    `INSERT INTO task_notifications (task_id, kind) VALUES ('${notified}', 'digest.quiet');`,
  );

  await signIn(db, PROFILE_A);
  const asTheGardener = await probe(
    db,
    'record_notification: the signed-in gardener records a send',
    'rejected',
    `SELECT record_notification('${PROFILE_A}', 'digest.quiet', 'mine now', ARRAY[]::uuid[], NULL, NULL);`,
  );
  const readsWhatWasSent = await probe(
    db,
    'notification_sends: the signed-in gardener reads what was sent',
    'rejected',
    `SELECT count(*) FROM notification_sends;`,
  );

  await asOwner(db);
  return [
    first,
    counted('record_notification: the send is on the ledger', 'allowed', budgetSpent),
    counted('record_notification: the task it named is claimed', 'allowed', claimed),
    sent('record_notification: a second digest the same day', false, secondToday.rows[0]?.sent),
    sent(
      'record_notification: tomorrow, naming a task already told',
      false,
      sameTaskAgain.rows[0]?.sent,
    ),
    sent('record_notification: the interrupt on a spent budget', true, interrupt.rows[0]?.sent),
    halfBudgeted,
    wordless,
    byHand,
    claimByHand,
    asTheGardener,
    readsWhatWasSent,
  ];
}

/**
 * One column of a gardener's own profile that only one function may write.
 *
 * Three of them exist and each is the same six claims, so the shape is described
 * once rather than three times. Every field is a statement rather than a name,
 * because what differs between any two of these is the SQL and nothing else.
 */
interface OwnColumnWriter {
  /** The function under test, which every probe but one is titled after. */
  readonly fn: string;
  /** The column it writes, which the direct-write probe is titled after. */
  readonly column: string;
  /** The gardener's own call, moving their answer to something new. */
  readonly call: string;
  /** The same call with a value the column will not take. */
  readonly refused: string;
  /** A second gardener's call, which must reach their row and no other. */
  readonly stranger: string;
  /** A direct write, which the signed-in role holds no privilege for. */
  readonly directWrite: string;
  /** What the first gardener's row looks like once their own call has landed. */
  readonly moved: string;
  /** Puts the seed back, because a later stage reads it. */
  readonly restore: string;
}

/**
 * How many of the first gardener's rows match a claim about them.
 *
 * @param claim - The predicate, as SQL.
 * @returns The query.
 */
function profileClaim(claim: string): string {
  return `SELECT count(*)::text AS count FROM profiles
       WHERE id = '${PROFILE_A}' AND ${claim};`;
}

/**
 * The six claims a profile column with one writer is held to.
 *
 * 0012 left three of these columns readable and unwritable and said the write
 * "belongs with the slice that first reads and writes these at run time". It
 * also said why none of them is `ensure_profile`: that function creates a row
 * and never amends one, so a gardener who has changed a setting must not have it
 * rewritten by their next sign-in.
 *
 * So each one is a `SECURITY DEFINER` function that takes the profile from the
 * session, and the six claims follow from that: nobody signed in writes nothing,
 * the gardener moves their own answer, a value the column will not take is
 * refused, the answer is stored, the signed-in role cannot write the column
 * directly, and a call made while signed in as somebody else reaches only that
 * somebody's own row.
 *
 * The last one is read back as the owning role, because row level security would
 * hide the first gardener's row from the second and an empty count would then
 * look like proof of something it does not prove.
 *
 * @param db - The database.
 * @param writer - The column, its function, and the SQL each claim is made with.
 * @returns The six results, in the order above.
 */
async function probeOwnColumnWriter(db: PGlite, writer: OwnColumnWriter): Promise<ProbeResult[]> {
  await signedOut(db);
  const anonymous = await probe(
    db,
    `${writer.fn}: a caller with no session`,
    'rejected',
    writer.call,
  );

  await signIn(db, PROFILE_A);
  const moved = await probe(
    db,
    `${writer.fn}: the gardener changes their own`,
    'allowed',
    writer.call,
  );
  const refused = await probe(
    db,
    `${writer.fn}: a value the column will not take`,
    'rejected',
    writer.refused,
  );
  const stored = await countRows(db, profileClaim(writer.moved));
  const direct = await probe(
    db,
    `profiles: the gardener writes ${writer.column} directly`,
    'rejected',
    writer.directWrite,
  );

  // Somebody else's account, through the one call that could reach it. The
  // profile comes from the session and the function takes no profile at all, so
  // there is nothing to aim at another row.
  await signIn(db, PROFILE_B);
  await db.exec(writer.stranger);

  await asOwner(db);
  const unmoved = await countRows(db, profileClaim(writer.moved));

  // A stage that leaves the seed changed is a stage the next one has to know
  // about, and the notification stage after these reads the seeded answers.
  await db.exec(writer.restore);
  return [
    anonymous,
    moved,
    refused,
    counted(`${writer.fn}: the answer is stored`, 'allowed', stored),
    direct,
    counted(`${writer.fn}: a stranger call left the row alone`, 'allowed', unmoved),
  ];
}

/**
 * The write path 0051 superseded, granted exactly as it always was.
 *
 * Both columns move together, because the hour was a detail of one of the two
 * answers rather than a second question. The refused value is an hour of 24,
 * which the column's own check constraint rejects.
 *
 * Nothing has called it since 11 September 2026: the answer is a row per kind
 * in `notification_preferences` now and `set_notification_preferences` is what
 * writes it, which `probeNotificationPreferences` below is about. This function
 * is left where it is because nothing in this schema is ever dropped, and it is
 * probed for the same reason: a door the migrations still grant is a door the
 * migrations still have to answer for.
 */
async function probeDigestPreference(db: PGlite): Promise<ProbeResult[]> {
  return await probeOwnColumnWriter(db, {
    fn: 'set_digest_preference',
    column: 'digest_hour_local',
    call: `SELECT set_digest_preference(false, 9::smallint);`,
    refused: `SELECT set_digest_preference(true, 24::smallint);`,
    stranger: `SELECT set_digest_preference(true, 8::smallint);`,
    directWrite: `UPDATE profiles SET digest_hour_local = 11 WHERE id = '${PROFILE_A}';`,
    moved: `NOT daily_digest_enabled AND digest_hour_local = 9`,
    restore: `UPDATE profiles SET daily_digest_enabled = true, digest_hour_local = 7
                WHERE id = '${PROFILE_A}';`,
  });
}

/**
 * How many answers one gardener holds about being reached.
 *
 * @param profileId - The gardener.
 * @param claim - A predicate over the row, or nothing for every row they hold.
 * @returns The query.
 */
function answerClaim(profileId: string, claim = 'true'): string {
  return `SELECT count(*)::text AS count FROM notification_preferences
       WHERE profile_id = '${profileId}' AND ${claim};`;
}

/**
 * Every kind of notification is the gardener's to answer, which is a row each.
 *
 * The captain's playtest of 11 September 2026 found the frost warning gated by
 * nothing at all: `profiles.daily_digest_enabled` gated the two digest channels
 * and 0016 recorded leaving the interrupt ungated as deliberate. 0051 is the
 * answer, and it is a row per kind rather than a column per kind because the
 * vocabulary grows: a kind added to the catalogue is a row this table already
 * holds rather than a migration to every profile.
 *
 * So the claims are about the shape that makes that safe. Absence is the
 * ordinary state and means the kind's own declared default, so an account
 * nobody has asked holds no row at all; a kind the vocabulary does not hold is
 * refused by the cast rather than written; the settled answer travels, so the
 * same answer sent twice is one row; the hour moves with the same call, because
 * it is one fixed fact about one kind; and the signed-in role holds no INSERT
 * on the table, so this function is the whole of the way in.
 *
 * It is not `probeOwnColumnWriter`, because that shape is one column on
 * `profiles` with one writer and this call writes rows in another table beside
 * a column on that one.
 */
async function probeNotificationPreferences(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const unasked = await countRows(db, answerClaim(PROFILE_A));

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_notification_preferences: a caller with no session',
    'rejected',
    `SELECT set_notification_preferences('{"frost_warning": false}'::jsonb, 7::smallint);`,
  );

  await signIn(db, PROFILE_A);
  const answered = await probe(
    db,
    'set_notification_preferences: the gardener answers every kind',
    'allowed',
    `SELECT set_notification_preferences(
       '{"daily_message": true, "frost_warning": false}'::jsonb, 9::smallint);`,
  );
  const unknownKind = await probe(
    db,
    'set_notification_preferences: a kind the catalogue does not hold',
    'rejected',
    `SELECT set_notification_preferences('{"parcel_delivered": true}'::jsonb, 9::smallint);`,
  );
  const noHour = await probe(
    db,
    'set_notification_preferences: a call carrying no hour',
    'rejected',
    `SELECT set_notification_preferences('{"daily_message": true}'::jsonb, NULL);`,
  );
  const direct = await probe(
    db,
    'notification_preferences: the gardener writes a row directly',
    'rejected',
    `INSERT INTO notification_preferences (profile_id, kind, enabled)
       VALUES ('${PROFILE_A}', 'frost_warning', true);`,
  );
  const stored = await countRows(
    db,
    answerClaim(PROFILE_A, `kind = 'frost_warning' AND NOT enabled`),
  );
  const hourMoved = await countRows(db, profileClaim('digest_hour_local = 9'));

  // The settled answer travels, so answering the same kind again is the same
  // row rather than a second one.
  await db.exec(
    `SELECT set_notification_preferences('{"frost_warning": true}'::jsonb, 9::smallint);`,
  );
  const afterSecondAnswer = await countRows(db, answerClaim(PROFILE_A));

  // Somebody else's answers, through the one call that could reach them. The
  // profile comes from the session and the function takes no profile at all, so
  // there is nothing to aim at another row.
  await signIn(db, PROFILE_B);
  await db.exec(
    `SELECT set_notification_preferences('{"frost_warning": false}'::jsonb, 8::smallint);`,
  );
  const strangerReadsOwn = await countRows(db, answerClaim(PROFILE_A));

  await asOwner(db);
  const unmoved = await countRows(db, answerClaim(PROFILE_A, 'enabled'));

  // Put both accounts back to having answered nothing, because a stage that
  // leaves the seed changed is a stage the next one has to know about.
  await db.exec(`DELETE FROM notification_preferences;`);
  await db.exec(`UPDATE profiles SET digest_hour_local = 7;`);
  return [
    counted(
      'notification_preferences: an account nobody has asked holds no answer',
      'rejected',
      unasked,
    ),
    anonymous,
    answered,
    unknownKind,
    noHour,
    direct,
    counted('set_notification_preferences: the answer is stored', 'allowed', stored),
    counted('set_notification_preferences: the hour moves with it', 'allowed', hourMoved),
    counted(
      'set_notification_preferences: answering twice is one row',
      'allowed',
      afterSecondAnswer === 2 ? 1 : 0,
    ),
    counted(
      'notification_preferences: a stranger reads none of the answers',
      'rejected',
      strangerReadsOwn,
    ),
    counted(
      'set_notification_preferences: a stranger call left the answers alone',
      'allowed',
      unmoved,
    ),
  ];
}

/**
 * The one write path for how much time a gardener says their week holds.
 *
 * 0012 gave `profiles.weekly_time_budget` a default and no writer a gardener
 * could reach: `create_garden` set it while a garden was being made and nothing
 * afterwards could change it. It is the only input in the product that changes
 * how much work is released, so a gardener whose week changed had no way to say
 * so, and `0034_a_week_can_be_changed.sql` is the write path the settings row
 * needed.
 *
 * The refused value is a band the catalogue does not have, which the type system
 * rejects before the function body runs: the column is a Postgres type rather
 * than text.
 */
async function probeTimeBudget(db: PGlite): Promise<ProbeResult[]> {
  const own = await probeOwnColumnWriter(db, {
    fn: 'set_time_budget',
    column: 'weekly_time_budget',
    call: `SELECT set_time_budget('hour_plus'::weekly_time_budget);`,
    refused: `SELECT set_time_budget('two_minutes'::weekly_time_budget);`,
    stranger: `SELECT set_time_budget('ten_minutes'::weekly_time_budget);`,
    directWrite: `UPDATE profiles SET weekly_time_budget = 'ten_minutes'
                    WHERE id = '${PROFILE_A}';`,
    moved: `weekly_time_budget = 'hour_plus'`,
    restore: `UPDATE profiles SET weekly_time_budget = 'ten_minutes',
                time_investment_amount = 30, time_investment_unit = 'minute',
                time_investment_period = 'week'
                WHERE id = '${PROFILE_A}';`,
  });

  // The band row goes on being pressed by an installed app until its build is
  // replaced, and nothing downstream reads the band any more, so a press that
  // wrote the band alone would be an answer the gardener gave and the product
  // then ignored. The restore puts all four back for the same reason.
  await signIn(db, PROFILE_A);
  await db.exec(`SELECT set_time_budget('two_hours'::weekly_time_budget);`);
  await asOwner(db);
  const carried = await countRows(
    db,
    profileClaim(`time_investment_amount = 2 AND time_investment_unit = 'hour'
                    AND time_investment_period = 'week'`),
  );
  await db.exec(`UPDATE profiles SET weekly_time_budget = 'ten_minutes',
                   time_investment_amount = 30, time_investment_unit = 'minute',
                   time_investment_period = 'week'
                   WHERE id = '${PROFILE_A}';`);

  return [
    ...own,
    counted('set_time_budget: the band it took wrote the figure too', 'allowed', carried),
  ];
}

/**
 * The one write path for the figure the planner really reads.
 *
 * A band is five answers and a gardener's week is not, so 0053 put an amount, a
 * unit and a period on the profile and `set_time_investment` is what the Time
 * investment view writes all three through. It is the band writer's own six
 * claims and one more, because the three columns are one answer: a call stating
 * some of them and not the others is refused rather than storing half a figure,
 * which would be a week nobody chose.
 *
 * The refused value is an amount of nought, which is the boundary the column's
 * own check constraint draws: a time investment is some time.
 */
async function probeTimeInvestment(db: PGlite): Promise<ProbeResult[]> {
  const own = await probeOwnColumnWriter(db, {
    fn: 'set_time_investment',
    column: 'time_investment_amount',
    call: `SELECT set_time_investment(45::smallint, 'minute'::time_unit,
             'every_two_weeks'::time_period);`,
    refused: `SELECT set_time_investment(0::smallint, 'minute'::time_unit,
                'week'::time_period);`,
    stranger: `SELECT set_time_investment(2::smallint, 'hour'::time_unit, 'day'::time_period);`,
    directWrite: `UPDATE profiles SET time_investment_amount = 5
                    WHERE id = '${PROFILE_A}';`,
    moved: `time_investment_amount = 45 AND time_investment_unit = 'minute'
              AND time_investment_period = 'every_two_weeks'`,
    restore: `UPDATE profiles SET time_investment_amount = 30,
                time_investment_unit = 'minute', time_investment_period = 'week'
                WHERE id = '${PROFILE_A}';`,
  });

  await signIn(db, PROFILE_A);
  const partial = await probe(
    db,
    'set_time_investment: an amount with no unit',
    'rejected',
    `SELECT set_time_investment(45::smallint, NULL::time_unit, 'week'::time_period);`,
  );

  await asOwner(db);
  return [...own, partial];
}

/**
 * The two unit settings: the gardener sets their own and nobody else's, and the
 * row can still say that nobody has been asked.
 *
 * The setting used to be kept on the device and the columns were never written
 * at all, so the server rendered every notification in a scale nobody chose.
 * Migration 0035 is the write path, and what these hold is the shape that made
 * the old defect possible in the first place: the phone cannot write the column
 * itself, the function takes no profile so there is nothing to aim at another
 * row, and null is a state the row can reach and stay in, which is what an
 * account nobody has answered for looks like.
 *
 * It is not `probeOwnColumnWriter`, because that shape is one column with one
 * writer and this is two columns moved by one call: the two are independent
 * settings and a scale is meaningless without a system to read it in, so a call
 * carrying half an answer is refused. It also holds one claim that shape cannot
 * express, which is that an account nobody has asked says nothing rather than
 * saying metric.
 */
async function probeUnitPreferences(db: PGlite): Promise<ProbeResult[]> {
  // Nobody has been asked yet, which is what every account starts as now that
  // the column defaults are gone.
  await asOwner(db);
  const unasked = await countRows(
    db,
    profileClaim('length_unit_system IS NULL AND temperature_unit IS NULL'),
  );

  await signedOut(db);
  const anonymous = await probe(
    db,
    'set_unit_preferences: a caller with no session',
    'rejected',
    `SELECT set_unit_preferences('imperial'::unit_system, 'fahrenheit'::temperature_unit);`,
  );

  await signIn(db, PROFILE_A);
  const chosen = await probe(
    db,
    'set_unit_preferences: the gardener chooses their own scale',
    'allowed',
    `SELECT set_unit_preferences('imperial'::unit_system, 'fahrenheit'::temperature_unit);`,
  );
  const unanswered = await probe(
    db,
    'set_unit_preferences: a call that answers nothing',
    'rejected',
    `SELECT set_unit_preferences(NULL, 'fahrenheit'::temperature_unit);`,
  );
  const direct = await probe(
    db,
    'profiles: the gardener writes the unit column directly',
    'rejected',
    `UPDATE profiles SET temperature_unit = 'celsius' WHERE id = '${PROFILE_A}';`,
  );
  const readBack = await countRows(
    db,
    profileClaim(`length_unit_system = 'imperial' AND temperature_unit = 'fahrenheit'`),
  );

  // Somebody else's account, through the one call that could reach it. The
  // profile comes from the session and the function takes no profile at all, so
  // there is nothing to aim at another row.
  await signIn(db, PROFILE_B);
  await db.exec(`SELECT set_unit_preferences('metric'::unit_system, 'celsius'::temperature_unit);`);

  await asOwner(db);
  const unmoved = await countRows(db, profileClaim(`temperature_unit = 'fahrenheit'`));

  // Put both accounts back to having answered nothing, because the stages after
  // this read the seeded answers and a stage that leaves the seed changed is a
  // stage the next one has to know about.
  await db.exec(`UPDATE profiles SET length_unit_system = NULL, temperature_unit = NULL;`);
  return [
    counted('profiles: an account nobody has asked says nothing', 'allowed', unasked),
    anonymous,
    chosen,
    unanswered,
    direct,
    counted('set_unit_preferences: the choice is stored', 'allowed', readBack),
    counted('set_unit_preferences: a stranger call left the row alone', 'allowed', unmoved),
  ];
}

/**
 * A stored weather row counts the models that answered, and states no frost
 * figure where none of them did.
 *
 * The one column able to report a thin forecast used to report a model that
 * does not exist: the free multi-model path raised the count to one on a night
 * all four national models were silent for, and wrote a probability of nought
 * beside it, which reads as every model agreeing the night is safe. The frost
 * warning is the one interrupt this product sends, so the cost of that reading
 * is a bed of tender plants lost on a night the product recorded as fine.
 *
 * The check is the half that cannot be talked past, and it binds in both
 * directions: a count of nought is a night nobody answered for and carries no
 * probability, and a positive count is a night somebody answered for and
 * carries one.
 */
async function probeWeatherRows(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  const answered = await probe(
    db,
    'weather_snapshots: four models answered, and the row states their share',
    'allowed',
    `INSERT INTO weather_snapshots (climate_cell_key, model, issued_at, valid_date, tmin_c, tmax_c, frost_probability, frost_resolution, member_count, tmin_source, tmax_source)
       VALUES ('probe', 'multi_model', now(), '2027-04-16', -1.2, 8.4, 0.75, 'multi_model', 4, 'multi_model_median', 'multi_model_median');`,
  );
  const nobodyAnswered = await probe(
    db,
    'weather_snapshots: nobody answered, and the row says so',
    'allowed',
    `INSERT INTO weather_snapshots (climate_cell_key, model, issued_at, valid_date, tmin_c, tmax_c, frost_probability, frost_resolution, member_count, tmin_source, tmax_source)
       VALUES ('probe', 'multi_model', now(), '2027-04-17', -1.2, 8.4, NULL, 'multi_model', 0, 'aggregate', 'aggregate');`,
  );
  const silenceAsNoFrost = await probe(
    db,
    'weather_snapshots: nobody answered and the row claims no frost',
    'rejected',
    `INSERT INTO weather_snapshots (climate_cell_key, model, issued_at, valid_date, tmin_c, tmax_c, frost_probability, frost_resolution, member_count, tmin_source, tmax_source)
       VALUES ('probe', 'multi_model', now(), '2027-04-18', -1.2, 8.4, 0, 'multi_model', 0, 'aggregate', 'aggregate');`,
  );
  const countedNobody = await probe(
    db,
    'weather_snapshots: a share nobody was counted for',
    'rejected',
    `INSERT INTO weather_snapshots (climate_cell_key, model, issued_at, valid_date, tmin_c, tmax_c, frost_probability, frost_resolution, member_count, tmin_source, tmax_source)
       VALUES ('probe', 'multi_model', now(), '2027-04-19', -1.2, 8.4, NULL, 'multi_model', 4, 'multi_model_median', 'multi_model_median');`,
  );
  return [answered, nobodyAnswered, silenceAsNoFrost, countedNobody];
}

/**
 * The metering table: the engine writes it, the gardener reads their own rows
 * and nothing else, and nobody amends it.
 *
 * Every model call the product ever makes is recorded here, so a row a client
 * could edit is a cost record that means nothing. The privileges are the ones
 * the neighbouring tables already use.
 */
async function probeAgentRuns(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  await db.exec('SET ROLE trellis_app;');
  const engineWrote = await probe(
    db,
    'agent_runs: the engine records a model call',
    'allowed',
    `INSERT INTO agent_runs (
         id, profile_id, garden_space_id, purpose, provider_id, model_id,
         capability_tier, input_tokens, cache_read_tokens, output_tokens,
         cost_usd, price_snapshot, started_at, finished_at
       ) VALUES (
         '${AGENT_RUN_A}', '${PROFILE_A}', '${SPACE_A}', 'review.task_batch', 'probe', 'probe-model',
         'full', 1200, 0, 300,
         0.004500, '{"input_per_mtok": 3}', now() - interval '5 seconds', now()
       );`,
  );

  await signIn(db, PROFILE_A);
  const asTheGardener = [
    await probe(
      db,
      'agent_runs: the gardener records a model call',
      'rejected',
      `INSERT INTO agent_runs (profile_id, purpose) VALUES ('${PROFILE_A}', 'diagnosis.photo');`,
    ),
    await probe(
      db,
      'agent_runs: the gardener rewrites the cost of their own run',
      'rejected',
      `UPDATE agent_runs SET cost_usd = 0 WHERE id = '${AGENT_RUN_A}';`,
    ),
    await probe(
      db,
      'agent_runs: the gardener deletes their own run',
      'rejected',
      `DELETE FROM agent_runs WHERE id = '${AGENT_RUN_A}';`,
    ),
  ];

  const ownerSaw = await countRows(
    db,
    `SELECT count(*)::text AS count FROM agent_runs WHERE id = '${AGENT_RUN_A}';`,
  );
  await signIn(db, PROFILE_B);
  const strangerSaw = await countRows(
    db,
    `SELECT count(*)::text AS count FROM agent_runs WHERE id = '${AGENT_RUN_A}';`,
  );

  await asOwner(db);
  const amended = await probe(
    db,
    'agent_runs: the owning role amends a run (append-only)',
    'rejected',
    `UPDATE agent_runs SET cost_usd = 0 WHERE id = '${AGENT_RUN_A}';`,
  );

  return [
    engineWrote,
    ...asTheGardener,
    counted('agent_runs: the gardener reads their own run', 'allowed', ownerSaw),
    counted('agent_runs: a stranger reads that run', 'rejected', strangerSaw),
    amended,
  ];
}

/**
 * Account deletion, against the append-only trigger this file just added.
 *
 * `agent_runs.profile_id` is ON DELETE SET NULL, which is an UPDATE, so purging
 * an account is the one routine that has to pass through the new trigger. It
 * does, because `purge_profile` turns `trellis.allow_purge` on inside its own
 * transaction. The run itself survives with no owner, which is what a cost
 * record is supposed to do: the account goes, the money spent still happened.
 */
async function probePurgeWithAgentRuns(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  await db.exec(
    `INSERT INTO agent_runs (id, profile_id, purpose, started_at)
       VALUES ('${AGENT_RUN_C}', '${PROFILE_C}', 'synthesis.weather_clause', now());`,
  );

  // As the gardener whose account it is, which is the only caller
  // `0037_before_something_is_gone.sql` grants it to. It ran as the owning role
  // until that file, because until then nothing outside the migrations could
  // call it at all.
  await signIn(db, PROFILE_C);
  const purged = await probe(
    db,
    'purge_profile: an account that has recorded model calls',
    'allowed',
    `SELECT purge_profile('${PROFILE_C}');`,
  );
  await asOwner(db);
  const orphaned = await countRows(
    db,
    `SELECT count(*)::text AS count FROM agent_runs
       WHERE id = '${AGENT_RUN_C}' AND profile_id IS NULL;`,
  );

  return [purged, counted('purge_profile: the run survives with no owner', 'allowed', orphaned)];
}

/** A second bed for the space, so a container can be taken out of one that has two. */
const SECOND_CONTAINER = 'c0ffee00-0000-4000-8000-000000000001';

/** A plant standing in it, so taking the container out has something to take with it. */
const SECOND_PLANTING = 'c0ffee00-0000-4000-8000-000000000002';

/** The day a probe says a thing came out, which has to be in the past. */
const TAKEN_OUT_ON = "(now() - interval '1 day')";

/**
 * The three garden write paths behind the confirmation screen.
 *
 * `component-confirm-destructive.html` draws one card with four callers on it,
 * and three of the four act on a garden: a space, a container and a plant.
 * `0037_before_something_is_gone.sql` is the file, and what it is proving here
 * is the rule that file is built around: **nothing but the account is ever
 * really deleted.** A space and a container are put beyond reach and kept, a
 * plant is written `removed`, and the rows the diary hangs from all survive,
 * which is what makes the screen's own promise true.
 *
 * The refusals are the ones every client-writable function in this schema
 * makes, in the same words: no session at all, somebody else's row, a row
 * nothing names, and the phone reaching around the function to the table. The
 * two that are this file's own are the last container in a space, which
 * `garden-containers.html` publishes the wording for, and the repeat, because a
 * destructive act is the one write in the product that is not queued and a
 * phone that lost the answer has to be able to ask again.
 */
async function probeTakingThingsOut(db: PGlite): Promise<ProbeResult[]> {
  const { space, planting } = await theBedWithASeedIn(db);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'remove_planting: no session at all',
    'rejected',
    `SELECT remove_planting('${planting}', ${TAKEN_OUT_ON});`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    'archive_garden_space: a bed belonging to somebody else',
    'rejected',
    `SELECT archive_garden_space('${space}');`,
  );

  await signIn(db, PROFILE_A);
  const nowhere = await probe(
    db,
    'archive_garden_space: a bed nothing at all names',
    'rejected',
    `SELECT archive_garden_space('${NO_SUCH_ROW}');`,
  );
  const direct = await probe(
    db,
    'garden_spaces: the phone puts a bed behind them itself',
    'rejected',
    `UPDATE garden_spaces SET archived_at = now() WHERE id = '${space}';`,
  );
  const lastOne = await probe(
    db,
    'archive_container: the only thing in that bed to plant in',
    'rejected',
    `SELECT archive_container(
       (SELECT id FROM containers WHERE garden_space_id = '${space}' ORDER BY id LIMIT 1),
       ${TAKEN_OUT_ON});`,
  );

  // A second container with a plant standing in it, written by the owning role
  // because there is no client path that adds a container to a space that
  // already exists. What is being proved is what taking one out does, and that
  // needs a space holding two.
  await asOwner(db);
  await db.exec(
    `INSERT INTO containers (id, garden_space_id, kind, label, depth_cm, volume_l, quantity)
       VALUES ('${SECOND_CONTAINER}', '${space}', 'pot', 'the pot', 25, 12, 1);
     INSERT INTO plantings (
       id, garden_space_id, container_id, crop_id, crop_version, quantity,
       propagation_method, source, current_stage_key, stage_entered_at, status
     ) VALUES (
       '${SECOND_PLANTING}', '${space}', '${SECOND_CONTAINER}', '${CROP_RADISH}',
       ${String(PUBLISHED_VERSION)}, 1, 'direct_sow', 'seed', 'sown', now(), 'active'
     );`,
  );

  await signIn(db, PROFILE_A);
  const takenOut = await probe(
    db,
    'archive_container: the gardener takes the pot out',
    'allowed',
    `SELECT archive_container('${SECOND_CONTAINER}', ${TAKEN_OUT_ON});`,
  );
  const plantCameToo = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings
      WHERE id = '${SECOND_PLANTING}' AND status = 'removed' AND ended_at IS NOT NULL;`,
  );
  const askedTwice = await probe(
    db,
    'archive_container: the phone asks again, having lost the answer',
    'allowed',
    `SELECT archive_container('${SECOND_CONTAINER}', ${TAKEN_OUT_ON});`,
  );
  const pulled = await probe(
    db,
    'remove_planting: the gardener pulls the radish out',
    'allowed',
    `SELECT remove_planting('${planting}', ${TAKEN_OUT_ON});`,
  );
  const cameOut = await countRows(
    db,
    `SELECT count(*)::text AS count FROM plantings
      WHERE id = '${planting}' AND status = 'removed';`,
  );
  const bedArchived = await probe(
    db,
    'archive_garden_space: the gardener deletes the bed',
    'allowed',
    `SELECT archive_garden_space('${space}');`,
  );
  const bedAskedTwice = await probe(
    db,
    'archive_garden_space: the phone asks again, having lost the answer',
    'allowed',
    `SELECT archive_garden_space('${space}');`,
  );
  // Nothing under it went with it, which is the whole of the sentence the
  // screen prints: the containers, the plants and the diary entries are all
  // still there and only the read has stopped reaching them.
  const nothingWentWithIt = await countRows(
    db,
    `SELECT (
       (SELECT count(*) FROM containers WHERE garden_space_id = '${space}') > 0
       AND (SELECT count(*) FROM plantings WHERE garden_space_id = '${space}') > 0
     )::int::text AS count;`,
  );

  // Back to the garden the later stages expect, which is the same undo every
  // other probe of an archived space already makes.
  await asOwner(db);
  await db.exec(
    `UPDATE garden_spaces SET archived_at = NULL WHERE id = '${space}';
     UPDATE plantings SET status = 'planned', ended_at = NULL WHERE id = '${planting}';
     DELETE FROM plantings WHERE id = '${SECOND_PLANTING}';
     DELETE FROM containers WHERE id = '${SECOND_CONTAINER}';`,
  );

  return [
    anonymous,
    stranger,
    nowhere,
    direct,
    lastOne,
    takenOut,
    counted('plantings: the plant in it comes out too', 'allowed', plantCameToo),
    askedTwice,
    pulled,
    counted('plantings: the radish reads as pulled out', 'allowed', cameOut),
    bedArchived,
    bedAskedTwice,
    counted('garden_spaces: nothing under the bed went with it', 'allowed', nothingWentWithIt),
  ];
}

/**
 * Deleting an account, and what is really left of the gardener afterwards.
 *
 * The captain's ruling of 24 August 2026: a gardener may end their account, and
 * every piece of their gardening information goes with it and cannot be
 * restored. `purge_profile` has been the mechanism since `0006` and was granted
 * to nobody until `0037_before_something_is_gone.sql`, so this stage is the
 * first time anything has called it as a gardener.
 *
 * The first half is why the grant needed a guard at all. `SECURITY DEFINER`
 * bypasses row level security, so granted as it stood any signed-in caller
 * could have purged any account whose identifier they held.
 *
 * The second half is the promise, restated on 25 August 2026 as "there should
 * be nothing left existing", and **it is measured rather than listed**. Nothing
 * in this stage names a table. Everything of the gardener's is collected by
 * walking the references the migrations themselves wrote, and every uuid column
 * in `public` is then asked whether it still holds one of those identifiers, so
 * a table added six months from now is covered on the day it lands. See
 * `left-behind.ts` for both readings and for the one thing that is written out
 * by hand, which is the exception below.
 *
 * The limit is worth knowing: the sweep asks uuid columns, so a table that held
 * a gardener's own rows under a key of another type would not be found by it.
 * Nothing in this schema does, and `push_devices` is the near miss, keyed on
 * the token and carrying `profile_id` beside it.
 *
 * It runs last because it takes the seeded gardener with it.
 */
/**
 * What a gardener's deletion is allowed to pass over, and nothing else.
 *
 * One row in this schema is meant to outlive its owner and `0008` says why in
 * full: a completed model call is a cost record, so the account goes and the
 * money spent still happened. `agent_runs` keeps the run and drops both of the
 * identifiers that said whose it was.
 *
 * Written out here so that it is the only part of this claim anybody had to
 * type. Every other reference of that shape is found by reading the catalogue,
 * so a table added six months from now with `ON DELETE SET NULL` on a
 * gardener's own row fails this probe on the day it lands rather than being
 * silently absent from a list.
 */
const OUTLIVES_A_GARDENER: readonly string[] = [
  'agent_runs.garden_space_id',
  'agent_runs.profile_id',
];

/**
 * A crop correction, filed before the account goes.
 *
 * The probe seeds one because the leak it demonstrates is real and was the
 * reason for `0043_what_a_deleted_account_leaves_behind.sql`: under `0003`'s
 * reference the row survived its author, and `crop_corrections.task_id` is a
 * bare uuid with nothing behind it, so it went on naming a task that had been
 * deleted. Measured on 25 August 2026 with that reference put back: the sweep
 * below reports `crop_corrections.task_id` holding one row.
 *
 * Written as the owner, because nothing in the product may write this table at
 * all: `0006` granted it to nobody and the surface that would file one does not
 * exist yet.
 */
const CROP_CORRECTION = `INSERT INTO crop_corrections (profile_id, crop_id, field_group, task_id, note)
   VALUES ('${PROFILE_A}', '${CROP_RADISH}', 'sowing', '${TASK_A}', 'The spacing looks wrong to me.');`;

/**
 * Reports every place one of the gardener's identifiers was still found.
 *
 * The message names the table and the column rather than a total, because a
 * total sends the next person back to the schema to work out where to look.
 *
 * @param found - Whatever the sweep turned up.
 * @returns The probe result.
 */
function nothingLeft(found: readonly LeftBehind[]): ProbeResult {
  const where = found
    .map((place) => `${place.table}.${place.column} (${String(place.rows)})`)
    .join(', ');
  return {
    name: 'purge_profile: no identifier of theirs is left in any table',
    expected: 'allowed',
    actual: found.length === 0 ? 'allowed' : 'rejected',
    message: found.length === 0 ? 'nothing left' : `still held by: ${where}`,
    passed: found.length === 0,
  };
}

/**
 * Reports whether the schema lets anything but the written exception outlive a
 * gardener.
 *
 * @param found - Every such reference, read off the catalogue.
 * @returns The probe result.
 */
function onlyTheExceptionOutlives(found: readonly string[]): ProbeResult {
  const agreed = found.join(', ') === OUTLIVES_A_GARDENER.join(', ');
  return {
    name: 'purge_profile: only the recorded exception outlives a gardener',
    expected: 'allowed',
    actual: agreed ? 'allowed' : 'rejected',
    message: `outliving references: ${found.join(', ')}`,
    passed: agreed,
  };
}

async function probeAccountDeletion(db: PGlite): Promise<ProbeResult[]> {
  await asOwner(db);
  await db.exec(CROP_CORRECTION);

  // Everything of theirs, worked out by walking the references the migrations
  // themselves wrote rather than by naming tables here. It has to be read
  // before the account goes: every table under a garden is keyed on a space,
  // and the spaces are among the first rows deleted, so a walk taken afterwards
  // would collect nothing at all and would pass whatever was left behind.
  const theirs = await everythingUnder(db, PROFILE_A);
  const outliving = await outlivingReferences(db);

  await signedOut(db);
  const anonymous = await probe(
    db,
    'purge_profile: no session at all',
    'rejected',
    `SELECT purge_profile('${PROFILE_A}');`,
  );

  await signIn(db, PROFILE_B);
  const stranger = await probe(
    db,
    "purge_profile: another gardener's account",
    'rejected',
    `SELECT purge_profile('${PROFILE_A}');`,
  );

  await signIn(db, PROFILE_A);
  const ownAccount = await probe(
    db,
    'purge_profile: the gardener deletes their own account',
    'allowed',
    `SELECT purge_profile('${PROFILE_A}');`,
  );

  await asOwner(db);
  const left = await stillHolding(db, theirs);
  const somebodyElseKeptTheirs = await countRows(
    db,
    `SELECT count(*)::text AS count FROM garden_spaces WHERE profile_id = '${PROFILE_B}';`,
  );

  return [
    counted('purge_profile: the account had a garden to lose', 'allowed', theirs.length),
    anonymous,
    stranger,
    ownAccount,
    nothingLeft(left),
    onlyTheExceptionOutlives(outliving),
    counted(
      'purge_profile: the other gardener still has theirs',
      'allowed',
      somebodyElseKeptTheirs,
    ),
  ];
}

/** The clock-parameterised window state function, read at four supplied times. */
async function readWindowStates(db: PGlite): Promise<ProbeReport['windowStates']> {
  const rows = await db.query<{
    status: string;
    before: string;
    inside: string;
    last_day: string;
    past: string;
  }>(`
      SELECT t.status::text AS status,
             task_window_state(t, t.window_start - interval '1 day')  AS before,
             task_window_state(t, t.window_start + interval '1 hour') AS inside,
             task_window_state(t, t.window_end   - interval '2 hours') AS last_day,
             task_window_state(t, t.window_end   + interval '1 day')  AS past
        FROM tasks t
       ORDER BY t.status::text, t.id;
    `);
  return rows.rows.map((row) => ({
    status: row.status,
    before: row.before,
    inside: row.inside,
    lastDay: row.last_day,
    past: row.past,
  }));
}

/** The status history the probes wrote, which is what the append-only log is for. */
async function readStatusEvents(db: PGlite): Promise<ProbeReport['statusEvents']> {
  const rows = await db.query<{
    to_status: string;
    actor: string;
    backdated_hours: number;
    reason: string | null;
  }>(`
      SELECT e.to_status::text AS to_status,
             e.actor::text AS actor,
             round(extract(epoch FROM (e.occurred_at - e.effective_at)) / 3600)::int AS backdated_hours,
             e.reason_detail AS reason
        FROM task_status_events e
       WHERE e.task_id = '${TASK_A}'
       ORDER BY e.id;
    `);
  return rows.rows.map((row) => ({
    toStatus: row.to_status,
    actor: row.actor,
    backdatedHours: row.backdated_hours,
    reason: row.reason,
  }));
}

/**
 * Runs the whole probe suite.
 *
 * The suite is the sixteen probes the schema design was originally verified
 * with, the three the typed actor added, and the ones that came with profile
 * creation and the metering table. Each one names a guarantee the product
 * states, and each one fails loudly if the migrations stop providing it.
 *
 * The stages run in order and are not independent: each leaves the database in
 * the state the next one expects, which is why they are composed here rather
 * than gathered with `Promise.all`. The purge stage is last for that reason: it
 * deletes the account the two stages before it created.
 *
 * @returns Every probe result plus the two derived tables the report prints.
 */
export async function runProbes(): Promise<ProbeReport> {
  const db = await createProbeDatabase();
  try {
    const versionRow = await db.query<{ version: string }>('SELECT version() AS version');

    const results = [
      ...(await probeColumnGrant(db)),
      ...(await probeTrigger(db)),
      ...(await probeAppendOnlyLog(db)),
      ...(await probeStatusFunction(db)),
      ...(await probeRowLevelSecurity(db)),
      ...(await probeInertGrants(db)),
      ...(await probeViewRights(db)),
      ...(await probeActorConstraints(db)),
      ...(await probePromotion(db)),
      ...(await probeStatusLattice(db)),
      ...(await probeDiaryWrite(db)),
      ...(await probeProfileWritePaths(db)),
      ...(await probeProfileCreation(db)),
      ...(await probeOnboardingAnswers(db)),
      ...(await probeGardenCreation(db)),
      ...(await probeAddPlanting(db)),
      ...(await probeGardenIdentities(db)),
      ...(await probeGardenReadBack(db)),
      ...(await probeSecondSpace(db)),
      ...(await probeAddSpace(db)),
      ...(await probeGardenEdits(db)),
      ...(await probeSupplyMarks(db)),
      ...(await probeJobsDone(db)),
      ...(await probeMovingAPlant(db)),
      ...(await probeResting(db)),
      ...(await probeSpaceSettings(db)),
      ...(await probeWhatWasDoneOnTheDay(db)),
      ...(await probeShadeStanding(db)),
      ...(await probeIsItFinished(db)),
      ...(await probeGardenNaming(db)),
      ...(await probePlantingSown(db)),
      ...(await probePlantingCover(db)),
      ...(await probePlantingStage(db)),
      ...(await probePushDevices(db)),
      ...(await probeDigestPreference(db)),
      ...(await probeNotificationPreferences(db)),
      ...(await probeTimeBudget(db)),
      ...(await probeTimeInvestment(db)),
      ...(await probeUnitPreferences(db)),
      ...(await probeNotifications(db)),
      ...(await probeWeatherRows(db)),
      ...(await probeAgentRuns(db)),
      ...(await probeTakingThingsOut(db)),
      ...(await probePurgeWithAgentRuns(db)),
    ];

    // Both readings are taken here rather than after the last probe, because
    // that probe purges the seeded gardener's account and `purge_profile`
    // really does delete everything under it: the task, its window and its
    // append-only status log go with the profile, which is the whole claim
    // the probe makes. A reading taken afterwards would report an empty
    // history rather than the one every probe above wrote.
    const windowStates = await readWindowStates(db);
    const statusEvents = await readStatusEvents(db);

    return {
      serverVersion: versionRow.rows[0]?.version ?? 'unknown',
      // Last, because it takes the seeded gardener's whole account with it.
      probes: [...results, ...(await probeAccountDeletion(db))],
      windowStates,
      statusEvents,
    };
  } finally {
    await db.close();
  }
}

/** Width of the probe name column, so `expected=` lines up down the report. */
const PROBE_NAME_COLUMN = 65;

/** Width of the status and state columns in the window-state table. */
const WINDOW_COLUMN_WIDTHS = { status: 11, state: 11, lastDay: 13 } as const;

/** Width of the status and actor columns in the status-event table. */
const EVENT_COLUMN_WIDTHS = { status: 11, actor: 14 } as const;

/**
 * Renders a probe report as the text the command prints.
 *
 * Every probe prints whether it passed, what it expected, what happened, and
 * the database's own words when it refused. A probe that says only "failed"
 * would send the next person back to the SQL to work out what it was checking.
 *
 * @param report - What one probe run produced.
 * @returns The report as printable lines.
 */
export function formatProbeReport(report: ProbeReport): string {
  const lines: string[] = [report.serverVersion, ''];

  for (const result of report.probes) {
    const verdict = result.passed ? 'PASS' : 'FAIL';
    lines.push(
      `${verdict}  ${result.name.padEnd(PROBE_NAME_COLUMN, ' ')}expected=${result.expected.padEnd(9, ' ')}actual=${result.actual}`,
    );
    if (result.message !== null) lines.push(`      -> ${result.message}`);
  }

  const passed = report.probes.filter((result) => result.passed).length;
  lines.push('');
  lines.push(`${String(passed)}/${String(report.probes.length)} probes matched the design.`);

  lines.push('');
  lines.push('task_window_state at four supplied clock values:');
  lines.push(
    `  ${'status'.padEnd(WINDOW_COLUMN_WIDTHS.status, ' ')}${'before'.padEnd(WINDOW_COLUMN_WIDTHS.state, ' ')}${'inside'.padEnd(WINDOW_COLUMN_WIDTHS.state, ' ')}${'last 24h'.padEnd(WINDOW_COLUMN_WIDTHS.lastDay, ' ')}past`,
  );
  for (const row of report.windowStates) {
    lines.push(
      `  ${row.status.padEnd(WINDOW_COLUMN_WIDTHS.status, ' ')}${row.before.padEnd(WINDOW_COLUMN_WIDTHS.state, ' ')}${row.inside.padEnd(WINDOW_COLUMN_WIDTHS.state, ' ')}${row.lastDay.padEnd(WINDOW_COLUMN_WIDTHS.lastDay, ' ')}${row.past}`,
    );
  }

  lines.push('');
  lines.push('status events for the completed task:');
  for (const event of report.statusEvents) {
    const actor = `actor=${event.actor}`;
    lines.push(
      `  ${event.toStatus.padEnd(EVENT_COLUMN_WIDTHS.status, ' ')}${actor.padEnd(EVENT_COLUMN_WIDTHS.actor, ' ')}backdated=${String(event.backdatedHours)}h reason=${event.reason ?? '-'}`,
    );
  }

  return lines.join('\n');
}
