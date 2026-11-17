# 0121 — A signed-out caller holds only the stored climate read

Supabase's default privileges grant `anon` every privilege on every table, sequence and function
the migrations create in `public`, and Postgres grants EXECUTE on every new function to `PUBLIC`,
which `anon` is part of. Row level security and the "needs a signed-in caller" guard in each write
function kept `anon` away from every row, but the grants stood: `anon` could reach
`create_garden`, the other garden writes and the hardening write, and held INSERT, UPDATE, DELETE
and TRUNCATE on `climate_cells` and every other table.

## What was chosen

`anon` holds EXECUTE on `read_climate_cell` and nothing else in `public`. That is the one database
call a phone makes before sign-in, in `apps/app/src/season/read-stored-cell.ts`. Sign-in itself
goes to Supabase Auth, and `ensure_profile` runs after it with the session, as `authenticated`.

New objects follow the same rule. The default privileges no longer grant `anon` a new table,
sequence or function in `public`, and a new function no longer grants EXECUTE to `PUBLIC`.
`authenticated` and `service_role` still get a new object from the platform's default privileges,
so a new function reaches `anon` or `trellis_app` only through a grant that names the role.

Twelve functions still held the `PUBLIC` grant: `current_profile_id`, the `trellis_*` and
`task_window_state` helpers, and the trigger functions. Each is now granted to `authenticated`,
`service_role` and `trellis_app` by name instead. Every role but `anon` holds exactly what it held
before.

A REVOKE run as `postgres` takes back only grants `postgres` made. An object in `public` the
platform created, such as `rls_auto_enable()`, keeps its grants, and the revoke skips it with a
warning rather than failing.

## Checking it

Run these with the publishable key against a project that holds the migration. `CELL_KEY` is the
`cell_key` of a stored row.

```
URL=${SUPABASE_URL:-http://127.0.0.1:54321}
KEY=$SUPABASE_PUBLISHABLE_KEY

curl -s "$URL/rest/v1/rpc/read_climate_cell" \
  -H "apikey: $KEY" -H "Content-Type: application/json" \
  -d "{\"p_cell_key\": \"$CELL_KEY\"}"

curl -s "$URL/rest/v1/rpc/create_garden" \
  -H "apikey: $KEY" -H "Content-Type: application/json" -d '{"p_garden": {}}'

curl -s "$URL/rest/v1/climate_cells?select=cell_key&limit=1" -H "apikey: $KEY"
```

The first returns the one row. The second and third return code `42501`, permission denied.

## What this rules out

A signed-out path that works without its own `GRANT ... TO anon`, and a new function that any role
reaches through `PUBLIC`.
