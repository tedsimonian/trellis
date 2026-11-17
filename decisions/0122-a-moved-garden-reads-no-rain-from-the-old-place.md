# 0122 — A moved garden reads no rain from the old place

A gardener who moves the garden can keep a rain gauge, marked Coming with me. Moving keeps the same
`locations` row, so the gauge's days from the old place still matched the new garden, on the phone
and in the engine. A wet week in the old town held back the watering cards in the dry new one.

## What was chosen

A move stamps the day on the place. `locations.moved_on` is set by a trigger whenever the
coordinates change, to the place's own local day. The engine reads only sensor days after it.

The phone keeps its own move day with the sensor days it holds, set when the gardener taps Move,
and drops the days on or before it from every later read.

The move day itself belongs to neither place: a gauge carried that day recorded some of both.

## What this rules out

A kept gauge's rain from before the move planning the new garden, on either side.

A sensor left behind is removed, as before, so its days go with it.

## What this leaves open

A garden that moves twice in one day keeps the second day's stamp. Nothing is lost by that.
