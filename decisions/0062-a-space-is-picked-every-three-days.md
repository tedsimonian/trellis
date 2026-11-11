# 0062 — A space is picked every three days

A space gets at most one harvest card in any three days. When a card is released, it also names
every planting that will be ready within three days, so the gardener picks about every three days.

This amends `decisions/0056`.

## What 0056 said that no longer holds

`decisions/0056` gave a space one harvest card a day. Crops that ripen on different days, and
repeat-pick crops that stay ripe, then gave a harvest card every day.

## Why

- A gardener picks a bed in one go. A card a day for one more crop is noise.
- Holding each planting on its own clock kept crops that ripened on different days on different
  cycles, so the space still got a card on two days out of three. The hold is on the space.

## What it chose

- No harvest card in a space while another harvest card there started within the last three days.
  Ticked or not, the hold is the same.
- When a card is released, it adds every active planting that is ripe, or will be within three days
  by its stage's shortest duration.
- A planting is added early only before that shortest duration has run. From then on the ripeness
  question decides, and a "Not yet" answer keeps it off the round.
- A crop harvested whole (single cut, lift whole, dig) is never added early. Completing a card marks
  every planting on it harvested, so an unripe root crop would be ended.

## Amended: a crop lifted whole has its own card

Done on a round marks every plant on it as picked, and a lifted-whole crop is ended by that. So a
crop harvested whole (single cut, lift whole, dig) is never on a round. When one is ripe, it gets a
card of its own on the same pass as the round, and only the round holds the space for three days.
A crop lifted whole that is ripe in a space with others lifted whole is asked for one at a time.
Lift-whole and dug crops are asked for as "Lift the carrot", and the card says they won't grow back.
Single-cut crops are asked for as "Cut the cabbage", and the card says to cut all of them.

## What it rules out

- A round in a space on two days within three.
- A per-planting harvest hold.
- Pulling a whole-plant crop before it is ready.
- Naming a crop on every round for weeks while the gardener says it is not ripe.

## What stays

- A crop already on an open harvest card is left off the next one.
- A card for a single ripe crop with nothing due soon still offers the last-of-it answer. A round
  does not.
- A crop ripe while the space is held waits for the next round, up to three days.
