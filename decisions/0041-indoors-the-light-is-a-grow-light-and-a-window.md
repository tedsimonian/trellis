# 0041 — Indoors the light is a grow light and a window

Indoor setup asked how many hours of direct sun the space gets, as it does outdoors. Nobody can count
that for a windowsill, and it is not what decides whether a plant grows indoors. The crop records
already say what does: `indoor_viable` is `yes` for a crop that crops on a bright windowsill and
`yes_with_grow_light` for one that needs added light. The space already had a column for it,
`grow_light`, and every space was written `'none'` because nothing asked. So the one crop marked
viable indoors, basil, was offered to every indoor gardener on terms its own record refuses.

## What setup asks indoors

Two questions take the place of sun hours: which way the window faces, and whether there is a grow
light. Outdoors and in a greenhouse sun hours are still asked.

- The window's direction is stored as `aspect_degrees`, the column the space settings already read
  as "Facing". Whether there is a window at all is stored as `has_window`: false for "There's no
  window", true for a direction, and null for "I don't know". The settings show "No window" when
  it is false.
- The grow light is stored as `grow_light`: `'none'` for no, `'primary'` for a grow light with no
  window, and `'supplemental'` for a grow light beside a window. The space settings can switch it
  on and off, and switching it on where there is no window writes `'primary'`.
- Indoors no sun hours are stored. Absent is not zero: invariant 10.

## What the answers decide

`indoorLightMet` in `apps/app/src/garden/conditions.ts` judges light indoors, under the label
"Light":

- A grow light meets every crop.
- With no grow light, a `yes_with_grow_light` crop needs one. It may struggle, and the gardener can
  still grow it anyway.
- A `yes` crop is met, and so is a `'no'` crop: a grow light would not bring it indoors.

The window narrows nothing. It is stored and shown.

`'no'` is still refused by `spaceTypeMet` as it was, and still can be overruled. A shortlist that
offers nothing indoors is short of light when every struggling crop that is not `'no'` needs a grow
light.

## Which crops grow indoors

Nine more crops are `yes_with_grow_light`, each on a tier 1 source that names it growing indoors:
lettuce, spinach, kale, mustard, Swiss chard, radish, carrot, pea and cherry tomato. Basil keeps the
value and now cites it. None is `yes`. The sources disagree on whether a window is enough: Utah
State, Illinois and Virginia Tech say a south or west window works, and Minnesota, Maryland and
Vermont say lights are needed or better in winter. An indoor plan runs through the winter, so each
record takes the stricter reading and says so in a conflict note. For cherry tomato they agree:
fruiting crops need added light in winter.

Sweet pepper stays `'no'`: the sources speak of small-fruited and hot peppers, not sweet ones.
Spring onion stays `'no'`: the sources only regrow bought bulbs in water. Marigold stays `'no'`, and
nothing tier 1 was found for the rest.

## What this leaves open

- No `light.adjust` task is generated. The sources give hours under a light and a height above the
  plants, but no crop record carries them, and a task needs a curated figure.
- Indoor spaces set up before this were written `'none'` without being asked. The gardener can
  say they have a grow light in the space settings, but nothing asks them to.
