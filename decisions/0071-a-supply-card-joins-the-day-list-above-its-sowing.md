# 0071 — A supply card joins the day's list above its sowing

Extends `decisions/0064`.

A Get card that arrived after the day's list was stored went behind "More for today", while the
sowing it serves stayed on the list. The gardener was told to sow seeds they did not have yet.

## What changes

- A Get card, for seeds or potting mix, that arrives after the day's list is stored joins the list
  just above the open sowing it serves. `withSupplies` in `apps/app/src/day/listing.ts` does this.
- This is a third way a stored list grows, beside a weather task that arrives later and the
  "More for today" button.

## What this rules out

- Adding a Get card when its sowing is already answered.
- Adding a Get card when its sowing is not on the list.
- Listing a Get card below the sowing it serves.
