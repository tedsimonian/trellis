# 0020 — The container is recommended from the plants

`decisions/0017` moved the container questions after the plants and left the questions themselves
untouched: five screens, answered from scratch, reading nothing the gardener had just picked. This
builds the recommendation issue #524 decided. The container step is now one screen carrying one card
per group of picks, each card filled in and every part of it editable.

## The picks are grouped by depth, not sized to the deepest

Each pick's `container_depth_min_cm` is read to the shallowest depth band that suffices, and the
picks sharing a band share a container. Radishes ask for a band that holds ten centimetres and
tomatoes for one that holds forty, so two cards is the normal case. One container sized to the
deepest crop would waste compost on the shallow ones, and a gardener can see that.

The band is the group's identity, so an edit to a card survives a change to the picks in it. The
edits are stored on their own, keyed by the band, and the recommendation is derived from the picks
every time it is read. Nothing stores a recommendation, so nothing goes stale.

## What is recommended, and what is only asked

Recommended: the kind, the depth and the count. The kind is the first kind the exposure offers that
every crop in the group accepts, which prefers a container, because a container is possible anywhere
and ground is not. The depth is the band the group was formed from. The count is one container per
crop in the group, capped by the plan's container allowance.

Asked and never invented: the material, and a plot's length, width and whether it is filled
already. The app knows nothing that would let it answer any of them, and invariant 10 says absent is
not a default. The material may stay unsaid; the three plot answers are required before Next,
because `already_filled` is what decides whether a gardener is told to buy mix, which is what #533
restored when it collapsed the kinds.

A crop with no stated depth joins the shallowest group, since any depth suits it. Where every pick
is one of those, the card arrives with no depth and the gardener states it.

Never a product to buy. The app knows nothing about anyone's shops, budget or shed.

## The two container checks now run, and say so

`container_kind` and `rooting_depth` could not be asked before a container existed. They can now, so
the same screen lists every pick that struggles against the container beside it on those two, with a
way back to the plants. Nothing else is listed there: the other checks were answered on the plants
screen, and a crop the gardener overruled there would otherwise come back under advice that cannot
fix it. Most of the time the list is empty, because the recommendation came from those very picks.
It fills when a gardener edits the card, or when a crop the catalogue only grows in the ground is
picked for a windowsill.

`growing_medium` is the third check a container could answer, and it still cannot be asked. Nothing
in the wizard asks what the container is filled with: `material` is what the pot is made of rather
than what is in it. The check reads not said, and the question is left open.

The crop list itself is still drawn against no container. Judging a pick by a container recommended
from that same pick is circular, and `decisions/0017` wanted the narrowing to stop where the four
checks that need only place and exposure stop. `shortlistFrom` in
`apps/app/src/garden/facts.ts` passes no container for that reason; `spaceFrom` passes the real ones,
so what is written still reads them.

## The label is not an identity, so the fingerprint stopped reading it alone

A container's label is its count phrase, the same string the add-container flow writes, so two
containers of the same kind and count in one space are called the same thing. That is the ordinary
shape of a space now: one container per depth group, and two groups each holding one crop are both
`one container`. `unmistakableContainers` in `apps/app/src/garden/link-space.ts` drops any
fingerprint it meets twice, so a space linked again — a reinstall, a second device, a write whose
identity was never remembered — matched neither of the pair, and `sendEach` refused every planting in
the space with nothing said to the gardener.

A label is a name, so it is not asked to carry an identity. The fingerprint reads the kind, the
label, the depth and the count, and `apps/app/src/garden/post-planting.ts` carries those columns
back. Two depth groups always differ in depth, because the depth is what grouped them, so the pair
setting up produces is no longer a tie at all. The depth is compared to one decimal place: the column
is a Postgres `real` and the figure comes back near rather than equal.

What stays ambiguous is two containers a gardener has genuinely made the same — same kind, same
label, same depth, same count — which the add-container flow could already produce and which the
repository still drops. Nothing on the device tells them apart either, so pairing them in order would
be a guess at which is which.

## What this rules out

A single container per space during setup. `spaceFrom` writes one per group and each planting names
the container its group holds, which is also the number `plantCountFor` divides by, so a crop
sharing a container with two others is no longer counted as sharing with every other pick in the
space.

The old container screens are gone from setting up: `onboardingQuestionsFor` and `questionAt` with
them. `questionsFor` stays, because adding a container to an existing space still walks it question
by question and nothing there has picks to recommend from.
