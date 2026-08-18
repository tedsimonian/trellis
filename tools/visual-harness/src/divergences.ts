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

import { DEVICE_HEIGHT, STATUS_BAR_STRIP } from './device.js';
import { band, type Region } from './region.js';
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

/** The pull request that drew the task detail view and wrote what its picture holds. */
const TASK_DETAIL_PULL_REQUEST = 53;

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
 * The pull request that built the fixture garden every garden surface but the
 * first is photographed on, and wrote what it stands in for.
 *
 * `apps/app/src/garden/harness-garden.ts` states it in its own header: "Where
 * the prototype names a crop this repository has not curated, the space plants
 * one it has rather than inviting a record that does not exist." The app carries
 * three curated crops and the prototype's garden names thirteen, so a surface
 * drawn on that fixture can never plant what the prototype planted.
 */
const FIXTURE_GARDEN_PULL_REQUEST = 48;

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
 * The window bar's own fill, on the task detail screen.
 *
 * The bar is in the same place on both sides and its two hairlines agree to the
 * pixel, so only what is painted between them is excused. Measured on
 * 2026-08-14 in both palettes: the hairlines are rows 127 and 140 and both
 * sides draw them in `border.hairline`, which leaves the twelve rows between
 * them. The track itself is `layout.windowBarTrack`, which is those twelve rows
 * and the two hairlines.
 */
const WINDOW_BAR_FILL = band(128, 140);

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
 * The first row below the plants screen's own title.
 *
 * The same shape one screen later, against a card of its own, so the seam is
 * its own figure rather than the shortlist's. This read 164 until 2026-08-15,
 * and both sides moved: the drawing was head-inset at the xs step where every
 * other onboarding screen takes the md step, and the app carried the same title
 * margin the shortlist did. Measured in both palettes on 2026-08-14 the title
 * was rows 106 to 132 in the drawing and rows 126 to 152 in the app; measured
 * again on 2026-08-15 it is rows 114 to 140 on both sides, the drawing's line
 * under it starts at row 156 and the app's at row 160, so this is the first row
 * below the title that neither side draws in.
 */
const PLANTS_TITLE_FOOT = 141;

/**
 * The photograph plate the read-back screen has no camera to fill.
 *
 * The drawing's step 3 reads three facts off a photograph and puts the picture
 * it read them off at the head of the card. The app asks the four questions
 * instead and draws nothing there, and that one absence is most of the distance
 * between the two pictures: the plate is the only large area of saturated
 * colour on the drawing's screen.
 *
 * Measured on 2026-08-14 in both palettes: the plate is rows 109 to 258 and
 * columns 20 to 391, which is the screen gutter at both edges. The app starts
 * its own card at row 200, so the head of that card is inside the plate and is
 * not judged either. That is the plate displacing what is under it rather than
 * a second thing being excused, and it is the reason this entry is a box and
 * not a band.
 */
