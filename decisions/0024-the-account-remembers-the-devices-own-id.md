# 0024 — The account remembers the device's own id

A device can hold its garden and lose its ledger of server ids, because `SEASON_KEY` and
`GARDEN_IDENTITIES_KEY` are versioned apart. It then finds its rows again by description: a space by
name, exposure, placement and climate cell, a container by kind and label. Two spaces alike stop
catch-up, and two containers alike are both dropped. Issue #545 decided the fix. This record is it
built.

## What is stored

`garden_spaces.device_id` and `containers.device_id`, both nullable text. They hold the id the
device called the row by when it wrote it. `add_space` already required that id of every container
as `key` and threw it away; it now stores it. The space's own id is sent as `key` inside `space`,
and `add_container` takes a `key` too. `create_garden` passes its space through to `add_space`, so
it stores the same without changing.

Nothing new is minted. The device already holds these ids, and it is the only party that still
holds them after the ledger is lost.

## How a row is found

Exactly first. A held row answers to a device id when its `device_id` is that id, or when its own
`id` is: a garden restored onto a phone takes the server ids as its own, so there the two are the
same.

By description second, and only for what nothing matched exactly. A container claimed exactly is
taken out of the pool before the fingerprints are counted, so it cannot also answer to a
description. A device id that two rows both carry answers to neither and falls through to the
description.

Catch-up skips a space when the phone holds another one described the same way. A space that one
held row answers to exactly is tried anyway, because nothing is being guessed.

## What this does not change

`unmistakableContainers` still drops a fingerprint it meets twice rather than choosing between the
two. `decisions/0021` has why, and it holds for the fallback.

The fingerprint stays for good. Two phones that each set up a garden offline have different device
ids for the same bed, and only the description can match those.

## What this rules out

A backfill. Rows written before the columns hold a null, and a null means exactly that. It is never
read as "unknown, so guess": such a row is found by its description, as every row was before.

A unique constraint on either column. A device id is only unique on the device that made it.
