# The cross-space timeline: what the design system does not yet cover

**A record of what was asked on 13 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 13 August 2026, building one timeline across every garden space.
**Both calls were put to the captain and both were answered the same day.**
The options each one had are kept below the answer, because the reasons the losing options lost are what a card would have to say.

The brief asked for three things on that timeline: lanes, a filter, and one ordering.
One ordering was already built and was never in question; see section 4.
The other two were not gaps in the vocabulary.
The design system had already considered a garden of several spaces and settled the opposite answer in three separate cards.

## 1. The system has already ruled that the timeline surfaces do not change shape as spaces multiply

`garden-scale.html` is the card about what happens to each surface as a garden grows.
Its answer in one line is that only the garden surface is allowed to change shape, three times, and that the work surfaces do not change at all.
It then names the three that stay as they are, under the heading _What does not change_.

> **The season screen.** One job at a time, sorted across the whole garden. Thirty containers produce the same screen as three, with the space named in the card. It never lists spaces.

> **The diary.** One book, filed by date. A tomato that moves sill to porch to bed keeps one continuous story, which is the reason the diary was never filed by space.

> **The notification digest.** One a day for the whole garden, whatever its size. Per-space notifications are the fastest way to make a large garden intolerable, and they are ruled out here rather than left to a setting.

`timeline-diary-entry.html` says the same thing twice more, and it is the card that ties the two timelines together.

> One book for the whole garden. Entries are filed by date, never by bed or pot, so the sill and the back beds tell one story, and it is the same lane the season sheet is drawn on, scrolled upward.

> **One garden, one book.** Entries are never filed by space. The tomatoes moved from sill to porch to bed and the diary should not break in three places when they do: the place is a line under the note, not the scope of the screen.

`type.scale.label.usage` uses the word the same way: _dates in the diary lane, kickers, and status words_.
So "lane" is already a term of art in this system, it is singular, and it means the band a timeline is drawn on.

**The captain upheld all of it on 13 August 2026.** The timeline stays one lane, and neither call below reopens it.

## 2. The lane: a place line, and the sheet now draws one

**Decided. A place line under the headline, at `labelSmall` in `text.muted`, the diary's own shape.**
The accepted cost is that it does not read at a glance, because it is the label.
That was weighed and taken, so the app does not add a second signal to recover it.

**The season sheet card does not say its row carries a place line, and this is the change to stage.**
`screens-season-today.html` specifies the sheet as _month rules, one row per job, past rows dimmed rather than removed_, and the row it draws is a status mark, the job's headline and when it is wanted.
It was drawn before a garden could hold two spaces.

The gap it left is real rather than theoretical.
The headline is the only prose on the row, and a headline never carries the place: `renderRule.taskHeadlineMaxChars` is 48, and the product's own rule is that no headline carries a slot the gardener typed, because free text has no length a cap can hold it to.
The card body carries it instead, and the sheet does not draw the card body.
A real run of the simulator over two Minneapolis raised beds on 15 April 2027 released six jobs, and four of the six are two headlines twice each, `Sow radish outdoors` and `Harvest the radish`.
The bodies do say where, `in the back raised bed` against `in the front raised bed`, and the sheet does not draw the body.

**The day needs nothing.** `garden-scale.html` says the space is _named in the card_, and its own drawn specimen does exactly that: _Frost on Thursday. They are on the porch step, not here._ The engine writes the same sentence for real out of the template's container slot.

The three options that lost.

- **The drawn thumbnail as the mark.** `garden-scale.html` already draws a dense list row headed by a small drawing of a place, `.crow .mini` at 34dp on `layout.drawnBoxAspect`. It reads at a glance and needs nothing new, and it turns the sheet from a dense list of a whole season into a picture list.
- **A place icon from the set.** `foundations-iconography.html` publishes `bed`, `pot` and `window`. It fails on two beds, which is the common case, and it breaks the card's own rule that an icon may replace a word only for back, close and camera.
- **A per-space hue.** The status ladder already owns colour on this row, and `foundations-colour.html` puts the serious hues at the dark end precisely so that colour means pressure.

### 2a. The line names the space, and it used to name the container

Building it turned up a second thing the app had wrong, and this one is a correction toward the system rather than a request of it.

