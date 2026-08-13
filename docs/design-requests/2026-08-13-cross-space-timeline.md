# The cross-space timeline: what the design system does not yet cover

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 13 August 2026, building one timeline across every garden space.

The brief asked for three things on that timeline: lanes, a filter, and one ordering.
One ordering is already built and is not in question; see section 4.
The other two are not gaps in the vocabulary.
The design system has already considered a garden of several spaces and settled the opposite answer in three separate cards, so both are decisions rather than omissions.

## 1. The system has already ruled that the timeline surfaces do not change shape as spaces multiply

**Blocking. This is a decision, not a gap in the vocabulary.**

`garden-scale.html` is the card about what happens to each surface as a garden grows.
Its answer in one line is that only the garden surface is allowed to change shape, three times, and that the work surfaces do not change at all.
It then names the three that stay as they are, under the heading *What does not change*.

> **The season screen.** One job at a time, sorted across the whole garden. Thirty containers produce the same screen as three, with the space named in the card. It never lists spaces.

> **The diary.** One book, filed by date. A tomato that moves sill to porch to bed keeps one continuous story, which is the reason the diary was never filed by space.

> **The notification digest.** One a day for the whole garden, whatever its size. Per-space notifications are the fastest way to make a large garden intolerable, and they are ruled out here rather than left to a setting.

`timeline-diary-entry.html` says the same thing twice more, and it is the card that ties the two timelines together.

> One book for the whole garden. Entries are filed by date, never by bed or pot, so the sill and the back beds tell one story, and it is the same lane the season sheet is drawn on, scrolled upward.

> **One garden, one book.** Entries are never filed by space. The tomatoes moved from sill to porch to bed and the diary should not break in three places when they do: the place is a line under the note, not the scope of the screen.

Read together, those two cards say that the season sheet and the diary are one lane, that the lane is the date margin rather than anything to do with place, and that the place is carried by a line of words.
`type.scale.label.usage` uses the word the same way: *dates in the diary lane, kickers, and status words*.
So "lane" is already a term of art in this system, it is singular, and it means the band a timeline is drawn on.

That is the design system arguing against a per-space lane and against a per-space scope, on the exact question, rather than never having reached it.

## 2. Nothing on the timeline says which space a job is in, and with two spaces that is now ambiguous

Two things are true at once, which is why this is worth a card rather than a line of code.

The **day** is already covered. `garden-scale.html` says the space is *named in the card*, and its own drawn specimen does exactly that: *Frost on Thursday. They are on the porch step, not here.* The engine writes the same sentence for real, out of the template's container slot: a real two-space run on 15 April 2027 produces *Sow thinly in the back raised bed, about 1/2 in deep*. Nothing is missing there.

The **season sheet** is not covered, and cannot be with what it has.
`screens-season-today.html` specifies it as *month rules, one row per job, past rows dimmed rather than removed*, and the row it draws is a status mark, the job's headline and when it is wanted.
The headline is the only prose on the row, and a headline never carries the place: `renderRule.taskHeadlineMaxChars` is 48, and the product's own rule is that no headline carries a slot the gardener typed, because free text has no length a cap can hold it to.
The card body carries it instead, and the sheet does not draw the card body.

So a gardener with two beds, both growing radish, gets two rows reading `Sow radish outdoors` and two more reading `Harvest the radish`, with nothing whatever to tell them apart.
That is not a hypothetical.
A real run of the simulator over two Minneapolis raised beds on 15 April 2027 released six jobs, and four of the six are those two headlines twice each.
The bodies do say where, `in the back raised bed` against `in the front raised bed`, and the sheet does not draw the body.

Four ways it can go.

1. **A line of words on the row, in the diary's own shape.** The diary already answers this question with a place line under the note, at `labelSmall` in `text.muted`, and the sheet is stated to be the same lane. No new component, no new colour, no new type step, and it agrees with all three cards above.
   It does not satisfy *at a glance without reading the label*, because it is the label.
   **Recommended if the position in section 1 stands.**
2. **The drawn thumbnail as the mark.** `garden-scale.html` already draws a dense list row headed by a small drawing of a place: `.crow .mini` at 34dp on `layout.drawnBoxAspect`, `radius.xs`, hairline border. The app has that component already, as `SpaceThumbnail`. It is at a glance, it is per space rather than per kind, and it needs nothing new.
   It costs row height, and it turns the sheet from a dense list of a whole season into a picture list.
3. **A place icon from the set.** `foundations-iconography.html` publishes `bed`, `pot` and `window`. It fails on two beds, which is the common case, and it breaks the card's own rule that an icon may replace a word only for back, close and camera.
   **Not recommended.**
4. **A per-space hue.** The status ladder already owns colour on this row, and `foundations-colour.html` puts the serious hues at the dark end precisely so that colour means pressure. A second colour axis on the same row would argue with the first.
   **Not recommended.**

## 3. No card draws a filter, and the sheet is specified as having exactly one control

**Blocking. This is a decision, not a gap in the vocabulary.**

`scrim.usage` in the token document states the rule the sheet is built on.

> The dimmed surface behind a sheet or a moment. Ink in both palettes, so it darkens the screen rather than washing it out, and it is also how a sheet is dismissed without a control that competes with the answers.

The app holds that as a test rather than as a comment: `ui/season-sheet.test.tsx` counts the controls on the surface and asserts there is exactly one, so that a helpful addition later fails the build rather than reversing the decision quietly.

A filter is a second control on that surface, and a row of them is several.
It is also a list of spaces on a surface `garden-scale.html` says never lists spaces.

Three ways it can go.

1. **No filter on the sheet.** Narrowing to one space is what the Garden tab already does, at the rung the ladder puts the gardener on, and the sheet stays the one place that shows the whole season at once.
   **Recommended if the position in section 1 stands.**
2. **A single-choice chip row above the rows.** `component-inputs.html` publishes the chip as a control at 48dp with 8dp between, and states the two-signal selection rule for single choice: a heavier outline and a tick, never colour alone. So the parts exist.
   Three things do not. The sheet's one-control rule has to be lifted by name. The wording for the chip that means the whole garden is unwritten, and `voice-rules.html` does not settle it. And the card does not say what happens to the month headings and their counts when the rows are narrowed.
3. **The filter is not on the sheet at all, but on the app bar over it**, opening the garden index and returning a scope. No card draws that either, and it puts a screen in front of a sheet.

## 4. One ordering is already built, and is not in question

The sheet folds the whole season onto one row per job on `jobKey`, which is `template_id` with the planting or, where there is none, the space.
It then sorts on the day the job is wanted, breaking ties on urgency and then on the key, so the order never depends on the order the season happened to be walked in.
That is one chronology across every space by construction, and adding a second space does not staple a second list onto it.

`day/day.ts` exports the same `jobKey` the counted line under the day folds on, so the sheet's own count and the day's held-back count cannot disagree.

The command line simulator is the exception, and deliberately so: it prints one pass per space under its own heading, because a run is a report on the engine rather than a surface a gardener reads.

## 5. What the app does today

Nothing was drawn against an undecided card.
The sheet is unchanged, and the timeline stays one lane in date order with no place on the row and no filter over it, which is what the system says today rather than a guess dressed as a default.

The seeded garden has one space, so none of this is visible in the app as it ships.
It becomes visible the first time a gardener adds a second space.
