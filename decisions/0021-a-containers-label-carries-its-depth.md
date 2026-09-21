# 0021 — A container's label carries its depth

`decisions/0020` recommends one container per depth group and wrote each one's label as its count
phrase alone, so two groups that are both `container` with one crop each are both called
`one container`. `unmistakableContainers` in `apps/app/src/garden/link-space.ts` fingerprints a held
container by kind and label and drops any fingerprint it meets twice, so after a device loses its
identities that space links with neither container named and every planting write for it is refused.
A radish and a cherry tomato indoors is that shape, and that is an ordinary garden rather than a
corner case.

The label now carries the depth: `one 15 cm container`, `three 25 cm plots`. The groups are depth
bands, so the depth is what tells them apart, and two recommended containers in one space can no
longer be named the same thing. The fingerprint separates on its own and nothing in `link-space.ts`
changes.

## Why not widen the fingerprint

Tried in #529 and taken back out. The depth and the count are both edited on the device without the
account hearing, and neither carries the remembered account value that protects a label through a
rename. A print built from them drifts, and a drifted print is worse than a repeated one: a wrong
match writes plantings into the wrong container, where a dropped match only refuses. Making the
labels distinct puts the difference in the one field the account already tracks through a rename.

## The figure is the one the container is held to be

The depth in the label is `depth_cm`, which is `figureOf` the chosen band — the middle of a bounded
band and the floor of an open one. It is the figure every depth check already reads, so the label
states the depth the app holds rather than a second number beside it. Within a unit system the five
bands give five distinct figures: 5, 15, 25, 45 and 60 cm, and 2, 6, 10, 18 and 24 in.

## It fits the name ceiling

`NAME_MAX_CHARS` is 28 and `trellis_name_ceiling()` states the same figure, and
`supabase/migrations/0061_a_name_a_caption_can_hold.sql` rests on nothing the product inserts being
over it. The longest label this wording can produce is **`three 15 cm containers`, twenty-two
characters** — six under the ceiling. That is the maximum over both unit systems, all five depth
bands, both container kinds and every count, because the count word is longest at three, seven and
eight and a numeral only reaches five characters past ten thousand.

The word order is what buys the room. `two containers, 25 cm deep` would be twenty-six at worst and
would read as a parenthetical inside the sowing templates, which already say "about {sow_depth}
deep" in the same sentence. `two 25 cm containers` reads straight through them.

## What it does not fix

Two groups a gardener has edited to the same depth still collide, and so does the same kind and
count written twice by the add-container flow. That flow does hold a depth where it names a
container: `containerFrom` in `apps/app/src/garden/add-container.ts` returns null without a depth
band and reads `figureOf` that band for `depth_cm` two lines on, so the same wording could be
carried there. It is not, because the collision there is older than this change and #529 scopes
this one to the setting-up wizard: carrying the depth into `add_container` changes a sentence a
gardener already reads and is its own change. Until it is made, a space can hold a container the
wizard named `one 15 cm container` beside one added afterwards and named `one container`.

The whole answer to both is still a container identity the account and the device can both hold,
which is a schema question.

## A label is a name, not a derivation

A container's label is written once, when the container is written, and never re-derived. It does
not follow a later change to the unit system, to the count, or to the depth. Switch length system
and the label still reads `one 15 cm container` above a Depth row re-rendered as `6 in`; answer the
Depth row again at 30 cm to 60 cm and it still reads `one 15 cm container` above `45 cm`; add a
container to the count and it still says `one`. The count already behaved this way — editing a
quantity has never rewritten `one container` — so carrying the depth adds a second stale field to a
name that already had one. No advice moves with it: every check reads `depth_cm` and none reads the
label.

The label is not rewritten on an edit because it is the gardener's to change. A rename is
remembered on the account and read back through `accountNameFor` in
`apps/app/src/model/identities.ts`, so re-deriving the label whenever a size or a count changes
would overwrite a name they chose.

## What this rules out

The label as a pure count phrase. `spaceLabelFor` still writes one for a space's name and for
`add_container`, but the container a setting-up flow writes is named by
`containerAtDepthPhrase` in `apps/app/src/garden/onboarding-copy.ts` and always carries a depth.
