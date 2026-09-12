# A month that crosses a year

**A record of what was asked on 25 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Raised 2026-08-25, against `component-surfaces.html`, `timeline-diary-entry.html` and the season sheet.

Two surfaces in this product can span more than one year, and until now neither could say which year it was drawing.

The season sheet groups a whole plan by month, and `season/trim.ts` keeps every day behind the current season that carries an answer, so a plan really does hold two springs.
Measured on 25 August 2026 over a plan opened in May 2026 and read in April 2027, its headings ran `May to June`, then `April` marked as now, then `May`.
The first two are 2026 and the last two are 2027, and nothing on the sheet says so, so the sheet reads as a season that runs backwards.

The diary's month strip is the same defect one surface along.
On the seeded season read a year on it drew `Apr May Jun Jul Aug Sep Oct Apr`, with two chips both labelled `Apr` and twelve months between them.

Both are now corrected in the app, and this is what the correction needed that the design system does not publish.
No component is added and no token moves.

## The rule the app applied

**A bare month names a month only where the surface cannot span a year.**

That is the same rule the product already keeps one level down, which `apps/app/src/day/calendar.ts` states as a weekday naming a date only where the surface it sits on is bounded to a week.
A card, a window bar and a garden row are all bounded to less than a year, so `19 Apr` could only ever be one April and no year form was ever needed.

Two consequences follow and both are choices rather than deductions.

Every label on a surface that spans more than one year carries its year, including the labels that are inside the year the reader is standing in.
The alternative is naming only the years that are not this one, which is a convention a gardener has to learn from a surface that never explains it.

Today's own date is part of the span being measured.
A book whose entries are all in 2026, read in 2027, is a book that crosses a year for the person reading it.

**What is asked:** confirmation of the rule, or the system's own.

## 1. The date vocabulary has no year form at all

`packages/domain/src/clock.ts` holds the product's date forms, and `dayAndShortMonth` is the one a gardener reads.
None of them names a year.

The app added two, marked as extensions where they are written:

- `yearOf`, which is the four-digit year, used on the sheet's own headings where there is room for it.
- `shortYear`, which is `'26`, used on the diary strip where there is not.

**What is asked:** both forms, or confirmation of these two.

## 2. The apostrophe on the elided year is load bearing

The strip has room for two or three characters under a month and not for four.

A bare `26` under `Aug` reads as the twenty-sixth of August, which is exactly what the diary's own date margin one row below draws: a numeral over a `labelSmall` line.
So the elided form keeps the apostrophe, and the two stacks are told apart by it.

**What is asked:** confirmation, or a form that does not collide with the date margin.

## 3. The strip's year is a second line, and the measurement says why

`component-surfaces.html` draws the strip as equal shares of the content block and states no room for anything under a month.

At the 360dp floor the container is `layout.containerMin` at 300 and the strip spends `layout.screenGutter` each side and `space.2xs` between chips, so a strip of eight months leaves 29dp a chip.
Measured on the face the visual harness pins:

| Drawn                      | Width   |
| -------------------------- | ------- |
| `Aug`                      | 27.48dp |
| `Aug '26`                  | 49.65dp |
| `Aug 2026`                 | 61.94dp |
| `'26` alone                | 19.29dp |
| `Jul`, the narrowest month | 24.57dp |

So no inline form fits, and the year goes on a line of its own.
The elided year is narrower than the narrowest month at every reading, which makes it an invariant rather than a judgement: the year line can never be what decides how wide a chip has to be.
`apps/app/src/diary/book.test.ts` holds both figures.

**What is asked:** the second line, or the arrangement the system wants instead.

## 4. The sheet's range heading says one year once

A range whose two ends share a year reads `June to August 2026` rather than `June 2026 to August 2026`.
A range that crosses one writes both ends out, `November 2026 to January 2027`, because that is the case the year is there for.

`component-surfaces.html` publishes the collapsed range as `June to August` and says nothing about a year on either side of it.

**What is asked:** confirmation of the shortened form, or the system's own.

## 5. Nothing changes on a surface inside one year

Every claim above is conditional on the surface spanning more than one year, and the overwhelming majority do not.
A sheet and a strip inside one year are drawn exactly as they were.

That is stated here because it is the half a reader of the cards would otherwise have to infer, and because it is what makes the addition safe to publish: nothing a gardener has already seen moves.
