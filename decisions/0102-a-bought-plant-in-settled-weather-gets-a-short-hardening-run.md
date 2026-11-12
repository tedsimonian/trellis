# 0102 — A bought plant in settled weather gets a short hardening run

This amends `decisions/0092`, which dated the buy card from the crop record's full run and set no
other length. That figure is for seedlings raised indoors. A bought plant has usually spent time
outside already. A late-start Minneapolis gardener bought basil on Jul 22 and was told to harden it
for 14 days, a fifth of its season.

## What was chosen

- A plant the gardener bought, whose plant source is `seedling`, gets `BOUGHT_PLANT_SHORT_HARDENING_DAYS`
  (9) of hardening off when every night in the next `FORECAST_HORIZON_DAYS` days is settled. Otherwise
  it gets the crop record's run. A run the record states as shorter than 9 stays as stated.
- A night is settled when the forecast answered frost, no protective frost band applies, and, for a
  crop whose frost tolerance at its stage is `tender` or `very_tender`, the low is at or above 7.2 C
  (45 F). That is the cold floor of `decisions/0092`. Other crops keep the frost check alone.
- With no forecast row for the coming days, or no answer on frost, the night is not settled and the
  full run applies.
- One length is read everywhere a run's length is read: the buy card's date, when hardening off
  opens, the days the cards count, the plant-out hold, the frost cover for a hardened plant waiting
  to go out, and the late-plants check.
- A seedling the gardener raised from seed keeps the record's run.
- The length is read again each day, so it can grow with a cold night and shrink once the cold night
  has passed. A run that turns short partway never gives a gardener a sudden jump: the hours a
  step gives are capped at the hours the record's full ramp gave on the day just done, plus the
  largest published step (2 hours). The cap only lowers hours.

## Why 9

University extension services give no shorter figure for a bought plant. South Dakota State says to
start "at least one week prior to planting" for plants bought at a garden center, over 7 to 14 days.
Nebraska Extension (Lancaster County) says 7 to 10 days for transplants bought or home grown.
Maryland Extension says 5 to 14 days depending on the crop, and that it is "not as important" to
harden off pepper, squash, tomato and eggplant planted after any danger of frost.
Those sources hold a floor of a week or more for a bought plant, and none says to skip it.

The published ramp is 1 hour on the first day, 2 hours more each day to 12 hours, then 2 nights
out (`packages/task-engine/src/hardening.ts`). At 2 hours a day, that ramp needs 9 days. So 9 is
the shortest run the ramp can draw, and it sits inside every range above.

## What it rules out

- A question at purchase about where the plant spent its time. The forecast and the cold floor
  already say enough.
- A run shorter than a week for a bought plant, or none at all.
- A length stored on the planting. The length is worked out from the forecast each day, so a cold
  night that enters the forecast mid-run gives the plant the full run, counting the days it has
  done, and a run that was long can turn short only under the hours cap above.
- A short run for plants not bought. A home-raised seedling has had no days outside.

## Not changed

The last day a bought plant can still be bought (`boughtPlantsStillFit`) reads the full run, since
it runs with no forecast.
