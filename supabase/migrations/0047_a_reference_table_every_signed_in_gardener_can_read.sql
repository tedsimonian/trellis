-- The six reference tables, made readable again by the role that is granted them.
--
-- `0006_grants_and_rls.sql` states a rule about two kinds of table. A table a
-- person owns gets row level security and a policy that scopes it to them. A
-- reference table gets neither, because it belongs to nobody: it is granted with
-- a plain `GRANT SELECT` and read whole by every role that holds the grant.
-- Six tables are of the second kind, and they are the crop catalogue and the
-- measured climate: `climate_cells`, `crops`, `crop_stages`, `crop_problems`,
-- `crop_greenhouse_targets` and `crop_sources`.
--
-- The hosted databases have never held that second half. Supabase installs an
-- event trigger of its own, `ensure_rls`, which runs `public.rls_auto_enable()`
-- on every `CREATE TABLE` in `public` and switches row level security on for it.
-- No migration in this repository mentions it and no recorded migration
-- statement contains it; `docs/hosted-schema-drift.md` already names it as the
-- fiftieth function on the project that nothing here wrote. So on every hosted
-- project these six have had row level security on since the moment they were
-- created, with no policy of any kind behind it, and a table in that state
-- answers every reader with nothing.
--
-- ---------------------------------------------------------------------------
-- What that cost, and why nothing reported it.
-- ---------------------------------------------------------------------------
--
-- A signed-in gardener on a handset that has never seen their garden reads it
-- back out of the account. `restoreGarden` in `apps/app/src/garden/restore.ts`
-- makes four reads, and two of them land on this:
--
--   `readCell` asks `climate_cells` for the cell the garden's place names, and
--   gets HTTP 200, zero rows and no error. `onlyCell` finds nothing, throws
--   "the place this garden sits in names no climate cell", and the one `catch`
--   turns that into `out-of-reach`. The gardener is told their garden could not
--   be reached and offered a retry that re-runs the identical read for ever.
--
--   `readSpaces` embeds `crops!inner(slug)`, and PostgREST drops a planting
--   whose embedded crop row is not visible. So even with the cell readable, the
--   garden comes back with every plant missing.
--
-- Nothing refused anything, which is why nothing said anything. A read blocked
-- by row level security is not an error: it is a successful read of an empty
-- set, and it is indistinguishable at the client from a table with nothing in
-- it. `pnpm db:verify` did not catch it because it applies these migrations to
-- an in-process PostgreSQL where the platform trigger does not exist, and
-- `pnpm db:drift` did not catch it because it reports only what a project
-- *lacks* and row level security switched on is something a project holds in
-- addition. Both are addressed alongside this migration.
--
-- ---------------------------------------------------------------------------
-- What was measured.
-- ---------------------------------------------------------------------------
--
-- Against `eqexvbkgkutxjahrywve` on 1 September 2026, in a transaction with
-- `set local role authenticated` and `request.jwt.claims` carrying the
-- captain's own user id, which is the shape `0045`'s own note describes. All
-- six answered `relrowsecurity = true` with nought policies, and all six were
-- visible to that role as nought rows. As the owner the same six hold 1, 35,
-- 205, 119, 7 and 809 rows, in the order they are listed above. The same
-- reading over HTTP with the publishable key: status 200, rows 0, error null.
--
-- ---------------------------------------------------------------------------
-- Why a policy rather than switching row level security off.
-- ---------------------------------------------------------------------------
--
-- `ALTER TABLE ... DISABLE ROW LEVEL SECURITY` would restore what `0006` says
-- literally, and the platform trigger fires on `CREATE TABLE` alone so it would
-- not undo it. Its cost is that the Supabase dashboard then flags all six as
-- unprotected, and the next person to act on that warning re-breaks the app in
-- exactly the silence described above.
--
-- A policy says the same thing in SQL instead. It survives row level security
-- being switched on again by anything at all, it cannot be undone by somebody
-- tidying a warning, and it makes the intent assertable rather than implicit,
-- which is what `probeInertGrants` in `packages/db/src/probes.ts` now asserts.
--
-- ---------------------------------------------------------------------------
-- Why it names two roles rather than reading `USING (true)` for everybody.
-- ---------------------------------------------------------------------------
--
-- A policy with no `TO` clause applies to `PUBLIC`, which is every role there
-- is, `anon` among them. `0006` grants these six to exactly two roles, the
-- signed-in client and the engine's own, and on a hosted project `anon`
-- separately holds `SELECT` on all thirty tables through a Supabase default
-- privilege this repository never wrote. So a `PUBLIC` policy would not restore
-- what `0006` states; it would turn a platform-granted privilege nobody here
-- intended into real, reachable data access, and it would settle in passing a
-- question `docs/hosted-schema-drift.md` records as the captain's own.
--
-- Naming the two roles restores the grant and nothing beside it. `anon` stays
-- where it is today, refused by the absence of a policy that applies to it.
-- `service_role` is unaffected either way, because it is `BYPASSRLS`.
--
-- ---------------------------------------------------------------------------
-- The breadth on `climate_cells` is inherited rather than chosen.
-- ---------------------------------------------------------------------------
--
-- The other axis of a policy is what it lets through, and on this one table
-- `USING (true)` is worth saying something about, because `climate_cells` is a
-- derived cache rather than a catalogue: a row exists in it only because some
-- gardener created a garden at that rounded coordinate. So every signed-in
-- gardener reading every row of it is a real property of the policy below, and
-- it is written down here so that it is not read as having been reasoned to be
-- correct on the merits. It is inherited from what `0006_grants_and_rls.sql`
-- already states about these six rather than judged afresh for this one.
--
-- What `USING (true)` matches is what `0006` intended, and it is what these
-- migrations really produce on any Postgres the platform's event trigger has
-- never touched, which is the in-process database `pnpm db:verify` builds out
-- of these files: a reference table with no row level security on it and a
-- plain grant, read whole by every role that holds the grant.
--
-- On a hosted project it has never been like that, and nothing here should be
-- read as saying it was. The trigger fires on `CREATE TABLE`, so there has
-- never been a moment on one of those projects when that grant reached a single
-- row, which is what the opening of this file measures. So the policy below
-- makes every row of `climate_cells` readable by a signed-in gardener there for
-- the first time. That is the repair and not a widening somebody chose: the
-- same is true of all six tables, and making them readable is the entire point
-- of this migration.
--
-- Whether `climate_cells` in particular should be narrower than the other five,
-- scoped to the cells a gardener's own `locations` rows name, is a live
-- question, and it is filed separately as its own captain decision rather than
-- being settled in passing here. This correction makes it more live rather than
-- less, because those rows really are reachable from today where they were not
-- yesterday.
--
-- ---------------------------------------------------------------------------
-- Why row level security is switched on here as well.
-- ---------------------------------------------------------------------------
--
-- On a hosted project this is a no-op: it has been on since each table was
-- created. It is written because of the other database, the in-process one
-- `pnpm db:verify` and `pnpm db:drift` both build out of these files. Leaving
-- it off there would leave a fresh database in a configuration that exists
-- nowhere the product runs, with six policies in it that never apply, and the
-- probes would go on testing a database that does not resemble the hosted one
-- in the one respect this whole migration is about. Switching it on makes the
-- two agree, so the policy below is the thing being exercised in both.
--
-- The write path is untouched. These are `SELECT` policies, the tables are
-- written by `service_role` and by `SECURITY DEFINER` functions owned by the
-- table owner, both of which pass row level security by, and `0045`'s revoke of
-- INSERT, UPDATE and DELETE from the signed-in role stands.

