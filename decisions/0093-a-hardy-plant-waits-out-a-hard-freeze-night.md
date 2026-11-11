# 0093 — A hardy plant waits out a hard freeze night

Extends `decisions/0059`. Picked on scenario audit 5, N2.

A kale seedling in Minneapolis was told to go out in March with a low of -21°C forecast for the
next night. The outdoor hold in 0059 read the forecast only for tender plants. Every plant-out card
also said "The frosts have finished", which is false for a hardy crop set out weeks before the last
frost.

## What changed

- **Outdoor plant-out.** A plant whose frost tolerance at its stage is `half_hardy`, `hardy` or
  `very_hardy` is held while tonight or either of the next two nights has a forecast low at or below
  its killing low from `decisions/0054`. Nights the forecast does not reach count as silence.
- **The harden-off card.** The plant-out date it names moves past the same nights.
- **The line on the card.** Before the average last frost, that plant's card says "It can take a
  light frost now." From the average last frost on, it carries no weather line.
- **Tender plants.** They keep the 2°C hold from 0059. Their card carries no weather line or
  forecast clause, since they only go out after the last frost.

## What it rules out

A hardy plant is not held for a night between its killing low and freezing. Its record sets the
plant-out date for those nights.
