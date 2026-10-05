# 0042 — A greenhouse keeps the season its heater gives it

`decisions/0015` gave a greenhouse the outdoor frost dates and no numeric extension, and
`decisions/0039` kept that. So a greenhouse got the same dates as an open bed. Its sowing waited on
the outdoor soil. A vent card came every day, and the condition card quoted exact temperatures
though no gardener had been asked whether they could read one. This reverses the extension part of
`decisions/0015`. The rule that a stored climate cell is never adjusted for a structure stands.

## Setup asks two questions

A greenhouse now asks "Is it heated?" and "Is there a thermometer in it?". Neither asks for a
number. A heated house arrives with no set point, so `set_point_iff_heated` is replaced by a
constraint that refuses a set point only on an unheated house. Settings gains a Heater row beside
the thermometer and the vents.

## Which dates a space keeps

`calendarOf` in `packages/domain/src/garden.ts` names one of three calendars for a space.

- **Outdoor.** An open bed or a planter outdoors keeps the frost dates of its climate cell.
- **Unheated greenhouse.** The spring frost band moves 14 days earlier and the autumn band 14 days
  later, so the season is 28 days longer. `decisions/0015` gives two to six weeks as the published
  range and says no offset transfers between cells. A fixed, modest figure is chosen over none,
  because no extension at all told a greenhouse gardener their glass bought nothing. Two
  weeks sits at the low end of the range, so it errs towards a plant that is not lost.
- **All year.** A heated greenhouse is timed as indoors is in `decisions/0039`. A heater is read as
  keeping the frost out, so `heaterCoversNight` covers every night when no set point is given and
  no frost cover card is raised.

The shift is applied in `packages/task-engine/src/frost-anchor.ts` and nowhere else. Every date
function there takes the calendar and the stored cell, and the cell is never changed. The guard of
`guardFrostDates` has already run on the cell when the shift is applied, so the two never stack.

## Sowing in a greenhouse does not read the outdoor soil

The soil a greenhouse sows into is under the glass. The outdoor soil forecast says nothing about
it, so a greenhouse sowing is held only on its calendar, never on soil temperature. Its card states
no soil figure, thermometer or not.

## Temperatures are quoted only to a gardener who can read them

With no thermometer, the condition card is held: it is a temperature band to keep, and there is
nothing to keep it by. The vent card is still raised, from a template that names no ceiling.

## The vent card comes on hot days

A vent card is raised when the day is bright and the outdoor high plus the rise a vented house
keeps reaches the crop's vent ceiling. The rise an unvented house keeps is no longer read. The
card's window runs to the last day of that hot spell in the forecast, so one warm spell asks once.

## What this leaves open

- A released card built from a template this decision retired is cancelled by
  `supabase/migrations/0080_a_retired_greenhouse_card_is_closed.sql`.
- The server engine reads only released cards as open, so a vent card can be raised again on the
  next hot day of the same spell there. The phone keeps an answered card open until its window
  ends. The server cannot know a phone answer today: answers are keyed by the phone's own card id
  and never reach a server task. The gap stays until phone answers are linked to server tasks. The
  heat cards have the same gap.
- The thermometer reading card repeats about every two days, because the app never records a
  reading. A gardener who says they have a thermometer now sees it.
- Succession sowing is still timed outdoors only.
- A bought plant for an unheated greenhouse still counts hardening days.
- Whether a set point should ever narrow a heated house back towards the outdoor calendar.
