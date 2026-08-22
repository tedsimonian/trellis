/**
 * The register itself: every difference between a screen and its drawing that
 * this repository has already decided is allowed to be there.
 *
 * `register.ts` states the three rules these entries live under, and the first
 * of them is the one to read before adding a line here: an entry with no
 * authority is not an entry. Every line below quotes a sentence some pull
 * request already wrote into `SURFACES.md` or the harness README, or a decision
 * the captain has already recorded in `data/trellis-decisions`, and names it.
 *
 * Each entry also names the part of the screen its sentence is about. The seams
 * those regions stop at are measured off both pictures and written into a named
 * constant, because a seam is a fact about two drawings rather than a figure
 * anybody chose. `docs/visual-comparison-register-regions-2026-08-14.md` is the
 * run those measurements were taken in.
 *
 * Nothing here was written to make a comparison pass. Every entry the first run
 * of the comparison would have needed but could not be given an authority for is
 * in the report to the captain instead, which is where a difference nobody has
 * decided about belongs.
 */

import { DEVICE_HEIGHT, HOME_BAR_STRIP, STATUS_BAR_STRIP } from './device.js';
import { band } from './region.js';
import type { Divergence } from './register.js';

/**
 * The pull request that built this harness and wrote the note about the clock.
 *
 * "The app reads the real clock, and the season it opens on is replayed from the
 * seeded garden, so the Tasks and Diary surfaces say what is true today. The
 * prototype is fixed at Monday 13 April. Two pictures of `tasks` will therefore
 * never carry the same words, and comparing their copy is a mistake."
 */
const HARNESS_PULL_REQUEST = 42;

/** The pull request that drew the season sheet and wrote what its picture holds. */
const SEASON_SHEET_PULL_REQUEST = 50;

/** The pull request that built onboarding and wrote what its shortlist holds. */
const ONBOARDING_PULL_REQUEST = 61;

/**
 * The pull request that paired every app screen with the drawing it is judged
 * against, and wrote why two of those pairings are not like for like.
 *
 * `coverage.ts` states the Garden one in its own comment: "The seeded garden
 * holds one space, so the garden ladder puts the Garden tab on its bottom rung,
 * which is one space drawn." The prototype's picture is one space of eight,
 * reached from an index.
 */
const COVERAGE_PULL_REQUEST = 92;

/**
 * The pull request that read the garden family's pairs picture by picture and
 * wrote the entries below it.
 *
 * `data/trellis-app-garden-drift/report.md` is the run those measurements were
 * taken in: every block of every garden pair, measured where the harness reads
 * it and again where the block stands on each side.
 */
const GARDEN_DRIFT_PULL_REQUEST = 145;

/**
 * The pull request that stood the three surfaces behind a task card on a fixture
 * garden, and re-read the task detail pair once both sides drew the same job.
 *
 * Until it landed, the app's side of that pair was whichever job the seeded
 * season put on the stage that morning, so the two entries below it were written
 * about a watering job. The fixture states a sowing, which is the job the
 * prototype draws, and what is left of the difference is each side's own words.
 */
const SOWING_FIXTURE_PULL_REQUEST = 175;

/**
 * The first row of the tab bar, on a screen that has one.
 *
 * The four tabbed screens are all one shape: a strip the phone reserves at the
 * head, a day's worth of the gardener's own garden in the middle, and the tab
 * bar over the home bar at the foot. Only the middle of that is on a different
 * day, so only the middle of it is excused.
 *
 * This read 670 until 2026-08-15, because that is where the app's own hairline
 * was and the drawing's was six rows lower: the app stood the current-tab mark
 * in the flex column where the design system hangs it off the top edge, so the
 * bar was 6dp taller. Taking the higher of the two judged the six rows they
 * disagreed about, which is what caught it.
 *
 * It then read 676 until 2026-08-16, when the frame moved from 760 to 812 and
 * took the bar down with it: the tab bar and the home bar are both anchored to
 * the foot, so the whole 52 lands above them. Re-measured on the 412 by 812
 * captures of 2026-08-16, in both palettes and on all four tabbed screens: both
 * hairlines are row 728 and both marks are rows 729 and 730.
 */
