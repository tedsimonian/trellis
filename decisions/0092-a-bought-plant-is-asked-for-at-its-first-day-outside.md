# 0092 — A bought plant is asked for at its first day outside

A bought plant was asked for four weeks before the plant-out and due two weeks before it. Those are
the seed lead times, and a seed keeps. A live plant needs light and water, so it sat in a pot for
weeks and was moved to a bigger pot on the way. Three smaller faults sat beside it. A night out was
asked on a night too cold for a tender plant. The date a card promised for planting out ignored the
cold nights the forecast already showed. A weekly cap could cut "Get a stake" and still ask for
"Put a stake in".

## What changed

- **Buy list.** The card for bought plants opens `BOUGHT_PLANT_LIST_LEAD_DAYS` before the first day
  of hardening off and is due on that day. Seed, potting mix and supports keep the longer leads. A
  plant that goes straight into a greenhouse, with no hardening, is dated from its plant-out, and
  its card names the day the plants go in. Until that day either card sits outside the weekly cap
  and does not use up the week. A held card waits a week before it jumps the cap, which is longer
  than the window, so a full week would push back hardening off and the plant-out. Once the day
  has passed, the card counts like any other.
- **Pot-on.** A bought plant is never potted on, in any space. It comes in a pot sized for it. A
  bought plant is one whose plant mark is `have_it`, which the buy card sets. A seedling the
  gardener added as already growing has no such mark and is still potted on.
- **A night out.** "Leave it out overnight" is held when tonight's low is under 7.2 C (45 F) for a
  crop whose frost tolerance at its stage is `tender` or `very_tender`. The floor is the one the
  daytime step already uses. Other crops keep the frost check alone.
- **The promised date.** A hardening card's planting-out date steps through the remaining days
  against the forecast. A day held for frost, or for cold on a night out, pushes the finish by a
  day. The plant-out then waits as long as the frost hold of `decisions/0059` would.
- **A card to get a support.** A planted-out plant still wants its support until its support job
  is done or the gardener has said they have one, as long as a stage still ahead of it is
  supported and the autumn frost has not passed. So "Get a stake" stands beside "Put a stake in", goes first, and counts toward the
  weekly cap like any other card. When the cap cuts it, it cuts the job too.

## What it rules out

- A bought plant that waits more than a few days between the shop and the first day outside.
- A figure for cold per crop. The record has none. `decisions/0051` rules one out for the same
  reason, so the floor is one figure for every tender crop.
- A support job asked for with no card to get the support, unless the gardener has one. A plant
  added after the season's last planting-out day can still get its support job with no buy card,
  as before.
- A card to get a support that sits outside the weekly cap.
