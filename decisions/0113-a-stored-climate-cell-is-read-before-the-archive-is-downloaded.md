# 0113 — A stored climate cell is read before the archive is downloaded

Picked on audit round 7, item W5. A first lookup downloaded the thirty-year archive, about 249 KB
and 8.8 s cold, for a town that other gardeners had already looked up.

## What was chosen

The phone asks `read_climate_cell` for the place's `cell_key` before it downloads anything. A row
that comes back is used as the measured cell. No row, an error, or a read that runs past its
timeout means the phone derives the cell from the archive as before.

The function is granted to `anon` and `authenticated`. It returns the one row whose key is given,
so a caller can look a place up and cannot list the table. `climate_cells` itself stays closed to
`anon`.

The store only holds cells that were never guarded, and the phone still runs the cell through
`guardFrostDates` when it plans, so `decisions/0105` and the guard are unchanged.

## Checking it

Run these with the publishable key, which is the key a phone holds before sign-in.
`SUPABASE_URL` defaults to a local Supabase; set it to the hosted URL only on purpose. `CELL_KEY`
is the `cell_key` of a row already stored.

```
URL=${SUPABASE_URL:-http://127.0.0.1:54321}
KEY=$SUPABASE_PUBLISHABLE_KEY

curl -s "$URL/rest/v1/rpc/read_climate_cell" \
  -H "apikey: $KEY" -H "Content-Type: application/json" \
  -d "{\"p_cell_key\": \"$CELL_KEY\"}"

curl -s "$URL/rest/v1/climate_cells?select=cell_key&limit=1" -H "apikey: $KEY"
```

The first returns the one row. The second must return no row: `[]` under row level security, or a
permission error where the grant is gone.

## What this rules out

Reading `climate_cells` as a table before sign-in, and storing a guarded cell to make the read
simpler.

## What this leaves open

A row stored before `warm_nights_doy` existed can hold null where a fresh derivation would hold a
day. The phone plans against it as it already does after sign-in.
