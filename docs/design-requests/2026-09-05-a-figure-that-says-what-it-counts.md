# A figure that says what it counts

**A record of what was asked on 5 September 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
Extended 6 September 2026, when review found the new line did not fit the sheet it is drawn on.
It records a departure from two published cards so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the card and the app follows the captain.

## What moved

Both surfaces that state where the season is stopped counting a week of it, and state how much growing is left instead.

The captain, in their own words: "If you click on the diary, it says that week 24 of 31. The year does not have 31 weeks."

The objection is not arithmetic.
`week 24 of 31` was right about the pair of frost dates it came from, and 31 is whole weeks of a growing season rather than of a year.
What it was is a position stated against a length neither surface ever named, so a gardener could read it, believe it, and know nothing at all about their own garden from it.

So `seasonPosition` in `apps/app/src/day/season.ts` answers `daysLeft` rather than `week` and `weeks`, and the two surfaces state how much growing is left.
The season sheet's meta line reads `nine more growing weeks · 12 things left`, and the diary's line under its title reads `Nine more growing weeks.`.
It is the same two frost dates asked the way a gardener plans: how much growing there is before the frost ends it.

`growingLeft` in `apps/app/src/season/copy.ts` is the one builder of the phrase and the diary reads it from there, so the book and the sheet cannot word one morning two ways.

## The second sentence went with it

The diary's line was two sentences, and the second was `Everything, everywhere.`

It is the product describing how it files rather than saying anything about the garden.
One book for the whole garden is still the rule the lane is built on, and it is a property a gardener reads off the entries rather than a claim the book has to make about itself every time it is opened.

## The zone went with it, because the line ran out of room

The sheet draws that line in a `Text` with no `numberOfLines`, so a line too wide for the head does not truncate, it wraps.
A second row in the head pushes the whole sheet down, and nothing anywhere had ever measured the line, which is why lengthening it on 5 September was invisible.

The track is the window less a gutter each side: **320.00dp at the 360dp floor, 329.00dp on the captain's own folded 369dp panel, and 372.00dp on the 412dp reference phone.**
`Zone 5a · nine more weeks of growing · 12 things left` measures 352.88dp, so it wrapped on the captain's own panel and at the floor.
It is not one unlucky line either: the widest the three-segment line can be asked to write is `Zone 5a · seven more weeks of growing · seven things left` at 386.25dp, and no honest phrasing of the growing left holds three segments inside 320.00dp.

So a segment had to go, and the zone is the one that did not earn its place.
It is a label rather than a derivation: nothing in the app reads it, nothing on any surface is computed from it, and the figure beside it is derived from the frost dates rather than from the zone.
Other surfaces state it already, which are the change-city give-back, the onboarding place confirmation and the onboarding shortlist bodies.
It was five when this was raised: the You tab's caption and the city screen were the other two, and both went on 6 September 2026 with the settings work.
The captain had already demoted it once, on the You tab on 24 August 2026, as "something the product worked out rather than something the gardener said".
And on this surface in particular it is the climate classification standing next to the figure it is the classification behind, which is the app showing its working: the same fault the whole of this wave was raised against.
Dropping it also puts the sheet in step with the diary, which states the growing left on its own.

## The last week is said in days

`seasonPosition` rounded the weeks up, so a garden with one growing day left was told it had a whole week of them.
Flooring it on its own is the same fault the other way round, because nought weeks is both a season that has ended and six growing days still to run, and the phrase could only say the first.

So the decision module answers **days** and the copy module owns the ladder, which is `daysLeftSentence`'s own shape in `apps/app/src/day/copy.ts` said about a season rather than about a window.
Nought is `the growing season is over`, one to six is `six more growing days`, and a week or more is the floored count of weeks.

## The phrase was chosen by measurement, not by taste

Every word is the author's own and only the order changed.

| Line                                              | Measured |
| ------------------------------------------------- | -------- |
| `seven more weeks of growing · seven things left` | 320.80dp |
| `seven more growing weeks · seven things left`    | 303.31dp |

Both are the widest line their own wording can produce, `seven` being the widest number word the product spells.
The first is 0.80dp over the 320.00dp floor, on exactly one producible line, so the wording is what the measurement decides; that is the same call the top weekly time band already took, where `More than two hours a week` measured 209.42dp against a 196.00dp track and the label took the digit form instead.
The order that was taken leaves **16.69dp at the 360dp floor, 25.69dp on the captain's 369dp panel and 68.69dp on the 412dp reference phone**, with no producible line over the floor at all.

`to grow` fits as well and is not used, because it reads as the time a plant needs rather than the time the garden has.
A second `left` on the line is refused for the reason stated below: the line already ends on `12 things left`.

