# 0095 — Bought plants that start together harden off together

Extends `decisions/0092`. Picked on scenario audit 5, N9.

Each bought crop was asked for at its own first day outside, so each crop began its own run. In
Fairbanks a gardener with an hour a week had three runs going on one day: tomato, cabbage and kale.
Three sets of trays went out three times a day, and hardening cards doubled.

## What changed

- **One start.** Bought plants in one space whose first days outside fall within a week of the
  earliest of them start on the latest of those days. No crop starts before its own day, so none
  finishes hardening before it is safe to stay outside. The buy cards for them are due that day,
  and one hardening card covers them all. Crops further apart keep their own start.
- **Own plant-out.** Each crop still goes in the ground on its own day, and its transplant card
  keeps that day. A shared card and its check-in name a planting-out date only when every crop on
  it plants out on the same day. Otherwise they leave the date out, since one crop's day would be
  wrong for the other. Only bought plants merge across plant-out days. Plants raised at home keep
  the plant-out day in their round, as before.
- **Which plants count.** Only bought plants that will still harden off here and have not begun
  set a shared start. A bought plant already in the ground, one not raised under cover, or one
  whose run is under way, does not.

## What it rules out

- A run for each bought crop when their starts lie within a week of each other.
- Starting a crop's run before its own first day outside to meet another crop.
