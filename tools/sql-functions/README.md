# @trellis/sql-functions

Builds `supabase/FUNCTIONS.md`, the index of the database functions, from the migrations.

## What it does

`pnpm generate` writes `supabase/FUNCTIONS.md`. `pnpm generate:check` runs
`sql-functions check` and fails when the file no longer matches the migrations.

A migration redefines a function rather than editing it, so the live body of `add_space` is in
the last migration that creates it. The index has one row per function the database still holds:
its name, the migration with its live body, and how many migrations created it. Overloads are
told apart by their input argument types, so each live overload gets its own row. A function a
later migration drops is left out, and a drop with no argument list drops every overload.

## Contributing

`src/functions.ts` reads `CREATE FUNCTION`, `CREATE OR REPLACE FUNCTION` and `DROP FUNCTION`
statements out of the migrations in file order and builds the index. `src/run.ts` finds the
migrations and runs the write-or-check command from `@trellis/artefacts`. Add a migration that
touches a function, then `pnpm generate`.
