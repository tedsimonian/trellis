import { TIME_INVESTMENT_BY_WEEKLY_BAND, defaultUnitPreferences } from '@trellis/domain';

import { deviceDateOf } from '../day/calendar';
import { loadSeason } from '../day/season';
import { SEEDED_CLOCK } from '../garden/harness-garden';
import { CROP_CATALOGUE } from '../generated/crop-catalogue';
import { NO_ANSWERS, type OnboardingAnswers } from './answers';
import { depthBands, lengthBands } from './bands';
import { shortlistFrom } from './facts';
import { routesAfterPicks } from './route';

/**
 * Everything a gardener would have said by the time the shutter opens on an
 * onboarding screen, and the day it was all said against.
 *
 * `use-onboarding.harness.ts` is the stand-in that opens the real flow on a
 * named screen, and this is the half of it that decides rather than wires: what
 * was answered, which crops are ticked, and which day those ticks were chosen
 * against. It is an ordinary module rather than a stand-in of its own, in the
 * shape `garden/harness-garden.ts` already takes, so the decision can be held to
 * a pure test; nothing in the app names it, so nothing but the stand-in reaches
 * it and a shipped bundle never carries it.
 *
 * `harness-answers-pin.test.ts` is what holds the day still.
 */

/**
 * The place the seeded season was derived for, which is a real derived cell.
 *
 * The same Minneapolis garden every other harness fixture stands on, so a
 * photograph of step 1c shows a zone and two frost dates that were derived from
 * the ERA5-Land archive rather than typed here.
 */
const SEEDED_PLACE = { location: loadSeason().spaces[0].location, climate: loadSeason().climate };

/**
 * Which band table the seeded answers are picked from.
 *
 * The seeded garden's own country decides it, by the same rule the app reads
 * when it opens: Minneapolis is in the United States, so the app draws feet and
 * inches, and an answer stored as a metric band's id would not be in the table
 * the app looks it up in.
 *
 * **That is not a cosmetic mismatch and it is why this is derived rather than
 * written.** `bandById` falls back to the first band when it does not recognise
 * an id, which is the shallowest one, so a metric depth read against the
 * imperial table becomes a bed under four inches deep and every crop in the
 * catalogue struggles. The shortlist screen photographed its own empty state on
 * 2026-08-12, and the picture was of a defect in this file rather than in the
 * screen. Nothing here may name a unit system directly.
 */
const SEEDED_UNITS = defaultUnitPreferences(SEEDED_PLACE.location.country);

/**
 * Which band each dimension is answered with, as an index into its own table.
 *
 * Indices rather than ids, because the table is chosen above and an index is
 * what "the second band" means in either of them.
 *
 * **The bed those three indices draw is an imperial one**, because the table
 * they index is chosen by the seeded garden's own country and that garden is
 * in Minneapolis. The second length band is 3 ft to 6 ft, taken at its middle;
 * the first width band is nought to 3 ft, taken at its middle like any other;
 * the third depth band is 8 in to 12 in, taken at its middle. So the fixture is
 * a bed of 4.5 ft by 1.5 ft with 10 in of soil.
 *
 * The read-back that stated those figures back went on 5 September 2026, so
 * nothing photographs them any more; they still decide what the shortlist can
 * offer, which is what these three indices are really for.
 */
const SEEDED_BANDS = { length: 1, width: 0, depth: 2 } as const;

/**
 * Everything a gardener would have said, up to the point of choosing crops.
 *
 * Two raised beds under open sky, six to eight hours of sun, half an hour a
 * week. That is the whole of it since the captain's playtest of 5 September
 * 2026: what shades the bed, which way it faces and what it is for were all
 * answered here until that day, and setting up asks none of the three now.
 */
const ANSWERED: OnboardingAnswers = {
  ...NO_ANSWERS,
  place: SEEDED_PLACE,
  exposure: 'outdoor',
  containerKind: 'raised_bed',
  count: 2,
  lengthBandId: lengthBands(SEEDED_UNITS.length)[SEEDED_BANDS.length]?.id ?? '',
  widthBandId: lengthBands(SEEDED_UNITS.length)[SEEDED_BANDS.width]?.id ?? '',
  depthBandId: depthBands(SEEDED_UNITS.length)[SEEDED_BANDS.depth]?.id ?? '',
  // The band that holds the seeded garden's own `sun_hours_estimate`, so the
  // photographed sun step marks the answer the seeded space really carries.
  sunHours: '6h_to_8h',
  // The band's own investment rather than three parts written out here, so a
  // photographed step states exactly what the sheet would have written for it.
  timeInvestment: TIME_INVESTMENT_BY_WEEKLY_BAND.thirty_minutes,
};

