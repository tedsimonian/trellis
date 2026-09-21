# 0015 — Frost belongs to what faces the outdoor night

`data/enums/exposure.yaml` has `outdoor`, `greenhouse` and `indoor`, and exposure reached four
suitability decisions. None of them was frost. Every frost-anchored date and the growing season
length were applied to every space alike, so an indoor gardener's shortlist came back with almost
everything marked `will_struggle` on `runs_past_your_season` or `too_late_this_year`.

Card generation already asked. `facesTheOutdoorNight` decides whether a weather card is drawn at
all, so an indoor gardener never got a frost cover card. Only the suitability checks failed to ask,
and that was the whole fault.

## Indoors the season-length check does not run

`seasonLengthMet` compared a crop's `days_to_maturity.max` against `growing_season_days`, which is
the autumn median minus the spring median. It is a frost-to-frost number and it means nothing on a
windowsill. Indoors the check returns met, and `tooLateFor` raises nothing, because there is no
autumn frost to be too late for.

Day length is the honest indoor bound. Nothing in this repository turns a latitude into hours of
daylight, so the indoor season is left unbounded rather than bounded by an invented number.

## Indoors a sowing window is open all year where the plant stays

`sowWindowsWhereItGrows` in `packages/task-engine/src/dates.ts` is the direct sowing window: the
sowing that happens where the plant will finish. Indoors it is the whole calendar year, dated
`frost_free_here`.

Where the plan is to start under cover and plant out, the frost anchor stays. The anchor follows
where the plant ends up, not where the seed tray sits, so `indoorSowWindow`, `plantOutDate` and
`hardeningOffOpens` are unchanged and `dateFromLastFrost` keeps its meaning for that route.

## A greenhouse keeps outdoor frost dates and gets no numeric extension

The spring floor and the autumn anchor exist to keep a tender plant alive, and a structure measures
about one degree Fahrenheit above outside air at dawn. `facesTheOutdoorNight` already returns true
for a greenhouse, so nothing about its dates moves.

A structure genuinely buys two to six weeks of season. The published range is three to eight and
the warming fades to nothing in mild weather, so no offset transfers between climate cells. That is
worth saying in words — a greenhouse buys weeks and is not frost free — and it is not worth putting
in arithmetic. A heater does not change this either: `heaterCoversNight` decides tonight's card, and
feeding a set point into season arithmetic would repeat the same mistake somewhere new.

## A stored climate cell is never adjusted for a structure

A cell describes the place, not the space. One garden can hold an open bed and a greenhouse, and
they share a cell. Any structure adjustment belongs where the space is read, never in what is
stored. This sits beside the rule that a cell is never stored after `guardFrostDates` has run.

## What this leaves open

The sowing card path still anchors on frost indoors. `nextSowWindow` and `lastOutdoorSowingWindow`
feed the `sow.direct` rule, which only runs where `canHoldAFinalPosition` is true, and that is false
for every indoor space today. So the card is never raised indoors and the dates behind it are never
read. Opening an indoor final position is a separate question and it carries these two functions
with it.

How a struggle is worded once exposure is a real input is also still open. `firstUnmet` shows one
reason and the wording assumes open ground.

The shortlist's season bar is still frost-anchored indoors. `seasonSpanFor` and `shortlistOpensOn`
in `apps/app/src/garden/span.ts` take no exposure, so the bar is anchored on the last spring frost
and measured against `growing_season_days`, and the line saying when the shortlist opens is worded
from the same anchor. Both need exposure passed in from the screen that draws them, so this moves
with that screen and not before.
