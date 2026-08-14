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

The design system sets every narrative surface in a serif and Android ships no serif to fall back to, so the app carries one.
It is Source Serif 4 Semibold, version 4.005, under the [SIL Open Font Licence 1.1](https://openfontlicense.org).
The file and the licence are committed together in `apps/app/assets/fonts`, and the README beside them records the release it came from and its checksum.

The licence allows bundling the font inside an application, including a paid one, and asks for two things.

**The notice travels with the font.**
Wherever the font goes, the copyright notice and the licence go with it.
In this repository that is `apps/app/assets/fonts/SourceSerif4-LICENSE.md`.
**The app itself has no screen that lists third-party notices**, so an installed build carries the font without carrying the notice, and adding that screen is a gate on any public release rather than a nice-to-have.

**The Reserved Font Name is `Source`.**
A modified version of the font may not use it.
Nothing modifies the font: the file is the released one, byte for byte, and the checksum in the README is how that stays checkable.

## Google Sans, bundled for one control

Google names Google Sans Medium for the Sign in with Google button, and following its branding rules is required for app verification, so the app carries that face too.
It is Google Sans Medium, version 13.002, under the same [SIL Open Font Licence 1.1](https://openfontlicense.org), taken from the family download Google Fonts publishes.
The file and the licence sit beside the serif in `apps/app/assets/fonts`, and the README there records where it came from and its checksum.

The licence asks for the same two things the serif's does.
The copyright notice travels with the font: Google's own licence file carries none, so the notice is the one inside the font, and the README quotes it.
The Reserved Font Name is `Google Sans`, and nothing here modifies the file.

**Google's branding rules are separate from the licence and are the stricter of the two.**
The licence would let this face be set anywhere.
The branding rules govern one control, so that is the only place in the product it is drawn.

## Google's own mark, on that same control

`apps/app/assets/google/google-g.png` is Google's published mark, byte for byte, and the README beside it records the address it was downloaded from and its checksum.
The terms are [Sign in with Google Branding Guidelines](https://developers.google.com/identity/branding-guidelines) rather than a software licence, and they are a release gate: following them is required for app verification.

They fix the whole control rather than the mark alone, which is why the app draws Google's own button on the sign-in screen and not its own.
The mark's size and colours may not be changed, it may not be stretched, and it may not sit on a fill that is not one of Google's three.
`apps/app/src/ui/google-button.tsx` states every figure and where Google states it.

## Roboto, served by the visual harness and shipped nowhere

The comparison harness draws both sides of a picture in one pinned face, so that neither side resolves a family name against whatever the capture machine has installed.
That face is Roboto, the variable cut, version 3.015, under the [SIL Open Font Licence 1.1](https://openfontlicense.org).
The file and the licence are committed together in `tools/visual-harness/assets/fonts`, and the README beside them records where it came from, its axes and its checksum.

**Nothing about it ships.**
It is served over loopback to a browser on this machine and no build output carries it, so unlike the two faces in `apps/app/assets/fonts` it is not a gate on any release.
The licence asks for the same two things regardless: the copyright notice travels with the font, which is `Roboto-OFL.txt`, and the Reserved Font Name `Roboto` is not used for a modified version.
Nothing here modifies the file.

## PGlite, used only for the immutability probes

`pnpm db:verify` runs the Appendix A probes against [PGlite](https://pglite.dev), an in-process PostgreSQL build.
It is a development dependency and never reaches a running product.
Production is Supabase, and the migrations in `supabase/migrations` are the same files both read.

## Crop data

Curated crop records store numbers and a locator for where each number came from.
They never store the wording of a source.
Facts are not copyrightable and expression is, so a record cites "NC State Extension Gardener Handbook, chapter 18, Table 18-1" and holds the figure, rather than holding the sentence around it.
This is why the project does not scrape and does not need to.
