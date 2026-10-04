# 0039 — Indoors a plant keeps no outdoor season

`decisions/0015` opened indoor direct sowing to the whole year and kept the frost anchor everywhere
else, on the rule that the anchor follows where the plant ends up. Indoors the plant ends up
indoors, so by that rule the anchor never applied. It was still read. An indoor tray of tomatoes was
held for the outdoor plant-out date, a bought plant waited for fourteen days outside, a pot of
lettuce on a windowsill waited for the outdoor soil to warm, and setup drew a frost season bar and
said "starting in April". The cards said "Sow basil outdoors".

A space that does not face the outdoor night has no outdoor season. `facesTheOutdoorNight` is still
the one question, as in `decisions/0015`, and the answer now reaches every date and every card.

## What an indoor plant is timed by

- **Sowing.** Both ways of starting from seed are open all year. `indoorSowWindow` takes the
  exposure, and indoors it is the calendar year with no plant-out date.
- **The outdoor soil.** Nothing indoors reads it. A sowing is not held on it, and the route offer
  does not say the ground is too cold.
- **Moving a seedling to its container.** No frost date and no hardening off. It moves once it has
  reached the stage its crop record puts before transplanting, and once the lead in
  `sow_indoor_weeks_before_transplant` has passed since it was sown. The lead is how long the
  record says a seedling grows on before it is moved, so it is the plant's need and not the
  season's. A seedling that fills its tray first is still potted on.
- **Bought plants.** Needed now, with no days outside, dated against the calendar year as an indoor
  sowing is.

## What a gardener sees

- Setup draws no season bar for an indoor space, says the plants can start any time, and does not
  list "Time before frost" as a condition that works.
- A card says where the plant grows. Sowing has a version for an outdoor bed, a planter outdoors,
  a greenhouse and indoors. Starting seeds indoors says where they go next. A move indoors is
  "Transplant", with no frost in it. The pot-on card no longer names the container the plant ends
  up in.

## A greenhouse keeps the outdoor season

Nothing here changes a greenhouse. It keeps the frost dates and the outdoor soil of
`decisions/0015`. Only its words changed: it sows seeds rather than sowing outdoors, and its
seedlings move into the greenhouse rather than outside.

## What this leaves open

- What bounds an indoor season. `decisions/0015` named day length, and the grow light is not asked.
- Watering indoors. No rule raises it.
- The date a support is bought for still reads the frost plant-out date indoors, in
  `finalPositionFor`. It reaches only a plant not yet started.
- `canBeBoughtAsPlants` still asks for the hardening and plant-out figures indoors.
- Spacing in a container, and an amount of water for a planter rather than a bed.
- Crop check-in prompts that say "along the row". They are crop record text and ship with
  `crops:publish`.
