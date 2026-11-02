# @trellis/db-types

Writes the TypeScript shape of the hosted database's `public` schema, so every Supabase client
in the repository knows its tables, columns, enums and functions at compile time.

## What it does

`pnpm db:types` runs `supabase gen types typescript` against the project named by
`SUPABASE_PROJECT_REF`, in the environment or in the repository `.env`, and writes
`packages/db/src/generated/database.types.ts`. It only reads the schema. The Supabase CLI must be
logged in (`supabase login`) or hold `SUPABASE_ACCESS_TOKEN`.

`@trellis/db/database` wraps that file as `Database`, the type each `createClient<Database>()` takes.

## Contributing

Run `pnpm db:types` after each migration reaches the hosted project, and commit the result.
The gate cannot tell when the file is stale, because it can only be read from the project.

The generator types every function argument as non-null. `packages/db/src/database.ts` lists the
arguments that accept null, and `pnpm typecheck` names a call that passes null to one it does not list.
