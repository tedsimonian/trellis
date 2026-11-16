# 0117 — A day's buys are one card each for seeds and for mix

This extends `decisions/0071`. A new garden of seven plants listed five seed buys and three
potting-mix buys as eight cards, before any sowing.

## What was chosen

- The day screen joins its open seed buys into one card, "Get seeds: carrot, lettuce, pea". Past
  the headline limit it reads "Get seeds for 6 plants" and the body names them.
- It joins the open buys of one growing medium into one card, "Get potting mix for 3 planters",
  with the litres added up in the gardener's unit.
- The card takes the earliest close of its buys. It sits where the first of them sat, so it is
  still above every sowing it serves.
- A buy released after the day was listed joins the open card. The card keeps the id the day
  listed it under, so it stays on the list.
- One answer on the card is written for every buy inside it, so each still settles its own
  planting. Buys answered the same way join into one answered row. When one buy is answered apart,
  the card of the rest sits just after it, so it keeps its place on the day list.
- The mix card counts planters, not records: a record of three pots counts three.
- Only the day screen joins them. The tasks, the garden and the diary still hold one task per buy.
- Bought plants and supports stay one card each.

## What it rules out

- A card that hides a buy: a buy answered apart from the rest stays a card of its own.
- A new template, task or answer kind for the joined card. `withBuysBundled` in
  `apps/app/src/day/buys.ts` draws it from the tasks it holds.
