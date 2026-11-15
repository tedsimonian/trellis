# 0111 — A stated run shorter than the ramp is drawn at its shortest

This amends `decisions/0106`, which kept a run the crop record states as shorter than 9 days as
stated. Broccoli states 7. The ramp cannot draw 7 days, so the engine held the run while the buy
card still promised 7 days of hardening off. The plants got none.

## What was chosen

- A run the crop record states as shorter than the shortest run the ramp can draw (9 days) is read
  as that shortest run. `statedRunDays` in `packages/task-engine/src/hardening.ts` holds the rule.
- It holds for every planting, bought or raised from seed, and everywhere a run's length is read:
  the buy card, the harden-off cards, the run length the app counts, and the last day a bought plant
  can still be bought.

## What it rules out

- A crop that states a hardening run and gets none.
- A buy card that promises a run the engine will not draw.
