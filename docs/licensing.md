# Licensing and release gates

This file records the outside terms Trellis depends on.
Read it before any release, any public build, and any change to how weather data is fetched.

## Open-Meteo: the free tier is non-commercial, and that is a release gate

Trellis gets every weather number from [Open-Meteo](https://open-meteo.com).
The forecast, the reanalysis archive and the climate normals all come from the same API.

**The free tier is explicitly non-commercial, and Open-Meteo names "apps that have subscriptions" as commercial.**

While Trellis is a tool one person builds and tests for themselves, the free tier is within terms.
The paid plan becomes mandatory before any of these:

- any public release, on any store or channel
- any paid tier, subscription, or in-app purchase
- any user other than the person building it

This is a gate on shipping, not a preference or a nice-to-have.
It cannot be satisfied by attribution, by a smaller request volume, or by a note in a settings screen.

### What changes when the plan is bought

Two things, and both are already built.

**The API host and the key.**
Set `TRELLIS_FORECAST_HOST`, `TRELLIS_ARCHIVE_HOST` and `TRELLIS_ENSEMBLE_HOST` to the customer endpoints, and set `TRELLIS_OPEN_METEO_API_KEY`.
Nothing else in the code has a host in it.
See `packages/config/src/env.ts`.

**The frost probability source.**
Set `TRELLIS_FROST_PROVIDER=ensemble`.
The free tier runs `multi_model`, which asks four national models and takes the share of them that sees frost.
That quantises probability to 0, 25, 50, 75 and 100 percent, so the engine ships three usable bands rather than five.
The paid plan runs the 50 member ensemble, which gives a continuous probability and the full band set.
Both live behind one interface in `packages/weather/src/frost.ts`, and the band thresholds are declared once in `packages/domain/src/constants.ts` as `FROST_BAND_THRESHOLDS`.

Switching is configuration.
No code changes, and no crop record changes.

### Attribution

Open-Meteo asks for attribution when its data is shown.
The simulator prints the provenance sentence with every run, and any screen that shows weather has to carry the same credit.
The data itself is licensed CC BY 4.0 by the national weather services behind it.

## Source Serif 4, bundled in the phone app

The app carries one typeface, because the design system sets every narrative surface in a serif and Android ships no serif to fall back to.
It is Source Serif 4 Semibold, version 4.005, under the [SIL Open Font Licence 1.1](https://openfontlicense.org).
The file and the licence are committed together in `apps/app/assets/fonts`, and the README beside them records the release it came from and its checksum.

The licence allows bundling the font inside an application, including a paid one, and asks for two things.

**The notice travels with the font.**
Wherever the font goes, the copyright notice and the licence go with it.
In this repository that is `apps/app/assets/fonts/LICENSE.md`.
**The app itself has no screen that lists third-party notices**, so an installed build carries the font without carrying the notice, and adding that screen is a gate on any public release rather than a nice-to-have.

**The Reserved Font Name is `Source`.**
A modified version of the font may not use it.
Nothing modifies the font: the file is the released one, byte for byte, and the checksum in the README is how that stays checkable.

## PGlite, used only for the immutability probes

`pnpm db:verify` runs the Appendix A probes against [PGlite](https://pglite.dev), an in-process PostgreSQL build.
It is a development dependency and never reaches a running product.
Production is Supabase, and the migrations in `supabase/migrations` are the same files both read.

## Crop data

Curated crop records store numbers and a locator for where each number came from.
They never store the wording of a source.
Facts are not copyrightable and expression is, so a record cites "NC State Extension Gardener Handbook, chapter 18, Table 18-1" and holds the figure, rather than holding the sentence around it.
This is why the project does not scrape and does not need to.
