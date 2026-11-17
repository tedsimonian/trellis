# @trellis/db

Turns a garden between the shape the domain states and the shape the tables hold.
It holds no connection and no schema of its own: the schema is `supabase/migrations/`
at the repository root, its types are generated from the hosted project, and the client
belongs to the caller. `apps/app`, `apps/engine`, `tools/dev-garden` and `tools/crop-publish` read it.

## What it does

Five entry points, and no root one. There is no command.

| Import                      | What it takes back                                                           |
| --------------------------- | ---------------------------------------------------------------------------- |
| `@trellis/db/database`      | The `Database` type every Supabase client is created with                    |
| `@trellis/db/garden-write`  | A garden as columns to write                                                 |
| `@trellis/db/garden-read`   | The columns to select, and the domain record a selected row turns into       |
| `@trellis/db/postgrest`     | A PostgREST response, or a thrown error naming the table that answered       |
| `@trellis/db/row-agreement` | `RowAgreeing`, which fails typecheck when a row schema drifts from its table |

Going out, `newGarden(input)` returns a `NewGarden`: the climate cell, the location, the space, its
greenhouse or `null`, and the containers and plantings, each already carrying the key the caller
gave it. `newSpace(input)` is the same without the cell and the location, and `newPlanting(input)`
is one planting in a space that exists. The `*Columns` functions build one row apiece.

Coming back, the `STORED_*_COLUMNS` exports in `packages/db/src/garden-read.ts` are the selects, the
`stored*RowSchema` exports parse what they return, and `gardenSpaceFrom(space, greenhouse, readings)`
and `climateCellFrom(row)` turn what they parsed into a `GardenSpace` and a `ClimateCell`.

`send(table, request)` builds the request, runs it, retries while the error code comes back empty,
and throws naming the table when an error is left.

## Contributing

A migration that reaches the hosted project is followed by `pnpm db:types`, which rewrites
`packages/db/src/generated/database.types.ts` (`tools/db-types/README.md`). A function argument
that accepts null is added to `packages/db/src/database.ts`.

A column added to a migration is added to the interface and the function beside it in
`packages/db/src/garden-write.ts`, and to the matching `STORED_*_COLUMNS` and `stored*RowSchema`
in `packages/db/src/garden-read.ts` as well when it is read back.

## Applying the migrations

Run these from the repository root, with the Supabase CLI at 2.115.0 or later.
`.env` holds `SUPABASE_PROJECT_REF` and `SUPABASE_DB_PASSWORD`, the database password
from the Supabase dashboard under Project Settings, Database.

1. Export `SUPABASE_DB_PASSWORD` into the shell rather than passing `--password`.
2. Link the machine to the project, once per machine:

   ```
   supabase link --project-ref $SUPABASE_PROJECT_REF
   ```

   This writes only under `supabase/.temp`, which is not committed.

3. Ask what would be applied, which applies nothing:

   ```
   supabase db push --dry-run
   ```

4. Apply every migration the project lacks, in version order:

   ```
   supabase db push
   ```

   `db push` refuses a project that holds versions the repository does not, and it
   records a migration only after every statement in it has succeeded.

5. Read the ledger, which says which versions the repository and the project each hold:

   ```
   supabase migration list --linked
   ```

An applied migration is never edited, comment or SQL, and a file move leaves it alone:
`decisions/0082`. The one exception is `0001_enums.sql`, which the
generator rewrites in place; its new labels reach an already migrated project through
the numbered `_enum_catchup.sql` migrations beside it, which are written once and never
rewritten.

## Writing a migration

A new migration opens with one line saying what it changes. Where a decision record
covers it, the next line is `-- decisions/00NN`. Anything longer belongs in that record,
not in the file. `pnpm generate:check` fails a migration numbered above `0092` that breaks this,
or that names a source file.

```
-- Adds the sun_hours column to spaces.
-- decisions/0031
```

The generated `_enum_catchup.sql` migrations open with three lines of their own and point
at `tools/codegen/README.md` for what a catch-up is, and the check does not read them.
Applied migrations keep the headers they have.

## Checking a hosted project for drift

1. Compare the ledgers:

   ```
   supabase migration list --linked
   ```

   A version the project lacks is not drift. Apply it with the procedure above.

2. Where the ledger is level but the schema is still in doubt, compare the schemas:

   ```
   supabase db diff --linked
   ```

   This needs Docker, and it is documented as unreliable on `security_invoker` views.
   `task_view` is one: `supabase/migrations/0048_a_view_obeys_the_policies_under_it.sql`
   sets `security_invoker` on it, so check a difference reported there by hand.

3. Read what it reports against the two entries below before calling any of it drift.
   A hosted project holds a great deal these migrations never wrote, and both of these
   are the platform's own rather than a difference to close:

   - **Row level security is on for tables no migration enables it for.** Supabase
     installs an event trigger, `ensure_rls`, which runs `public.rls_auto_enable()` on
     every `CREATE TABLE` in `public` and switches row level security on for it. No
     migration in this repository creates that trigger or that function.
   - **`authenticated` and `service_role` hold privileges no migration grants
     them.** Supabase's default privileges grant those roles on every table,
     sequence and function created in `public`. Two migrations take part of that back.
     `supabase/migrations/0045_a_client_writes_through_a_function_and_never_a_table.sql`
     revokes `INSERT`, `UPDATE` and `DELETE` on all tables in `public` from
     `authenticated`, and alters the default privileges so the next table created does
     not hand them back.
     `supabase/migrations/0105_a_signed_out_caller_holds_only_the_climate_read.sql`
     leaves `anon` only EXECUTE on `read_climate_cell`, and alters the default
     privileges so a new object does not reach `anon`. An object the platform created
     in `public`, such as `rls_auto_enable()`, keeps its grants to `anon`. The rest of
     what the platform gave still stands on a hosted project.