const TAB_BAR_TOP = 728;

/**
 * The first row below the diary's own title.
 *
 * Both sides head the screen with the same two words, so the title is judged
 * and the line under it is not: that line counts how long the garden has been
 * going, which is the clock difference again. This read 76 until 2026-08-15,
 * because the app's own head drew the sm step over its title where `.appbar`
 * draws the 2xs step, which put it 8dp low: rows 44 to 67 in the drawing and
 * rows 52 to 75 in the app. Re-measured in both palettes on 2026-08-15: the
 * title is rows 44 to 67 on both sides, the drawing's line under it starts at
 * row 72 and the app's at row 74, so this is the first row below the title that
 * neither side draws in.
 */
const DIARY_TITLE_FOOT = 68;

/**
 * The first row of the instruction on the task detail screen.
 *
 * Everything above it is the same shape whichever job the day opened on: the
 * back control, the headline, the window bar and the legend under it. Measured
 * on 2026-08-14 in both palettes: the legend's last row is 160 in the drawing
 * and 163 in the app, and the instruction's first row is 183 and 188, so this
 * is the first row below the legend that neither side draws in.
 */
const TASK_DETAIL_INSTRUCTION_TOP = 164;

/**
 * **There is no entry over the window bar's fill, and there must not be one.**
 *
 * Two were here until 2026-08-22, one on each of the two task detail surfaces,
 * excusing rows 128 to 140 between the bar's two hairlines. They were written
 * when the sowing fixture landed and they said something true: the fixture
 * opens an eight-day window and the drawing a fifteen-day one, so the notch
 * stands at a different share along the track.
 *
 * What they could not say is that the app's share is not a fixed drawing. The
 * fixture pins the day to `HARNESS_TODAY`, but `instantWithinDay` in
 * `apps/app/src/day/calendar.ts` carries the phone's own time of day onto that
 * day, so the notch walks along the track through the local day: measured on
 * this fixture, the share runs 0.125 just after local midnight to 0.245 just
 * before the next one, and it crosses the drawing's own 0.133 at about 01:35.
 * Read off the captures of 2026-08-22, the track is x 20 to 390 and the
 * drawing's notch is fixed at x 73, so the app's stands anywhere from x 66 to
 * x 111 depending on the hour the shutter goes.
 *
 * That made the whole run's exit code a function of the clock. `staleEntries`
 * in `compare.ts` reports an entry that excuses a region the two sides now
 * agree about, and in the small hours these two regions did agree: the same
 * commit and the same register exited 1 at 00:17 here and 0 on the afternoon
 * run of 21 August, and neither outcome said anything about the app. The guard
 * was doing exactly what it is documented to do, so the entries are what had to
 * go.
 *
 * Both sides draw one growth-green track between two hairlines that agree to
 * the pixel, which is what the sowing fixture landed for, and what is left is a
 * notch a few pixels apart. That is now judged with the rest of the picture
 * rather than excused; the register printed the band as one percent of it. An
 * entry put back over this band would arm the same clock again.
 *
 * **The notch has stopped walking, as of 22 August 2026.** A surface that names
 * a fixture garden now reads `HARNESS_CLOCK` rather than the wall clock, through
 * `apps/app/src/use-clock.harness.ts`, so the share `instantWithinDay` carries
 * onto the day is the fixture's own and is the same at every hour a capture is
 * taken. The two sides still disagree, because the two windows are still
 * different lengths, and the shape score on both task detail pairs moved by
 * three thousandths when the notch settled: 0.925 to 0.922 light and 0.921 to
 * 0.917 dark, both still `matches`.
 * `docs/visual-comparison-fixture-clock-2026-08-22.md` is that run. This is not
 * a reason to put the entries back: the band is judged, it is meant to be, and
 * what has gone is only the part of it that depended on the hour.
 */