ALTER TABLE climate_cells           ENABLE ROW LEVEL SECURITY;
ALTER TABLE crops                   ENABLE ROW LEVEL SECURITY;
ALTER TABLE crop_stages             ENABLE ROW LEVEL SECURITY;
ALTER TABLE crop_problems           ENABLE ROW LEVEL SECURITY;
ALTER TABLE crop_greenhouse_targets ENABLE ROW LEVEL SECURITY;
ALTER TABLE crop_sources            ENABLE ROW LEVEL SECURITY;

CREATE POLICY climate_cells_reference_read ON climate_cells
  FOR SELECT TO authenticated, trellis_app USING (true);

CREATE POLICY crops_reference_read ON crops
  FOR SELECT TO authenticated, trellis_app USING (true);

CREATE POLICY crop_stages_reference_read ON crop_stages
  FOR SELECT TO authenticated, trellis_app USING (true);

CREATE POLICY crop_problems_reference_read ON crop_problems
  FOR SELECT TO authenticated, trellis_app USING (true);

CREATE POLICY crop_greenhouse_targets_reference_read ON crop_greenhouse_targets
  FOR SELECT TO authenticated, trellis_app USING (true);

CREATE POLICY crop_sources_reference_read ON crop_sources
  FOR SELECT TO authenticated, trellis_app USING (true);