/**
 * How many of the shortlist are ticked when the shutter opens, at most.
 *
 * Three, because both cards draw the flow that way: `scenario-onboarding.html`
 * shows step 7 with three of its four chosen and one not, and
 * `scenario-plant-list.html` heads its first group "Already ticked &middot; 3".
 * That heading went with the group on 11 September 2026 and the figure is kept,
 * because a picture with nothing chosen shows neither a row carrying the control
 * that takes a crop off nor a greyed card saying the crop is already added, so
 * two surfaces would be photographs of a state no card draws.
 *
 * It is a ceiling rather than a count, because the shortlist is derived: the
 * seeded bed offers one crop on the day these are picked against, so the picture
 * shows one crop chosen.
 */
export const SEEDED_PICKS = 3;

/**
 * The day the seeded answers are picked against, which is the day the screen
 * behind them is drawn on.
 *
 * The shortlist narrows to what can still be sown, so which crops it offers is a
 * question about today as well as about the bed. Ticking crops chosen against
 * any other day photographs those ticks against a different set of rows.
 *
 * **It is `SEEDED_CLOCK` rather than the wall clock, and that is the whole of
 * what keeps this picture still.** No onboarding surface names a fixture
 * garden, so `use-clock.harness.ts` answers `SEEDED_CLOCK` on every one of
 * them, and the shortlist the screen draws is built against that day. This read
 * `now()` from `clock.ts` until 5 September 2026, which is the raw wall clock:
 * the clock was pinned on 22 August 2026 and this was left behind, so the ticks
 * were chosen against a day eight months and more from the one the screen drew,
 * and the two agreed only for as long as the calendar happened to let them. It
 * cost a whole freeze. The seeded bed offers `radish` and nothing else on every
 * day from 20 August 2026 to 30 August, and nothing at all from 4 September, so
 * `onboarding-shortlist` and `onboarding-plants` went red on the morning of
 * 4 September with nothing in the app having changed: the shortlist drew its
 * empty-handed foot, and the plant list lost the whole `Already ticked` group.
 * `harness-answers-pin.test.ts` is the gate that stops it coming back.
 */
export const SEEDED_TODAY = new Date(`${deviceDateOf(SEEDED_CLOCK)}T00:00:00.000Z`);

/**
 * Which crops are ticked, read off the shortlist rather than written here.
 *
 * The list is derived from the curated catalogue, so naming slugs would go
 * stale the moment a record lands that outranks one of them and the harness
 * would tick crops that are not on the list.
 *
 * It takes the day rather than reading `SEEDED_TODAY` for itself, so the pin
 * above is a value one test can vary rather than a reading buried in here.
 *
 * @param day - The day the shortlist is narrowed against.
 * @returns The slugs of the first few crops it offers.
 */
export function pickedOn(day: Date): readonly string[] {
  const shortlist = shortlistFrom(ANSWERED, SEEDED_UNITS, Object.values(CROP_CATALOGUE), day);
  return (shortlist?.offered ?? []).slice(0, SEEDED_PICKS).map((row) => row.crop.slug);
}

/** Which crops the shutter opens with ticked. */
const SEEDED_PICKED = pickedOn(SEEDED_TODAY);

/**
 * Everything a gardener would have said by the last screen.
 *
 * **The routes are seeded off the picks rather than left empty**, because a
 * gardener holding ticks holds one route answer per tick: the reducer writes
 * them the moment a crop is ticked, so an empty list beside a pick is a state
 * the flow cannot reach and the shortlist's own foot would be drawn from it.
 * They are built by the same `routesAfterPicks` the reducer calls, against the
 * same day the ticks were chosen against, so the recommendation in the picture
 * is the one the product really makes for that bed on that day.
 *
 * The judgement carries no soil reading, which is what setting up carries: the
 * forecast arrives with the garden, so there is none to read until the garden
 * exists and `judgementFrom` says so where the real flow builds one.
 *
 * **Whether there is a route question at all moves with the day**, as the ticks
 * themselves already do: measured over the 2027 Minneapolis year, the shortlist
 * offers something on 242 days and one of its crops carries a route question on
 * 227 of them, the fifteen exceptions running 16 to 30 August. So the shortlist
 * is photographed with its stepping-forward control on most of the year and with
 * the control that plants the garden inside that fortnight, which is what a
 * gardener really meets on each of those days.
 */
export const SEEDED_ANSWERS: OnboardingAnswers = {
  ...ANSWERED,
  picks: SEEDED_PICKED,
  routes: routesAfterPicks({
    held: [],
    picks: SEEDED_PICKED,
    catalogue: Object.values(CROP_CATALOGUE),
    judgement:
      ANSWERED.place === null || ANSWERED.exposure === null
        ? null
        : {
            climate: ANSWERED.place.climate,
            exposure: ANSWERED.exposure,
            at: SEEDED_TODAY,
            soilTemperatureC: null,
          },
  }),
};