/**
 * The first row below the shortlist's own title.
 *
 * Both sides ask the same question in the same words, so the title is judged
 * and everything under it is not: the line beneath it names the gardener's own
 * zone and the month they are starting in, and the list under that is picked
 * out of the curated catalogue for that place. This read 147 until 2026-08-15,
 * because `Question` gave every title it drew a top margin the drawing gives
 * only a title under a glyph, which put this one 12dp low: rows 114 to 134 in
 * the drawing and rows 126 to 146 in the app. Re-measured in both palettes on
 * 2026-08-15: the title is rows 114 to 134 on both sides, the drawing's line
 * under it starts at row 156 and the app's at row 160, so this is the first row
 * below the title that neither side draws in.
 */
const SHORTLIST_TITLE_FOOT = 135;

/**
 * The first row of the crop list, on the plants screen.
 *
 * **The plant list is two things and the register was excusing both.** Above
 * this row is the list's own head: the line that counts the list and the first
 * group's heading, which both sides draw as the same two blocks in the same
 * order in the same place. Below it are the crops, which are a different list
 * on each side. Only the second of those is what the entry's own sentence is
 * about, so only the second is excused.
 *
 * This read 141 until 2026-08-19, which was the first row below the title, and
 * the band ran from there to the foot of the frame. That left the pair judged on
 * 141 of 812 rows, of which 114 were chrome agreeing at 1.000 and 27 were one
 * heading, so the run printed shape 1.000 over a sixth of a screen and the
 * verdict was a verdict on one title. The captain settled the split on
 * 2026-08-18, and `docs/visual-comparison-plant-list-seam-2026-08-19.md` is the
 * run that measured it.
 *
 * Measured in both palettes on 2026-08-19, off the two pictures the comparison
 * reads: the drawing's group heading is rows 225 to 233 and the app's rows 224
 * to 232, and the first crop card starts at row 244 in the drawing and 245 in
 * the app, so this is the first row below the heading that neither side draws
 * in. The title's own foot, at row 141, is no longer a seam: nothing stops
 * being judged there, and `docs/visual-comparison-chrome-heights-2026-08-15.md`
 * is where both sides were brought onto rows 114 to 140.
 */
const PLANTS_LIST_TOP = 234;

/**
 * The first row of the strip the phone reserves at the foot, on a screen that
 * leaves it clear on both sides.
 *
 * `HOME_BAR_STRIP` says what the strip is. A band that ran to `DEVICE_HEIGHT`
 * was excusing it along with whatever the band meant to excuse, which is the
 * same shape of mistake as a band that started at row 0 would be at the head.
 *
 * **It is a seam on the two onboarding screens and it is not a seam
 * everywhere.** Both sides have to stop drawing there by a rule rather than by
 * accident, and on these two they do: the drawing's own home bar is opaque and
 * clips whatever runs under it, and `OnboardingFrame` in
 * `apps/app/src/ui/onboarding.tsx` pays the strip either way, in the pinned
 * foot's own padding where a screen has one and on the page where it does not.
 * Measured in both palettes on 2026-08-19: on the plant list the last row
 * either side draws a crop card in is 787 on both, and on the shortlist the
 * drawing's escape route is clipped at 787 while the app's pinned control stops
 * at 771.
 *
 * The three bands that end at the foot of the frame instead are named in
 * `MEASURED_TO_THE_FRAME_EDGE` in `divergences.test.ts`, with what each of them
 * draws down there.
 */
const RESERVED_FOOT_TOP = DEVICE_HEIGHT - HOME_BAR_STRIP;

