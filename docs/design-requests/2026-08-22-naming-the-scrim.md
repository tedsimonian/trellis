# Naming the scrim: what a screen reader is told about the only way off a sheet

**A record of what was asked on 22 August 2026, and not a statement of how the product behaves now.**
The ask below is never corrected as the product moves, so read a present-tense sentence in it as the present tense of that day, and an answer that has landed since is added beside the ask rather than folded into it.
Where this file and the design system or the code disagree, they are right, because they are what is maintained.
`docs/design-requests/README.md` is the convention, and an answer that has landed is recorded above the asks, at the ask it answers, or at the foot.

Staged for hand-back to the design project.
Nothing here was written into the design system: firstmate owns every write to it.
Each item names the card it belongs beside, what the app does today, and why.

Raised 22 August 2026, naming all three of the sheet scrims the app drew that day.
The control sweep named two of them, the day picker's and the season's; the group count on the Garden tab is the same omission and was found beside them.
That sweep's own findings are in `data/trellis-every-control-does-something/report.md` on the firstmate box.

A fourth sheet joined them on 3 September 2026, when the captain's playtest moved the daily message's hours off the screen and onto one, and it took a name of its own by the same rule.
A fifth joined on 5 September 2026, when the same playtest's answer about the weekly time budget moved that question's own answers onto a sheet as well, on both of the surfaces that ask it.
The two share one drawing, `apps/app/src/ui/pick-sheet.tsx`, and they do not share a name, for the reason the whole of this document gives: what the gardener is leaving is a fact about the question rather than about the drawing.

**One of the original three went on 3 September 2026, so the app draws four sheets and this document holds five wordings.**
The captain's playtest took the drawing off the Garden tab, so the group count is a block of a plant's own pushed screen rather than a sheet over the space, and `Close and keep the count` went with the scrim it named.
The day picker's and the season's are unchanged and both still carry their own wording.
What the system is asked to settle below is unchanged too, and the group count is why: it is the case that proved one string cannot be true of every sheet, so it is kept here as the evidence for asking rather than as a surface to answer about.
`docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md` is what the Garden tab draws now.

## The one question behind all five

The system already settles two halves of this and leaves the third open.

It settles the surface: `component-surfaces.html` gives the sheet to "a detail that should not lose its place", and says of the Garden tab that a sheet "keeps the space you are in named above the sheet".
It settles that a sheet carries no close control: the scrim is how every sheet in this product goes away, because a button on the sheet would compete with the answers on it for the one thing the gardener is looking at.

What it does not publish is a name for the scrim.
`component-controls.html` requires a label on every icon-only control, and a scrim is the case one step further along: it carries no icon and no words at all, so there is nothing on it for a reader to fall back to.

That makes this the sharpest place in the product for the omission to land.
Where a control is unnamed and the surface has other ways off it, a gardener who cannot see the sheet edge loses a shortcut.
Here the scrim is the whole of the way out, so until 22 August 2026 all three sheets announced their only exit as "button", with nothing said about what pressing it would do.
Android's own back gesture still reached the same handler, so nobody was trapped, but nothing on the surface said so.

## What the app wrote, and what each wording has to be true about

The app wrote the plainest thing that is true on each sheet rather than one shared string, because the five sheets are left in three different states and a single label would be wrong on four of them.
Each is a named constant in the copy module the sheet already reads, marked as an extension, and each is a one-line edit to change.

| Sheet                                            | The wording                               | What it has to be true about                                                                                                                  |
| ------------------------------------------------ | ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| The list of days a late completion is filed from | `Close without answering`                 | The sheet asks which day the work happened, and leaving it files nothing, so the question is still owed afterwards.                           |
| The group count on a space                       | `Close and keep the count`                | This sheet has no confirm: each press of the counted field is already the change, so leaving it keeps what it says rather than discarding it. |
| The hour the daily message arrives at            | `Close and keep the hour`                 | The same state one screen over: pressing an hour is already the change, so leaving it keeps the hour that stands.                             |
| How much time the gardener's week holds          | `Close and keep the time you have`        | The same state again, on the two surfaces that ask it: pressing a band is already the change, so leaving it keeps the band that stands.       |
| The whole season, over the day                   | `Close the season and go back to the day` | The season is drawn over the day rather than in place of it, so leaving it puts the day back rather than moving the gardener somewhere new.   |

The rule the five share is that each states the act rather than the shape.
"Scrim", "overlay" and "dismiss" all name the thing being pressed; a gardener who cannot see the sheet needs to know what happens after the press, and on the group count in particular needs to know that nothing is being thrown away.

The second wording is the one that could not be borrowed from the first.
"Close without answering" is true of the day picker, which files nothing until a day is picked, and false of the group count, where every press has already landed.

## What the system needs to settle

**Whether the scrim gets a published name at all, and whether it is one name or one per sheet.**
The app's reading is that it has to be one per sheet, because what the gardener is leaving differs, and the group count proves it: a single string cannot be true of a sheet that files nothing and a sheet whose every press has already been kept.
If the system would rather publish one name for the scrim and change the group count so that it, too, files on a confirm, that is a different answer and this is the item to give it on.

**Whether these five wordings are the system's voice.**
They were written locally because no card writes them, and the app deliberately did not argue the shape: it wrote something true so that the system has real copy to correct rather than an absence to fill.
`voice-rules.html` is what they were held against, and none of them names a route, an identifier or a control that is not there.

**Where the rule belongs once it is settled.**
The app's suggestion is `component-surfaces.html`, beside the sentence that already says a sheet carries no close control, because that sentence is what makes the name load bearing.
A reader who has just been told there is no close control is exactly the reader who then needs to know what the scrim does.

## What the app did not do

It did not add a close control to any sheet.
That would answer the accessibility finding by reversing a settled design decision, and the season sheet's own test counts its controls for exactly that reason.

It did not draw anything.
No colour, no size and no pixel moved: all four labels are read by a screen reader and by nothing else, so there is no capture to compare.
