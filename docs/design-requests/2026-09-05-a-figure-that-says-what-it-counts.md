# A figure that says what it counts

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.

Raised 5 September 2026, out of the captain's playtest of the same day.
It records a departure from two published cards so that the departure is on the record rather than silent.
It is not an argument for reversing it: the captain's instruction overrules the card and the app follows the captain.

## What moved

Both surfaces that state where the season is stopped counting a week of it, and state how much growing is left instead.

The captain, in their own words: "If you click on the diary, it says that week 24 of 31. The year does not have 31 weeks."

The objection is not arithmetic.
`week 24 of 31` was right about the pair of frost dates it came from, and 31 is whole weeks of a growing season rather than of a year.
What it was is a position stated against a length neither surface ever named, so a gardener could read it, believe it, and know nothing at all about their own garden from it.

So `seasonPosition` in `apps/app/src/day/season.ts` answers `weeksLeft` rather than `week` and `weeks`, and the two surfaces state that.
The season sheet's meta line reads `Zone 5a · nine more weeks of growing · 12 things left`, and the diary's line under its title reads `Nine more weeks of growing.`.
It is the same two frost dates asked the way a gardener plans: how much growing there is before the frost ends it.

`growingLeft` in `apps/app/src/season/copy.ts` is the one builder of the phrase and the diary reads it from there, so the book and the sheet cannot word one morning two ways.

## The second sentence went with it

The diary's line was two sentences, and the second was `Everything, everywhere.`

It is the product describing how it files rather than saying anything about the garden.
One book for the whole garden is still the rule the lane is built on, and it is a property a gardener reads off the entries rather than a claim the book has to make about itself every time it is opened.

## What the cards draw instead

`screens-season-today.html` draws the season sheet's head as `Zone 8b · week 7 of 26 · 20 things left`.

`timeline-diary-entry.html` draws the diary's app bar as `The diary` over `Seven weeks in. Everything, everywhere.`

Neither card argues for the arrangement in its own words.
Both state the figure as drawn, so what the app departs from is a picture rather than a stated rule.

## How far the departure is, measured

Measured on the committed seeded season at its own first day, 18 August 2026, through the real modules that write both lines.

| Surface                     | Before                                     | After                                                   |
| --------------------------- | ------------------------------------------ | ------------------------------------------------------- |
| Season sheet, meta line     | `Zone 5a · week 18 of 26 · 12 things left` | `Zone 5a · nine more weeks of growing · 12 things left` |
| Diary, line under the title | `18 weeks in. Everything, everywhere.`     | `Nine more weeks of growing.`                           |

Words, counting the middle dot as a separator rather than a word: the sheet's line goes from 9 to 10, and the diary's stays at 5.

So this is not a saving of words and is not offered as one.
The sheet spends one more word and the diary spends the same five, and what changes is that every word is now carrying the frame the figure needs.
The diary's five are one sentence about the garden where they were two sentences, one about the garden and one about the app.

Both surfaces are card-backed in the visual harness, as `season-sheet` and `diary`, so the picture comparison will report the change against both cards until they are redrawn.

## What the app did not change

**The zone and the count of work.**
`Zone 5a` opens the meta line and `12 things left` closes it, in the same order, with the same separator.
`thingsLeft` is untouched: `things` is the product's published word for a count of work, which the day screen already says as `20 more things`.

**The derivation.**
It is still the climate cell and never the compiled plan, and `seasonPosition` is still the one place either surface reads it.
`growing_season_days` is exactly the gap between the two median frost dates in every committed cell, so the count to the autumn frost and the season's own length agree at the spring frost and the ceiling never binds inside the season.

**The bound.**
The old figure was clamped into the season it was counting inside; the new one is held to the same length and floored at nought.
The ceiling is what stops the line offering ten more weeks of growing in February than the season holds, and the floor is what a garden opened in November needs.

**Where either line sits, what it is drawn at, and everything else on either surface.**

## What the system needs to settle

**Whether the figure is weeks left, and in these words.**
The app writes `nine more weeks of growing`, spelled as a word to nine and as digits from ten, which is `countWord`'s own rule.
`more` rather than `left` is deliberate: the meta line already ends on `12 things left` and saying `left` twice in one line is exactly the looseness the captain's overall verdict named.
It also echoes the day screen's own published `20 more things`.

**What the line says once the growing season is over.**
The app says `the growing season is over`, which the diary capitalises and stops.
Nought weeks of growing is a real state a garden opened in November is in, and counting it as `nought more weeks of growing` would be a figure saying nothing again.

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