const READ_BACK_PHOTO_PLATE: Region = { x: 20, y: 109, width: 372, height: 150 };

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
    says: 'The same book with one entry answered into it, still filed against the real date rather than the prototype 13 April, and still under a title both sides draw the same.',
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
    surface: 'garden-index',
    says: "The garden between the two strips is a different garden, and here it is the fixture's rather than the app's own: `apps/app/src/garden/harness-garden.ts` plants one of the three crops this repository curates wherever the prototype's eight spaces name one of their thirteen, so no row's crop list, no thumbnail and no count of what is planted can carry the prototype's words. The tab bar and both strips are judged.",
    region: band(STATUS_BAR_STRIP, TAB_BAR_TOP),
    authority: { pullRequest: FIXTURE_GARDEN_PULL_REQUEST },
  },
  {
    surface: 'garden-space',
    says: 'The same fixture garden, one space of it drawn: the plants in the beds, the crops the captions name, the chips under them and the job on the card are all what the fixture planted rather than what the prototype did, because the three curated crops are the only records the app carries. The tab bar and both strips are judged.',
    region: band(STATUS_BAR_STRIP, TAB_BAR_TOP),
    authority: { pullRequest: FIXTURE_GARDEN_PULL_REQUEST },
  },
  {
    surface: 'garden-allotment',
    says: 'The same fixture garden on its largest space: the three containers the drawing shortlists hold the crops the fixture planted, and the cards under it are the jobs those crops asked for, which is a different frost and a different thinning from the two the prototype wrote by hand. The tab bar and both strips are judged.',
    region: band(STATUS_BAR_STRIP, TAB_BAR_TOP),
    authority: { pullRequest: FIXTURE_GARDEN_PULL_REQUEST },
  },
  {
    surface: 'garden-allotment-quiets',
    says: 'The same space with its eleven quiet containers disclosed, and every one of them names the crop the fixture planted rather than the one the prototype did. The tab bar and both strips are judged.',
    region: band(STATUS_BAR_STRIP, TAB_BAR_TOP),
    authority: { pullRequest: FIXTURE_GARDEN_PULL_REQUEST },
  },
  {
    surface: 'garden-purpose',
    says: "The second pair with nothing behind it to judge against. `onboarding-5` is the prototype asking a stranger what a bed is for while setting up, and `garden-plot.html` draws this screen as a card of its own that takes three of that screen's sentences away and its progress bar with them: the reason for asking at all, because this surface is the change rather than the question; the invitation to change it later, for the same reason; and the claim that the bed suits food and flowers equally well, because it is a claim the agent cannot make about every bed. So every difference the pair reports is one the design system asked for, which is why the whole picture is excused rather than a region of it. The measure agrees: the app's own step 5 is judged against this same drawing and scores shape 0.959 where this screen scores 0.672. It stays excused until the prototype gains a picture of this screen.",
    authority: { pullRequest: GARDEN_DRIFT_PULL_REQUEST },
  },
  {
    surface: 'season-sheet',
    says: "The app's season is the seeded one, so the sheet holds fewer jobs, stands at a different height and sits over a different day. Nothing but the scrimmed strip at the head is in the same place on both sides while the two sheets are different heights.",
    region: band(STATUS_BAR_STRIP, DEVICE_HEIGHT),
    authority: { pullRequest: SEASON_SHEET_PULL_REQUEST },
  },
  {
    surface: 'task-detail',
    says: "The seeded day opens on a watering job, so below the window bar the app's picture has no figures table and no technique. The back control, the headline, the window bar and the legend under it are the same shape whichever job the day opened on, and are judged.",
    region: band(TASK_DETAIL_INSTRUCTION_TOP, DEVICE_HEIGHT),
    authority: { pullRequest: TASK_DETAIL_PULL_REQUEST },
  },
  {
    surface: 'task-detail',
    says: "The bar between its two hairlines is filled in that job's own status hue and in the state its own window is in, so a watering job on its last day is drawn in the cold blue behind a hatch where a sowing window with twelve days left is drawn in growth green. Both are right about their own job.",
    region: WINDOW_BAR_FILL,
    authority: { pullRequest: TASK_DETAIL_PULL_REQUEST },
  },
  {
    surface: 'task-detail-expanded',
    says: 'The same, with one disclosure open rather than two, because a watering job has no technique to open.',
    region: band(TASK_DETAIL_INSTRUCTION_TOP, DEVICE_HEIGHT),
    authority: { pullRequest: TASK_DETAIL_PULL_REQUEST },
  },
  {
    surface: 'task-detail-expanded',
    says: 'The same window bar, filled in the same two hues for the same reason: the two pictures are of different jobs.',
    region: WINDOW_BAR_FILL,
    authority: { pullRequest: TASK_DETAIL_PULL_REQUEST },
  },
  {
    surface: 'onboarding-shortlist',
    says: "The app narrows the curated catalogue for the gardener's own place rather than drawing the prototype's forty, so the line under the title names another zone and another month and the list under that is another list. The step counter, the back control and the title are judged.",
    region: band(SHORTLIST_TITLE_FOOT, DEVICE_HEIGHT),
    authority: { pullRequest: ONBOARDING_PULL_REQUEST },
  },
  {
    surface: 'onboarding-plants',
    says: 'Everything that grows here, which is the same difference one screen later: the app counts what the curated catalogue holds for this place, the prototype counts its own forty, and the two lists are neither the same length nor in the same groups.',
    region: band(PLANTS_TITLE_FOOT, DEVICE_HEIGHT),
    authority: { pullRequest: ONBOARDING_PULL_REQUEST },
  },
  {
    surface: 'onboarding-read-back',
    says: 'The plate at the head of the card is the photograph the drawing read its three facts off. The app asks the four questions instead and draws nothing there, which the captain decided: onboarding ships with the four spoken questions as the only route into step 3, and no camera control is drawn at all. The card under the plate is judged.',
    region: READ_BACK_PHOTO_PLATE,
    authority: {
      captain: 'the camera step in onboarding, key onboarding-photo',
      on: '2026-08-12',
    },
  },
  {
    surface: 'signin',
    says: "This is the one pair with nothing behind it to judge against. `repo` is a photograph of what this repository drew before the design system had a sign-in card, and SURFACES.md has always stated the pairing as a loose one; the app's authority is `screens-sign-in.html`, which the prototype does not draw. So the whole picture is excused rather than a region of it, and it stays excused until the prototype gains a sign-in screen of its own.",
    authority: { pullRequest: HARNESS_PULL_REQUEST },
  },
];
