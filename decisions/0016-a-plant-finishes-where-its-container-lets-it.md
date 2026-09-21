# 0016 — A plant finishes where its container lets it

`canHoldAFinalPosition(exposure)` returned `exposure !== 'indoor'`, and `blockedHere` in
`packages/task-engine/src/sowing-outlook.ts` read it to block every direct-sow way indoors with
`no_final_position_here`. The container step disagreed: it offered an indoor gardener a pot, and
`isFinalPosition` called a pot a final position. One table said a pot is where a plant lives and
one predicate said nothing lives indoors.

A herb in a pot on a kitchen counter does finish its life indoors. So does a chilli. The predicate
was simply wrong, and it was the larger half of why an indoor shortlist came back nearly empty.
`decisions/0015` fixed frost and left this alone.

## The question belongs to the container

`canHoldAFinalPosition` now takes the space's containers and asks whether any of them is a final
position. It is the question `generate.ts` and `already-growing.ts` were already building by hand,
asking exposure and `isFinalPosition` together; both drop their hand-built version and ask
`isFinalPosition` of the one container they care about.

`sowingWaysFor` and `sowingOutlookFor` had nothing but exposure to ask, which is why
`sowing-outlook.ts` asked exposure alone. They take the containers now, as `SowingContainers` —
the one field the question needs, so a `Container`, a `ContainerFacts` and a wizard answer all fit.

## A crop that cannot finish indoors is refused by its own record

`indoor_viable`, read by `spaceTypeMet` in `apps/app/src/garden/conditions.ts`, already does this
job. 34 of the 35 curated crops carry `'no'`, so sweetcorn and a fruit tree are still refused — on
sourced data about the crop rather than a blanket rule about rooms. That the catalogue is nearly
all `'no'` is its own effort, on the catalogue rather than the app.

## Plant-out data is demanded only where the plant plants out

`never_reaches_the_ground` asks whether a crop record carries the fields a plant-out needs. A plant
raised under cover in a space that is itself under cover never leaves it, so demanding those fields
refuses it for a journey nobody is making. `reachesTheGround` asks `facesTheOutdoorNight` first and
returns true where the answer is no. Outdoors and under glass nothing moves: both face the outdoor
night, and a greenhouse keeps its frost anchors for the same reason `decisions/0015` gave.

## Before a container exists, assume the space can hold one

The container recommendation comes after the crop list, so nothing is known about containers when
the list is drawn. Absent is not "no": an empty container list reads as a space that can hold a
final position, which is `AGENTS.md` invariant 10 applied to this question. The refusal lands
later, when a container is chosen and turns out to be a windowsill tray.

## The direct sowing window indoors

`decisions/0015` left `nextSowWindow` frost-anchored and said the `sow.direct` rule never reached
it indoors, because `canHoldAFinalPosition` was false for every indoor space. Opening an indoor
final position reaches it. `nextSowWindow` now takes exposure and reads `sowWindowsWhereItGrows`,
so an indoor sowing window is the whole calendar year rather than a band around a frost date the
plant never meets.

## What this leaves open

`apps/app/src/garden/shortlist.ts` still asks `sowingOutlookFor` without containers, and so does
`judgementFrom` in `apps/app/src/garden/use-onboarding.ts`. Both fall to the empty-list rule and
neither disagrees with the verdicts today, because a crop only reaches them after
`conditionsFor` has judged it with the containers in hand. Both files were being reordered by
another effort while this shipped.

The season bar in `apps/app/src/garden/span.ts` is still frost-anchored indoors, and
`sownOutdoorsOnlyLine` still words `no_final_position_here` as though the gardener were being sent
outdoors, when what it now means is that no container here can hold a plant. Both were open before
this change and both are still open.
