# 0040 — A tender plant ends on the frost the weather shows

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

- The first night in the frost band a frost card is raised for is the frost night. The plant ends
  the morning after it.
- Once the average date has passed, a day the weather says nothing about, or gives no frost answer
  for, counts as the frost night. A phone with no weather at all ends the plant on the night of the
  average date, as before.

The same night is what the away screen and the diary name for a plant that did not make it.

## The last picking

When the forecast shows that night, the frost card for a container holding a tender plant at its
picking stage is `frost.protect.last_picking`, not a cover card. It names every such plant in the
container and asks for everything worth having to be picked before the frost. It is the same job as
the cover card, so it moves and is withdrawn with the forecast as a frost card does.

## What this rules out

- Covering a tender plant against its autumn frost to keep it going. The plan ends it either way.
- A store of observed weather on the phone. The forecast history is what it reads.

## What this leaves open

- A tender plant not yet at its picking stage still gets a cover card, and is still marked failed
  the morning after the frost.
- If the app is not opened for longer than the forecast reaches, the plant can end on a day the
  weather never answered, even though a later forecast would have shown no frost.
