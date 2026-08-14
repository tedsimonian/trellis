/**
 * The register itself: every difference between a screen and its drawing that
 * this repository has already decided is allowed to be there.
 *
 * `register.ts` states the three rules these entries live under, and the first
 * of them is the one to read before adding a line here: an entry with no
 * authority is not an entry. Every line below quotes a sentence some pull
 * request already wrote into `SURFACES.md` or the harness README, and names it.
 *
 * Nothing here was written to make a comparison pass. Every entry the first run
 * of the comparison would have needed but could not be given an authority for is
 * in the report to the captain instead, which is where a difference nobody has
 * decided about belongs.
 */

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
 * Every divergence this repository has decided on.
 *
 * Each one is a whole-picture entry, which is the heavy shape, and each one is
 * whole-picture because the sentence behind it is: a screen that is on a
 * different day, drawn from a different season, is different in its header, in
 * its counted lines, in the card on its stage and in the line under it. A
 * comparison that excluded only the date and then failed the card would be
 * pretending to a precision the authority does not carry.
 *
 * The share each entry takes out of the judgement is printed on every run, so a
 * reader always sees how much of the app is not being looked at.
 */
export const DIVERGENCES: readonly Divergence[] = [
  {
    surface: 'tasks',
    says: 'The app is on the real date and reads its jobs off the seeded season; the prototype is fixed at Monday 13 April with three jobs of its own. The two will never carry the same words.',
    authority: { pullRequest: HARNESS_PULL_REQUEST },
  },
  {
    surface: 'diary',
    says: 'The same clock difference: the book files itself against real dates and the prototype files against 13 April.',
    authority: { pullRequest: HARNESS_PULL_REQUEST },
  },
  {
    surface: 'diary-filed',
    says: 'The same book with one entry answered into it, still filed against the real date rather than the prototype 13 April.',
    authority: { pullRequest: HARNESS_PULL_REQUEST },
  },
  {
    surface: 'season-sheet',
    says: "The app's season is the seeded one, so it holds fewer jobs than the prototype's picture and the sheet is a different height.",
    authority: { pullRequest: SEASON_SHEET_PULL_REQUEST },
  },
  {
    surface: 'task-detail',
    says: "The seeded day opens on a watering job, so the app's picture has no figures table and no technique.",
    authority: { pullRequest: TASK_DETAIL_PULL_REQUEST },
  },
  {
    surface: 'task-detail-expanded',
    says: 'The same, with one disclosure open rather than two, because a watering job has no technique to open.',
    authority: { pullRequest: TASK_DETAIL_PULL_REQUEST },
  },
  {
    surface: 'onboarding-shortlist',
    says: 'The app narrows the curated catalogue rather than the forty crops the prototype draws, so the list is a different length.',
    authority: { pullRequest: ONBOARDING_PULL_REQUEST },
  },
];