/**
 * The foot of the season sheet's band, which is the foot of the frame.
 *
 * The frame edge as a measurement rather than as the place a band stopped for
 * want of a seam, which is what every other band running to `DEVICE_HEIGHT` was.
 * A sheet is drawn over the whole screen, the home bar included, so the 24 rows
 * `RESERVED_FOOT_TOP` names are inside the sheet's own scrolling body on both
 * sides rather than under it. Measured in both palettes on 2026-08-19: the
 * drawing paints its surface to row 811 and files a job row across rows 793 to
 * 803, and the app paints its surface to row 811 too, drawing no row there only
 * because the seeded season is eight jobs long. `season-sheet-garden`, which is
 * the same sheet over a longer season, draws a divider at row 795 and a row
 * from 809, so the app's empty foot is this season's length and not a rule.
 *
 * So there is no row down there that both sides stop at, and a seam is a place
 * where both drawings stop rather than a line across the middle of one region. `docs/visual-comparison-shortlist-and-sheet-seams-2026-08-19.md`
 * is the run that measured it.
 */
const SEASON_SHEET_FOOT = DEVICE_HEIGHT;

/**
 * Every divergence this repository has decided on.
 *
 * Each one names the part of the screen its own sentence is about, and the rest
 * of the screen is judged. That is the shape to write: a screen excused its
 * copy is still a screen whose chrome, whose geometry and whose colours can be
 * looked at, and an entry that takes the whole picture takes all of that with
 * it. Seven surfaces were excused whole until 2026-08-14, and three of the
 * defects in `data/trellis-visual-difference-inventory/report.md` were found
 * only by a person opening those pictures by hand.
 *
 * One entry is still whole-picture, and it is the one where nothing on the
 * other side carries any authority to be judged against. That is a different
 * thing from a screen that differs in part, and its own line says so.
 *
 * **Four garden entries were removed on 2026-08-18, because their ground
 * expired.** `garden-index`, `garden-space`, `garden-allotment` and
 * `garden-allotment-quiets` each excused everything between the status strip and
 * the tab bar, which is about 85 per cent of the picture, on the ground that the
 * app carried three curated crops where the prototype's garden named thirteen.
 * The app has carried the whole catalogue since 12 August 2026, so the fixture
 * now plants what the prototype planted wherever the catalogue curates it and
 * the ground is gone: the three containers the allotment draws and all three of
 * the back beds hold the prototype's own crops. What is left of the old sentence
 * is one crop on one row of the index, because no chilli is curated, and one
 * word on one row is not a region worth blanking a screen for. The four pairs
 * are judged whole again, and `docs/visual-comparison-garden-2026-08-18.md` is
 * the run that removed them: the before, the after, and the control that shows
 * the correction moved the measure by less than a hundredth, because the crops
 * were never what those pairs were failing on.
 *
 * **A band that runs to the edge of the picture has one seam and needs two.**
 * `onboarding-plants` was excused from the foot of its title to the foot of the
 * frame until 2026-08-19, which left the pair judged on a sixth of itself and
 * printing shape 1.000 over the onboarding chrome every other onboarding screen
 * draws too. The captain settled the split on 2026-08-18. Both ends are now
 * measured: the crop list starts under the first group's heading and stops at
 * the strip the phone reserves at the foot, so the list's own head and that
 * strip are judged and the crops are what is excused. The share judged went from
 * 17 to 32 per cent, and see `docs/visual-comparison-plant-list-seam-2026-08-19.md`
 * for what the measure did with it.
 *
 * **The frame edge is a seam on one surface and it had to be measured to say
 * so.** `onboarding-shortlist` and `season-sheet` were the two bands still
 * ending there on 2026-08-19. The shortlist's foot is the same 24 rows the plant
 * list's is, left clear by a rule on both sides, so it is seamed at
 * `RESERVED_FOOT_TOP` and the share judged went from 17 to 20 per cent. The
 * season sheet's is not a strip at all: a sheet is drawn over the home bar, so
 * those rows are inside the sheet's own body on both sides, the drawing files a
 * job row across them and the app would too on a longer season. Its band
 * therefore keeps the frame edge, as `SEASON_SHEET_FOOT` rather than as
 * `DEVICE_HEIGHT` reached for want of a seam.
 * `docs/visual-comparison-shortlist-and-sheet-seams-2026-08-19.md` is that run.
 *
 * **Every entry that could have been read off a picture carrying a false offline
 * band was re-measured on 2026-08-22.** Until that day the app's reachability
 * probe could not leave a page served from localhost, so the Tasks screen and the
 * Diary carried "No signal here" on every capture the harness took. Four entries
 * stood on such a picture, `tasks`, `diary`, `diary-filed` and `season-sheet`,
 * and the two task detail ones were read again with them because both are
 * reached by pressing a card on a Tasks screen the band had moved.
 *
 * Not one of them changed. No seam moved, no sentence stopped being true and no
 * region became stale: on `tasks` the first row that moved is 184 against seams
 * at 34 and 728, on both diary entries it is 135 against seams at 68 and 728,
 * and `season-sheet` did not move by a pixel because the sheet is drawn over the
 * band. So the band was inside the excused region wherever it was drawn at all,
 * and no entry was ever judging on it. What it was hiding is a different
 * question, and the answer is in
 * `docs/visual-comparison-offline-band-2026-08-22.md`, which holds the before and
 * after of all twelve readings.
 *
 * **The band that took its place was taken off later the same day.** A fixture
 * garden pins its season to 15 April 2027 and the app read the real clock, so
 * every fixture surface then headed itself with "I have not been able to check
 * your weather since Thursday": the app right again and the picture wrong again.
 * `apps/app/src/use-clock.harness.ts` answers the fixture's own instant wherever
 * a surface names a fixture garden, and the real clock everywhere else.
 *
 * The three entries that could move were re-read the same way. `task-detail` and
 * `task-detail-expanded` moved by three thousandths of shape, on the twelve rows
 * of the window bar's notch and nothing else; `diary-filed` did not move at all
 * on its verdict but its excused region did, and its own sentence above is
 * rewritten because the date the book files against has changed. Nothing else in
 * this register was read off a fixture garden at all.
 * `docs/visual-comparison-fixture-clock-2026-08-22.md` holds all six readings.
 *
 * The share each entry takes out of the judgement is printed on every run, so a
 * reader always sees how much of the app is not being looked at.
 */
