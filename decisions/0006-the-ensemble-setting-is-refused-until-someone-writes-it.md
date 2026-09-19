# 0006 — The ensemble setting is refused until someone writes it

## The question

`TRELLIS_FROST_PROVIDER` takes `multi_model` or `ensemble`. Setting it to `ensemble` does not fetch an ensemble forecast, and nothing says so.

Delete the setting, refuse it, or write the fetch it promises?

## What we found

`fetchForecast` builds both of its URLs from `request.host`, and the member URL asks for `models=MULTI_MODEL_MEMBERS` — the four national models. Both call sites, `apps/engine/src/pipeline/assemble.ts` and `packages/weather/src/cli.ts`, set that host from `TRELLIS_FORECAST_HOST`.

`TRELLIS_ENSEMBLE_HOST` is declared in `packages/config/src/env.ts` and read by nothing. `dead:check` cannot see it, because it is an object key rather than an export.

So the flag changes one thing: which row of `FROST_BAND_THRESHOLDS` the reading is graded against.

**It grades down, not up.** The share below freezing over four models can only be nought, a quarter, a half, three quarters or one. On `multi_model` the thresholds are `watch` 0.1, `elevated` 0.25, `high` 0.75; on `ensemble` they are 0.1, 0.3 and 0.6. One model in four is 0.25, which clears `elevated` on the free curve and falls to `watch` on the paid one. `PROTECTIVE_FROST_BANDS` is `['elevated', 'high']`, so `watch` raises nothing.

The flag therefore withholds a frost card on the one night a single model saw frost, which is the night the card exists for. A plant is lost rather than a gardener inconvenienced.

Nothing is stored. `frost_probability_resolution` is carried on the in-memory forecast and appears only in the domain schema and a generated seed; no code in the tree writes `weather_snapshots`. There is no data repair to do, and there are no rows to tell apart.

## The decision

**`packages/config` refuses `TRELLIS_FROST_PROVIDER=ensemble` at load**, naming what it would do and citing this record. The process does not start.

Everything else stays: the enum keeps both values, `FROST_BAND_THRESHOLDS` keeps its `ensemble` row, `frost_member_count` keeps counting members, and `TRELLIS_ENSEMBLE_HOST` keeps its default. That is the shape a real ensemble reading needs, and it is the shape whoever writes the fetch would otherwise rebuild.

The refusal is on the environment read only. `frostProviderSchema` is untouched, because the same enum names `frost_probability_resolution` on stored forecast days, and a schema re-parsed against stored data never gets a new constraint (`decisions/0001`).

## What we refused

**Deleting the setting.** It throws away `FROST_BAND_THRESHOLDS.ensemble` and the member count, which are the design rather than the accident. The mistake here was never the bands; it was wiring a band table to a fetch that does not exist.

**Writing the fetch now.** Open-Meteo's ensemble endpoint needs a paid plan, and the free plan is non-commercial, so the path could be written but not exercised. Shipping a forecast path nobody has run once is how the present bug was made.

**Leaving it reachable with a warning in `.env.example`.** A comment does not stop a deploy. Someone reading "ensemble is finer and paid" will set it the day the plan is bought, and the first thing it does is stop raising frost cards.

**Correcting the ensemble thresholds to suit four models.** That would make the wrong data look right and remove the only signal that the fetch is missing.

## What this leaves open

Whoever buys the plan writes the ensemble fetch and deletes the refusal in the same change. Until then the setting is a compile-time-shaped hole with a runtime lock on it.
