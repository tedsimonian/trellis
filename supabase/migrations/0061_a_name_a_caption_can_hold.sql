-- A ceiling on what a gardener calls the thing the plants are in.
--
-- `0025_what_a_gardener_calls_a_bed.sql` wrote `set_container_label` and said
-- outright that the cap was not there, because the only cap that existed then
-- was twenty-eight characters derived from a container caption at `bodyMedium`
-- on the narrowest screen the design system drew. That budget is gone, and what
-- replaced it is nothing: `containers.label` is plain `text`, the function
-- checks only that the label is not blank, and the field's own `maxLength` is a
-- convenience on one screen rather than a guarantee. A label of a megabyte is a
-- label this schema accepts today.
--
-- ---------------------------------------------------------------------------
-- Sixty, and why.
-- ---------------------------------------------------------------------------
--
-- Sixty characters is where a name stops being a name. It is more than twice
-- the longest phrase the product itself ever derives -- `spaceLabelFor` builds
-- "twelve plastic containers" at twenty-five -- and it is comfortably past any
-- name a gardener has written, while still being a caption rather than a
-- sentence. It is not a render budget and it is not derived from one: the type
-- scale may move, and this figure should not move with it. It is the point past
-- which the column is holding prose that belongs somewhere else.
--
-- The figure is stated twice, here and as `NAME_MAX_CHARS` in the handset's
-- `packages/domain/src/constants.ts`. Two statements, because they answer two
-- different questions: this one is the guarantee, and that one is the sentence
-- a gardener reads before they ever reach this one. `pnpm generate:check` reads
-- every `char_length(...)` ceiling declared here back and fails when one of them
-- and the constant disagree, so the two are stated twice and checked once.
--
-- ---------------------------------------------------------------------------
-- NOT VALID, and why that is the whole point.
-- ---------------------------------------------------------------------------
--
-- A constraint added `NOT VALID` is enforced on every INSERT and UPDATE from
-- this statement onward and is never checked against the rows already there.
-- That is exactly the behaviour this needs. Some gardener's container carries a
-- label longer than sixty characters right now, written when nothing refused
-- it, and the read that gives a garden back must keep giving it back: a
-- constraint that refused it would not refuse one field, it would refuse the
-- garden, and the same reading runs in the engine. The bound is a promise about
-- what is written next, not a verdict on what is written.
--
-- It is left `NOT VALID` permanently rather than validated later. Validating it
-- would be a second decision about somebody else's stored name, and nothing
-- here is owed that decision.
--
-- Adding a `NOT VALID` constraint takes a brief lock to write the catalogue row
-- and scans no rows, so this costs the same on a full table as on an empty one.
-- https://www.postgresql.org/docs/current/sql-altertable.html
--
-- ---------------------------------------------------------------------------
-- Both columns, one ceiling.
-- ---------------------------------------------------------------------------
--
-- `garden_spaces.name` had the same gap, and the setting-up flow's own name
-- field -- the one write path that reaches it and capped nothing at all -- is
-- being capped at sixty in this same change, so no name a gardener types and no
-- name the product derives can arrive over sixty. A space and the thing
-- standing in it are named by the same gesture and read in the same places, so
-- one figure for both is the honest answer.
--
-- Its constraint is `NOT VALID` for the reason a label's is: some garden is
-- called something longer than sixty characters today, written when nothing
-- refused it, and the read that gives that garden back must keep giving it back.
--
-- ---------------------------------------------------------------------------
-- What this deliberately does not do.
-- ---------------------------------------------------------------------------
--
-- It does not replace `set_container_label`. The function's job is to say
-- whether the caller owns the row and whether the name is blank; the length is
-- the column's own business, and stating the figure inside the function as well
-- would be a third place for it to drift.

ALTER TABLE containers
  ADD CONSTRAINT containers_label_is_a_name CHECK (char_length(label) <= 60) NOT VALID;

COMMENT ON CONSTRAINT containers_label_is_a_name ON containers IS
  'Sixty characters is where a name stops being a name. Left NOT VALID on purpose: a label already stored longer than this is still read back, because refusing it would refuse the whole garden rather than the one field.';

ALTER TABLE garden_spaces
  ADD CONSTRAINT garden_spaces_name_is_a_name CHECK (char_length(name) <= 60) NOT VALID;

COMMENT ON CONSTRAINT garden_spaces_name_is_a_name ON garden_spaces IS
  'Sixty characters is where a name stops being a name, the same figure a container label takes. Left NOT VALID on purpose: a name already stored longer than this is still read back, because refusing it would refuse the whole garden rather than the one field.';
