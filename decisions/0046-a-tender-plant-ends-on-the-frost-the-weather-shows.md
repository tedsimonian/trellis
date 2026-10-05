# 0046 — A tender plant ends on the frost the weather shows

A tender plant outdoors, or in an unheated greenhouse, ended on the average first autumn frost date,
whatever the weather did. In Minneapolis in 2027 that is 14 October. The real first frost came on
24 October. The last tomato, basil and courgette cards came on 12 and 13 October, the plants were
marked over, and nothing was said for ten days of picking. No card came on the frost night.

## What the phone keeps

The phone stores one forecast. A refresh replaces the days from today on and keeps the stored days
before today, so each past day holds the last forecast made for it. Trimming keeps those days back
to the start of the season. As long as the app is opened every couple of weeks, the phone holds a
weather history from spring to today, and no new store is needed.

## How the end is found

`firstAutumnFrostNight` walks that history and the forecast ahead from midway between the average
last spring frost and the average first autumn frost. A frost earlier than that midpoint is a late
spring frost and does not end anything.

- The first night in the high frost band, or a day before the current forecast whose last forecast
  low for that night is at or below freezing, is the frost night. The plant ends the morning after
  it. There is no observation feed, so that last forecast low is the best evidence the app has. The
  current forecast starts on the phone's day, the same day the forecast was spliced on. A night in the
  elevated band, where one model in four calls a frost, still gets the cover and last-picking cards
  but does not end the plant.
- A day the forecast gives no frost answer for is skipped. It is not taken for the frost night.
- A run of nights the stored weather holds no row for, before the first day of the current
  forecast, ends the plant if the run reaches past the average date and the gardener was away for
  it. Away is what the away notice says: the app was not opened for a week or more, and the nights
  that count are the ones after the last open before the absence. A night the gardener opened the
  app through is silence, today or later, so a row the forecast left out never ends a plant on its
  own. A day held with no frost answer is never part of such a run. The plant ends the night after
  the last clear night before the run, and never before the average date, and records that clear
  night. A run that ends before the average date keeps the plant. The away notice's open record
  says when the absence began, so the phone stores nothing new for this.
- When no answered night ends the plant, the plant ends the night after the last answered day,
  and never before the average date. No forecast gave that night, so the plant records the last
  clear night instead of a frost date. A phone with no answered day at all ends the plant on the
  night of the average date, as before.
- On opening the app, plants are not ended on the weather until the forecast refresh has finished or
  failed, so a stale forecast does not end a plant a fresh one would have kept.

The plant records the day it ended, and the account keeps that day and the last clear night beside it, so a phone restored from the account names the same night. That day, not the weather, is what the away screen and the
diary name for a plant that did not make it, so trimming old forecast days cannot move it. When the
plant recorded a last clear night, they say it ended some time after that night, and name no frost
date. Only the away screen, which shows after a reported absence, says it ended while the gardener
was away. The diary cannot see the open record, and the forecast may simply have run out.

## The last picking

When the forecast shows that night, a tender plant at its picking stage gets
`frost.protect.last_picking`. It names every such plant in the container and asks for everything
worth having to be picked before the frost. It is its own job, apart from the cover card, and stays a
frost card, so it moves and is withdrawn with the forecast. Any other plant in the container that
needs cover still gets the cover card for the same night. The picking card takes the place of the
picking plant's cover card only on a high-band night, the one that ends it. On an elevated night the
plant may come through, so it gets both.

## What this rules out

- Covering a tender plant against its autumn frost to keep it going. The plan ends it either way.
- A store of observed weather on the phone. The forecast history is what it reads.

## What this leaves open

- A tender plant not yet at its picking stage still gets a cover card, and is still marked failed
  the morning after the frost.
- If the app is not opened for longer than the forecast reaches, the nights in between are never
  answered. The plant ends some time after the last clear night, though there may have been no frost.
- The away notice keeps only the last open, so an absence is judged on the day the gardener comes
  back. A row the forecast left out during that absence is read as an away night too.
