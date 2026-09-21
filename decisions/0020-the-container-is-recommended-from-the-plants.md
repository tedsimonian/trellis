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

Recommended: the kind, the depth and the count. The kind is the one most of the group accepts, and a
tie goes to the first kind the exposure offers, which prefers a container, because a container is
possible anywhere and ground is not. Where the whole group accepts a kind that is the kind it picks,
so this is the intersection wherever an intersection exists; where one crop accepts none, the rest
are not dragged along with it, which an intersection would do because a single crop can empty one.
An empty `container_kinds` is the catalogue refusing every kind rather than saying nothing, so such a
crop counts towards none and `container_kind` still refuses it, which is what the struggles below are
for. The depth is the band the group was formed from. The count is one container per crop in the
group, capped by the plan's container allowance.

The allowance caps the count in each group, and where the groups outnumber the containers it merges
the shallowest group into the next one up until they fit. Without the merge the allowance cannot
hold: four bands against three containers floors every group at one and writes four. Merging upward
never leaves a crop short of depth, because a deeper container suffices for a shallower crop, and it
is the one place the recommended depth is not the band the group was formed from. All of it is
dormant while `PLANS_ARE_IN_FORCE` is false and the allowance is null.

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

## The label is not an identity, and nothing on the device is

A container's label is its count phrase, the same string the add-container flow writes, so two
containers of the same kind and count in one space are called the same thing. That is the ordinary
shape of a space now: one container per depth group, and two groups each holding one crop are both
`one container`. `unmistakableContainers` in `apps/app/src/garden/link-space.ts` fingerprints a held
container by kind and label and drops any fingerprint it meets twice.

The fingerprint is left reading those two. Widening it to the depth or the count looks like it tells
the pair apart, and it does until the gardener changes either one: both are edited on the device
without the account hearing, and neither has the remembered account value that protects a label
through a rename. A print built from them drifts, and a drifted print is worse than a repeated one —
a wrong match writes plantings into the wrong container, where a dropped match only refuses.
Refusing is what the repository already does.

What it costs: after a device loses its identities — a reinstall, a second device, a write whose
identity was never remembered — a space holding two containers of the same kind and count links with
neither of them named, and every planting write for that space is refused with nothing said to the
gardener. The add-container flow can already produce that pair. The answer is a container identity
the account and the device can both hold, which is a schema question rather than a wizard one, so it
is not settled here.

## What this rules out

A single container per space during setup. `spaceFrom` writes one per group and each planting names
the container its group holds, which is also the number `plantCountFor` divides by, so a crop
sharing a container with two others is no longer counted as sharing with every other pick in the
space.

The old container screens are gone from setting up: `onboardingQuestionsFor` and `questionAt` with
them. `questionsFor` stays, because adding a container to an existing space still walks it question
by question and nothing there has picks to recommend from.