`placeOf` resolved a job's place to the container the planting sits in, falling back to the space.
That was right for a garden of one space and stopped being right the day a garden could hold two.
Onboarding writes a container's label out of what the container is, lowered, and the gardener never types it: `spaceFrom` in `apps/app/src/onboarding/space.ts` sets `label: spaceLabelFor(kind, count).toLowerCase()`.
So two spaces of two raised beds each carry a container labelled `two raised beds`, and the line identified neither.

The system had already said which name to use, on the row of `garden-plot.html` that explains why a second space is asked for a name at all.

> With one space a name is a label; with two it is how the gardener tells their spaces apart in the carousel and **how tasks say where to go**.

Its diary card agrees in the drawing: the place lines under the specimen entries are `Back beds`, `Kitchen sill` and `Porch step`, which are the same three names `garden-scale.html`'s carousel gives that garden's spaces.
The specimen also repeats `Back beds` on four separate entries, so a run of identical place lines is what the system draws rather than something to design around.

`placeOf` now returns the space's own name, it lives in `apps/app/src/day/season.ts`, and both timelines read that one function.
Two resolutions of one question would let the book and the plan name the same job's place differently, which is a disagreement a gardener would see and could not explain.

### 2b. The sheet draws it only above one space, and the diary always draws it

The two surfaces differ in whether the line appears, and the difference is the two cards.

`timeline-diary-entry.html` makes the place one of the four parts an entry is built from, on every variant and every specimen, so the diary draws it always.

The sheet has no card, and takes the shape of the line from the diary rather than its unconditional presence.
`garden-scale.html`'s ladder gives a garden of one space no switcher at all, because _the space. It is the garden_.
So at one space the place line would put the garden's own name under every row of the whole season, which states nothing, and it is the crowding that card's own rule against per-space badges is written to prevent.
`SPACES_WORTH_NAMING` in `apps/app/src/season/sheet.ts` is that threshold and carries the reasoning.

Both cases are photographed in both palettes: `season-sheet` is the garden of one space and `season-sheet-garden` is the garden of eight.

## 3. No filter, and the sheet keeps exactly one control

**Decided. No filter on the sheet.** Narrowing to one space stays the Garden tab's job, at the rung the ladder puts the gardener on, and the sheet stays the one place that shows the whole season at once.
This removes a requirement from the brief rather than deferring it.

`scrim.usage` in the token document states the rule the sheet is built on.

> The dimmed surface behind a sheet or a moment. Ink in both palettes, so it darkens the screen rather than washing it out, and it is also how a sheet is dismissed without a control that competes with the answers.

`apps/app/src/ui/season-sheet.test.tsx` counts the controls on the surface and asserts there is exactly one, so that a helpful addition later fails the build rather than reversing the decision quietly.
That test is unchanged and stays unchanged.

The two options that lost.

- **A single-choice chip row above the rows.** `component-inputs.html` publishes the chip as a control at 48dp with 8dp between, and states the two-signal selection rule: a heavier outline and a tick, never colour alone. The parts exist. Three things do not: the sheet's one-control rule would have to be lifted by name, the wording for the chip that means the whole garden is unwritten and `voice-rules.html` does not settle it, and no card says what happens to the month headings and their counts when the rows are narrowed.
- **An app-bar control over the sheet**, opening the garden index and returning a scope. No card draws that either, and it puts a screen in front of a sheet.

## 4. One ordering was already built

The sheet folds the whole season onto one row per job on `jobKey`, which is `template_id` with the planting or, where there is none, the space.
It then sorts on the day the job is wanted, breaking ties on urgency and then on the key, so the order never depends on the order the season happened to be walked in.
That is one chronology across every space by construction, and adding a second space does not staple a second list onto it.
`sheet.test.ts` holds it against a garden of two beds.

`day/day.ts` exports the same `jobKey` the counted line under the day folds on, so the sheet's own count and the day's held-back count cannot disagree.

The command line simulator is the exception, and deliberately so: it prints one pass per space under its own heading, because a run is a report on the engine rather than a surface a gardener reads.

## 5. What to take back to the design system

Two sentences, and they belong on two different cards.

| Card                        | What it does not yet say                                                                                                                                    |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `screens-season-today.html` | The sheet's row carries a place line under the headline, at `labelSmall` in `text.muted`, and only where the garden holds more than one space.              |
| `timeline-diary-entry.html` | The place line is the gardener's own name for the space, which is what its own specimens already draw. The card names the part but not which name it takes. |
