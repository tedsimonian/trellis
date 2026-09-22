# 0022 — Two spacings, and neither comes from the other

`footprintCm2` in `packages/task-engine/src/capacity.ts` squares `spacing_in_row_cm`, which assumes
the gap between rows equals the gap along one. The sources say otherwise, and they say two
different things: a carrot sits about 5 cm from the next carrot in a bed and about 76 cm from the
next row where a person walks. Both are published, both are tier 1, and neither is wrong.

The crop record now carries both. `row_spacing_cm` is the walk-between distance. `block_spacing_cm`
is one figure applied in every direction, for a bed nobody walks in. A plot's width decides which
one applies, at 122 cm, and that is #542's work. This record adds the data only.

## Which document publishes which

A walk-between distance comes from the Utah State crop factsheets, the Clemson crop factsheets, and
the between-row half of the `Spacing Between-row x In-row` column in Clemson `HGIC 1256`.

An equal-distance figure comes from Colorado State `CMG GardenNotes #720`, whose footnote 2 under
both tables says the spacings are equal-distance for block or close-row beds and works the example
through beets, and from NC State chapter 16's Table 16-1, which is titled an intensive vegetable
planting guide and which the chapter's own text calls the recommended spacing for intensive
gardening.

The walk-between figures and their sources are in `research/row-spacing.md`, which was written for
#538. The Table 16-1 figures are not in it, because #538 read that chapter only for a between-row
distance and found none, so the block half of this change is a fresh read of Colorado State `#720`
and NC State Table 16-1, recorded in the crop files' own locators.

## NC State's planting calendar is not read as a block figure

Table 16-4, the garden planting calendar, has a `Distance Between Plants (inches)` column. It is
not read into `block_spacing_cm`. The chapter never says those distances are equal-distance or
intensive, and the two tables disagree where both carry a crop: broccoli is 6 to 12 inches in
Table 16-1 and 18 in Table 16-4, pepper is 9 to 12 against 18. Reading them as one quantity would
be our inference rather than the publisher's statement.

It costs basil and sunflower a figure they would otherwise have had. An absent field is the honest
answer and a gardener loses nothing by it, because a plot with no block figure falls back the same
way a plot with no width does.

## What is absent

`row_spacing_cm` is absent for six crops: celosia, cosmos, marigold, nasturtium and sunflower,
where every consulted source gives a distance between plants and none gives one between rows; and
zinnia, where one Clemson clause reads either way and one ambiguous clause is not a figure a reader
can check.

`block_spacing_cm` is absent for nine: those six, plus basil, calendula and sweet pea. None of them
is listed in either equal-distance table.

## A block figure may be tighter than the in-row figure

NC State thins kale to 6 inches in an intensive bed where Utah State stands it 12 inches apart in a
row. Colorado State gives leaf lettuce 7 to 9 inches where Utah State gives 8 to 12 in the row, and
gives pepper 15 to 18 where Utah State gives 18. A block bed is grown tighter on purpose, so there
is no rule that a block figure is at least the in-row one and the linter does not pretend there is.

A row figure is different: it is a path, and a path narrower than the gap between two plants in the
row is a mistake or a unit slip. `checkRowSpacingWidth` in `packages/crop-schema/src/lint.ts`
refuses one.

## Both fields use the spacing bound already there

`SPACING_CM_BOUND` runs to 300 cm. The widest row figure in the set is Clemson's 8 feet between
rows of large-vined winter squash, which is 243.8. A second bound would refuse nothing the first
does not.

## What this rules out

Deriving one figure from the other. They differ by three to ten times for the same plant, so a
factor between them would be invented.

Filling a gap from a source the crop file does not already cite. Fifteen crops have a figure in
some other extension service's chart. Taking it would mean a record whose sources do not carry its
numbers.
