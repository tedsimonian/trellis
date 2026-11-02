# 0066 — A bed is watered as a whole

A bed outdoors or in a greenhouse gets one water card a day, sized for its thirstiest due crop.
Watering that is due is never refused by the pass, daily or open-task caps.

This amends `decisions/0044`. Picked on scenario audit 3, items G2, W3 and 1b, and the life-events
audit, gaps 7 and 8.

## What 0044 said that no longer holds

`decisions/0044` left beds with one water card for each crop in each bed. The scenario audit found
that asked for up to 2 1/2 in of water on one bed in a day, and stacked up to four cards on one bed.

## Why

- A bed is watered as a whole. One card, sized for the crop that needs the most, waters every crop
  in it.
- A missed watering harms plants. A big bed, or a gardener back from a trip, lost water cards to
  the open-task cap.

## What it chose

- A bed with one due crop keeps that crop's card. A bed with several gets `bed_mixed`, naming the
  crops. When the names do not fit the headline, it names the bed.
- Outdoors, when a due crop has consistency faults at its stage, the card is the keep-it-even
  variant and names those faults.
- A watering card counts against none of the pass cap, the daily release cap and the open-task cap.

## What it rules out

- More than one water card for a bed on one day.
- Adding up the water each crop in a bed wants.
- Holding back due watering for a cap.

## What stays

- Indoors, seedlings are still watered per crop in each container.
- Planters still share one round, as `decisions/0044` says.
