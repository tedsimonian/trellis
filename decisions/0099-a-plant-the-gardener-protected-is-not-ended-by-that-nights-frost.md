# 0099 — A plant the gardener protected is not ended by that night's frost

This amends `decisions/0046`, which ruled out covering a tender plant against its autumn frost to keep
it going. A gardener who tapped Done on "Cover the lettuce" saw the lettuce ended that night anyway.

## What was chosen

- Done on a bring-in card keeps the plant through that night. The plant was indoors.
- Done on a cover card keeps the plant through that night too, and the next morning the app asks
  "Did the lettuce come through the frost?". Yes leaves it growing. No ends it as died, the same as
  saying it died from its menu.
- A night kept this way is not a frost night for that plant. The autumn ending reads the next night
  that is, so the plant ends on a later frost the gardener did not protect it from.
- The phone keeps the nights on the plant as `frost_nights_kept`, and the cover nights not yet asked
  about as `frost_cover_unchecked`. The Done sets both, and Yes clears the second.
- Only an autumn night counts, by `isAnAutumnNight`. A spring cover keeps nothing and asks nothing,
  because only the autumn ends a plant.
- Only the plants the card named are kept. A cover card names the plants in its container that need
  cover and stay out. A bring-in card names the plants carried in. Any other plant in that container,
  such as a tomato on a last-picking card or a hardy kale, is not kept and not asked about.
- The question comes the morning after and stands 3 days. If it goes unanswered the plant stays kept.
  The question is outside the volume caps, as a stage check-in is (`decisions/0098`).

## What this rules out

- Ending a plant on a night the gardener said they protected it.
- Asking after a bring-in. The plant was inside.
- Asking after a spring cover.

## What this leaves open

- Both fields are kept on the phone only, as `kept_growing_on` is. A phone restored from the account
  has no protected nights, so the weather ends the plant again.
- A Done changed afterwards to Not today does not take the night back.
- A plant the app ended before the Done was tapped stays ended.