export const DIVERGENCES: readonly Divergence[] = [
  {
    surface: 'tasks',
    says: "The day between the two strips is a different day: the app is on the real date and reads its jobs off the seeded season, the prototype is fixed at Monday 13 April with three jobs of its own, and neither the date, the weather, the pips nor the card on the stage can carry the same words. The strip at the head and the tab bar at the foot are the app's own chrome and are judged.",
    region: band(STATUS_BAR_STRIP, TAB_BAR_TOP),
    authority: { pullRequest: HARNESS_PULL_REQUEST },
  },
  {
    surface: 'diary',
    says: 'The same clock difference under the title: the book files itself against real dates and the prototype files against 13 April, so the line counting the weeks, the month strip and the lane below them are all a different season. The title, the tab bar and both strips are judged.',
    region: band(DIARY_TITLE_FOOT, TAB_BAR_TOP),
    authority: { pullRequest: HARNESS_PULL_REQUEST },
  },
  {
    surface: 'diary-filed',
    says: "The same book with one entry answered into it. The book is the sowing fixture's rather than the seeded season's, and the entry is filed against that fixture's own 15 April 2027 rather than the prototype's 13 April, because the day a job was done is read off the clock at the moment it is answered and the harness now pins that clock to the day the fixture is drawn on. So the two sides are one month and one year apart where they used to be four months and one year apart, and the month strip holds one month rather than two. The title is still the two words both sides draw the same.",
    region: band(DIARY_TITLE_FOOT, TAB_BAR_TOP),
    authority: { pullRequest: HARNESS_PULL_REQUEST },
  },
  {
    surface: 'garden',
    says: "The garden between the two strips is a different garden: the seeded one holds a single space, which the ladder puts on its bottom rung, and the prototype draws one space of eight reached from an index. The scene, its captions, the chips under it and the day's own card inside it all move with the season. The tab bar and both strips are judged.",
    region: band(STATUS_BAR_STRIP, TAB_BAR_TOP),
    authority: { pullRequest: COVERAGE_PULL_REQUEST },
  },
  {
    surface: 'garden-purpose',
    says: "The second pair with nothing behind it to judge against. `onboarding-5` is the prototype asking a stranger what a bed is for while setting up, and `garden-plot.html` draws this screen as a card of its own that takes three of that screen's sentences away and its progress bar with them: the reason for asking at all, because this surface is the change rather than the question; the invitation to change it later, for the same reason; and the claim that the bed suits food and flowers equally well, because it is a claim the agent cannot make about every bed. So every difference the pair reports is one the design system asked for, which is why the whole picture is excused rather than a region of it. The measure agrees: the app's own step 5 is judged against this same drawing and scores shape 0.959 where this screen scores 0.672. It stays excused until the prototype gains a picture of this screen.",
    authority: { pullRequest: GARDEN_DRIFT_PULL_REQUEST },
  },
  {
    surface: 'season-sheet',
    says: "The app's season is the seeded one, so the sheet holds fewer jobs, stands at a different height and sits over a different day. Nothing but the scrimmed strip at the head is in the same place on both sides while the two sheets are different heights, and the strip the phone reserves at the foot is inside both sheets rather than under them, so the band ends at the foot of the frame because that is where the two drawings end.",
    region: band(STATUS_BAR_STRIP, SEASON_SHEET_FOOT),
    authority: { pullRequest: SEASON_SHEET_PULL_REQUEST },
  },
  {
    surface: 'task-detail',
    says: "Both sides now draw the same sowing job, and everything below the legend is each side's own words: the app writes the curated radish record's prose in the gardener's own units where the drawing writes its specimen copy in millimetres. The figures table is a row shorter with it, because a sowing in the curated band cites five fields and the days a crop takes to mature is not one of them, so the drawing's fourth figure has nothing behind it in the app and everything under the table stands a row higher. The back control, the headline, the window bar and the legend under it are judged.",
    region: band(TASK_DETAIL_INSTRUCTION_TOP, DEVICE_HEIGHT),
    authority: { pullRequest: SOWING_FIXTURE_PULL_REQUEST },
  },
  {
    surface: 'task-detail-expanded',
    says: "The same screen with both disclosures open, so the same sentence covers it: each side writes its own instruction, its own three or four figures and its own two answers, and the app's stand a row higher for the figure it does not publish.",
    region: band(TASK_DETAIL_INSTRUCTION_TOP, DEVICE_HEIGHT),
    authority: { pullRequest: SOWING_FIXTURE_PULL_REQUEST },
  },
  {
    surface: 'onboarding-shortlist',
    says: "The app narrows the curated catalogue for the gardener's own place rather than drawing the prototype's forty, so the line under the title names another zone and another month, the list under that is another list, and the two lists end 228 rows apart: the app pins the control that ends the flow where the drawing lets its own list run on under the home bar. The step counter, the back control and the title are judged, and so is the strip the phone reserves under all of it.",
    region: band(SHORTLIST_TITLE_FOOT, RESERVED_FOOT_TOP),
    authority: { pullRequest: ONBOARDING_PULL_REQUEST },
  },
  {
    surface: 'onboarding-plants',
    says: "The crops themselves, which are the same difference one screen later: the app plants what the curated catalogue holds for this place and the prototype its own forty, so from the first card down neither the members, the number of them nor the groups they fall in are the same. The list's own head is judged with the chrome, which is the line counting the list and the first group's heading, and so is the strip the phone reserves under the last card.",
    region: band(PLANTS_LIST_TOP, RESERVED_FOOT_TOP),
    authority: { pullRequest: ONBOARDING_PULL_REQUEST },
  },
  {
    surface: 'signin',
    says: "This is the one pair with nothing behind it to judge against. `repo` is a photograph of what this repository drew before the design system had a sign-in card, and SURFACES.md has always stated the pairing as a loose one; the app's authority is `screens-sign-in.html`, which the prototype does not draw. So the whole picture is excused rather than a region of it, and it stays excused until the prototype gains a sign-in screen of its own.",
    authority: { pullRequest: HARNESS_PULL_REQUEST },
  },
];
