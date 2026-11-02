# 0063 — A seed card waits out the heat with its sowing

Picked on the scenario audit, gap G4. Phoenix autumn beans got "Get bush bean seeds" with "After this
date, it's too late to sow this year" on the last day of the window, while the heat limit of
decisions/0065-a-sowing-waits-out-a-hot-forecast.md held the sowing every day of it.

## What changes

A seed card for a direct sowing is held while the sowing is held for heat and the
heat covers every day left in the sowing window. The window must end inside the forecast, and every
day left must have a forecast high at or above the seed's limit within its own three-day lookahead.
When the window closes, the card is planned off the next window's opening with the usual lead.

## What stays

- A window that ends beyond the forecast keeps its card, because nothing says the heat lasts.
- A day missing from the forecast is silence, not a reason to hold.
- A card already released is not withdrawn.
- A growing-medium card is not held, because one fill serves every planting in the container.