**Nothing had measured the line, and that is the root of the whole finding.**
`apps/app/src/ui/season-meta-fits-one-row.test.ts` is the gate now, in the idiom `every-pick-sheet-label-fits-one-row.test.ts` already uses, and it sweeps every line the two figures can produce against the real face at the narrowest supported width rather than checking an example.

## What the cards draw instead

`screens-season-today.html` draws the season sheet's head as `Zone 8b · week 7 of 26 · 20 things left`.

`timeline-diary-entry.html` draws the diary's app bar as `The diary` over `Seven weeks in. Everything, everywhere.`

Neither card argues for the arrangement in its own words.
Both state the figure as drawn, so what the app departs from is a picture rather than a stated rule.

## How far the departure is, measured

Measured on the committed seeded season at its own first day, 18 August 2026, through the real modules that write both lines.

| Surface                     | Before                                     | After                                       |
| --------------------------- | ------------------------------------------ | ------------------------------------------- |
| Season sheet, meta line     | `Zone 5a · week 18 of 26 · 12 things left` | `eight more growing weeks · 12 things left` |
| Diary, line under the title | `18 weeks in. Everything, everywhere.`     | `Eight more growing weeks.`                 |

Measured at `bodyMedium` against the sheet's own track: the sheet's line goes from 258.53dp to 274.96dp, against 320.00dp at the 360dp floor.

Words, counting the middle dot as a separator rather than a word: the sheet's line goes from 9 to 6, and the diary's from 5 to 4.

So this is a saving of words on the sheet and it is not offered as one either.
What changes is that every word left is carrying the frame the figure needs.
The diary's four are one sentence about the garden where they were two sentences, one about the garden and one about the app.

Both surfaces are card-backed in the visual harness, as `season-sheet` and `diary`, so the picture comparison will report the change against both cards until they are redrawn.

## What the app did not change

**The count of work.**
`12 things left` still closes the meta line, with the same separator in front of it.
`thingsLeft` is untouched: `things` is the product's published word for a count of work, which the day screen already says as `20 more things`.

**The derivation.**
It is still the climate cell and never the compiled plan, and `seasonPosition` is still the one place either surface reads it.
`growing_season_days` is exactly the gap between the two median frost dates in every committed cell, so the count to the autumn frost and the season's own length agree at the spring frost and the ceiling never binds inside the season.

**The bound.**
The old figure was clamped into the season it was counting inside; the new one is held to the same length and floored at nought.
The ceiling is what stops the line offering more growing in February than the season holds, and the floor is what a garden opened in November needs.

**Where either line sits and what it is drawn at.**
Neither line moved and neither took a new token, a new step or a new colour.
What did change on the sheet is the meta line's own content, which is the zone leaving it; that is set out above rather than claimed away here, because an earlier draft of this document said everything else on both surfaces was unchanged and the wrap made that untrue.

## What the system needs to settle

**Whether the figure is the growing left, and in these words.**
The app writes `nine more growing weeks`, spelled as a word to nine and as digits from ten, which is `countWord`'s own rule.
`more` rather than `left` is deliberate: the meta line already ends on `12 things left` and saying `left` twice in one line is exactly the looseness the captain's overall verdict named.
It also echoes the day screen's own published `20 more things`.
The order of the last two words was settled by the measurement above rather than by preference, so the system moving it moves what fits.

**Whether the season sheet's head should carry the hardiness zone at all.**
The app cut it, on the evidence set out above, and `screens-season-today.html` still draws it.
The system may want it back somewhere on that surface, which would be a second line rather than a third segment.

**What the last week of a season says.**
The app says `six more growing days` under a week and `the growing season is over` only once the frost is behind the day.
The system draws neither, because until now the figure was never small enough to need one.

**What the line says once the growing season is over.**
The app says `the growing season is over`, which the diary capitalises and stops.
Nought growing days is a real state a garden opened in November is in, and counting it as `nought more growing days` would be a figure saying nothing again.

**Whether the diary keeps a line under its title at all.**
The app kept one, because the surface is a book and a book that says how much season is left is saying something about the garden.
The system may prefer the bar to carry the title alone.

**Whether one phrase belongs to both surfaces.**
The app's reading is yes, which is why `growingLeft` is one function and the diary reads it rather than writing its own.
`timeline-diary-entry.html` already states that the book and the plan are one lane drawn in two directions, and this is that sentence applied to the words rather than to the lane.

## What the app did not do

It did not change what either surface is for, and it did not move a token.

It did not add a second sentence anywhere to explain the new figure.
A figure that needs a sentence under it saying what it counts is a figure that still does not say what it counts.
