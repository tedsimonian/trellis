# 0054 — The weekly budget cannot hold a job back for ever

A space gets one harvest card a day, naming every crop that is ready. A job the weekly budget has
held back for seven days is released over the budget.

## Why

- At ten minutes a week the budget allows two jobs. Harvest and planting out count against it, so
  the tomato got no harvest card all season, and a heated greenhouse pepper was never planted out.
- One card per ready crop spent the budget on one crop and starved the rest.
- Watering, sowing, frost and heat are already outside the budget. Exempting harvest and planting out
  as well would remove the budget as a limit, which is why it jumps after a week instead.

## What it rules out

- A harvest card per crop. The card carries `planting_ids`, as the planter watering card does.
- A job waiting more than seven days on the weekly budget alone.
- A hold clock kept only on the phone. The phone replay and the engine pass both fold the same
  history, so the same job jumps on the same day.

## What stays

- The round counts as one job in the week.
- A crop already on an open harvest card is left off the next one.
- The last-of-it answer is offered only on a card for one crop.
- Only a refusal for the weekly budget starts the clock. A job refused for another cap does not.
