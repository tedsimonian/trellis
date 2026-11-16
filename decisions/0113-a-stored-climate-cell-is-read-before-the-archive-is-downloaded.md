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

## What this rules out

Reading `climate_cells` as a table before sign-in, and storing a guarded cell to make the read
simpler.

## What this leaves open

A row stored before `warm_nights_doy` existed can hold null where a fresh derivation would hold a
day. The phone plans against it as it already does after sign-in.
