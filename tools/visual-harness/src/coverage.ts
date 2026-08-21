/**
 * Which picture is judged against which, and what is not judged at all.
 *
 * Coverage is stated here rather than implied by whichever files happen to be
 * on the disk. A comparison that quietly skipped half the app would read as a
 * green run, which is the failure this whole instrument exists to prevent, so
 * every surface on either side is either in a pair or is named below with the
 * reason it has no counterpart. `coverage.test.ts` holds those two lists against
 * the two catalogues in `surfaces.ts`, so a surface that gains a counterpart
 * later stops being silently skipped on the same day it gains it.
 *
 * `SURFACES.md` states the same mapping in prose, in the counterpart column of
 * its two tables. This file is the machine-readable half of that column and, as
 * with `surfaces.ts`, it is the one that is true when the two disagree.
 */

import { APP_SURFACES, PROTOTYPE_SURFACES } from './surfaces.js';

/** Which of the two catalogues a surface belongs to. */
export type Catalogue = 'proto' | 'app';

/** One picture of the app judged against one picture of the prototype. */
export interface Pairing {
  /** The app surface's name, which is what the pair is called. */
  readonly app: string;
  /** The prototype surface it is judged against. */
  readonly proto: string;
}

/**
 * The app surfaces whose counterpart is not the prototype surface of the same
 * name.
 *
 * Every line is transcribed from the counterpart column of `SURFACES.md`, which
 * has stated all of them since the harness was built. A prototype surface may be
 * named twice: the prototype asks what a bed is for both at onboarding and from
 * the garden, and the app draws each of those as a screen of its own.
 *
 * `null` is the third answer, and it is for the case the fallback below would
 * otherwise get wrong: a prototype surface of the same name exists and is still
 * not the thing to judge this picture against. One surface takes it, and
 * `WITHOUT_COUNTERPART` carries the reason.
 */
const NAMED_COUNTERPARTS: Readonly<Record<string, string | null>> = {
  // `repo` is what this repository drew when the prototype was made. The pairing
  // is the one SURFACES.md states, and it states it as a loose one.
  signin: 'repo',
  // The seeded garden holds one space, so the garden ladder puts the Garden tab
  // on its bottom rung, which is one space drawn.
  garden: 'garden-space',
  'diary-filed': 'diary',
  // Photographed scrolled to the panel it is named after, which the prototype
  // of the same name never scrolls to. See `WITHOUT_COUNTERPART`.
  'garden-allotment-quiets': null,
  'garden-purpose': 'onboarding-5',
  'onboarding-live': 'onboarding-1',
  'onboarding-found': 'onboarding-1-allow',
  'onboarding-grow': 'onboarding-2',
  'onboarding-question-1': 'onboarding-3',
  'onboarding-question-2': 'onboarding-3-q2',
  'onboarding-question-3': 'onboarding-3-q3',
  'onboarding-question-4': 'onboarding-3-q4',
  'onboarding-read-back': 'onboarding-3-read-back',
  'onboarding-facing': 'onboarding-4',
  'onboarding-purpose': 'onboarding-5',
  'onboarding-time': 'onboarding-6',
  'onboarding-shortlist': 'onboarding-7',
  'onboarding-plants': 'plants',
};

/** A surface that is photographed and never judged, and why. */
export interface Uncounterparted {
  /** Which catalogue it is in. */
  readonly side: Catalogue;
  /** The surface's name. */
  readonly surface: string;
  /** One sentence on why the other side has nothing to judge it against. */
  readonly why: string;
}

/**
 * Every surface with nothing on the other side to judge it against.
 *
 * Each reason is `SURFACES.md`'s own. Nothing here is missing because it was
 * hard: a surface is on this list because one of the two products does not have
 * it, and the gap is what the instrument is for.
 */
export const WITHOUT_COUNTERPART: readonly Uncounterparted[] = [
  {
    side: 'proto',
    surface: 'tasks-second',
    why: 'The prototype names each job of its own three-job day. The app draws one day of its own length and the harness photographs the first job of it.',
  },
  {
    side: 'proto',
    surface: 'tasks-third',
    why: 'The same: the prototype stack is three jobs long by hand and the app stack is whatever the season released.',
  },
  {
    side: 'proto',
    surface: 'tasks-done',
    why: 'The day finished. Reaching it in the app means answering every job the season released, which the harness does not do.',
  },
  {
    side: 'proto',
    surface: 'onboarding-0',
    why: 'The first-run screen. The app draws sign-in first and opens onboarding on its own first question, so there is no screen of the app under this name.',
  },
  {
    side: 'proto',
    surface: 'onboarding-1-ask',
    why: "The operating system's own permission sheet, drawn over a dimmed step one. The app raises that sheet through the platform and draws neither it nor an ask of its own, so there is nothing of the app's in that picture.",
  },
  {
    side: 'proto',
    surface: 'garden-allotment-quiets',
    why: 'The other half of the same gap. The drawing of this state differs from the drawing of the folded one by a single row at the foot of the frame, and the app picture it used to be judged against is now scrolled to the panel itself.',
  },
  {
    side: 'proto',
    surface: 'lock',
    why: 'The lock screen, which is a later slice.',
  },
  {
    side: 'app',
    surface: 'day-late',
    why: 'One of the six statuses `component-status-line.html` names. The prototype draws a three-job day of its own and none of the six on its own.',
  },
  {
    side: 'app',
    surface: 'day-frost',
    why: 'The same. The prototype does draw a frost job, but as the first of its three rather than as the status on its own.',
  },
  {
    side: 'app',
    surface: 'day-heat',
    why: 'The same, and the heat glyph is newer than the prototype: `component-status-line.html` drew it on 16 August 2026.',
  },
  {
    side: 'app',
    surface: 'day-closing',
    why: 'The same. The prototype draws no job three quarters through its window.',
  },
  {
    side: 'app',
    surface: 'day-routine',
    why: 'The same. The prototype draws a routine job as the third of its three.',
  },
  {
    side: 'app',
    surface: 'day-unconfirmed',
    why: 'The same. `voice-confirmation.html` draws the question and the prototype does not.',
  },
  {
    side: 'app',
    surface: 'day-resting',
    why: "The day with nothing on it. `scenario-quiet-day.html` draws it and the prototype's own state machine has no quiet day, so there is nothing of the same name to judge it against.",
  },
  {
    side: 'app',
    surface: 'notice-replanned',
    why: "The quiet strip. `scenario-add-space.html` draws all five of its states and the prototype's state machine has none of them.",
  },
  {
    side: 'app',
    surface: 'notice-offline',
    why: 'The same. `component-states.html` draws this band as a specimen and places it on no screen.',
  },
  {
    side: 'app',
    surface: 'notice-stale',
    why: 'The same, and it is the one band that leaves the resting hue.',
  },
  {
    side: 'app',
    surface: 'notice-failed',
    why: 'The same. The ruled late card with the one action under it.',
  },
  {
    side: 'app',
    surface: 'notice-refused',
    why: 'The same, with nothing under it, and the absence is the specimen.',
  },
  {
    side: 'app',
    surface: 'signin-returning',
    why: 'No prototype counterpart. `screens-sign-in.html` draws it.',
  },
  {
    side: 'app',
    surface: 'signin-working',
    why: 'No prototype counterpart. `screens-sign-in.html` draws it.',
  },
  {
    side: 'app',
    surface: 'signin-failed',
    why: 'No prototype counterpart. `screens-sign-in.html` draws it.',
  },
  {
    side: 'app',
    surface: 'signin-landed',
    why: 'No prototype counterpart, and no card either: `component-sign-out.html` names the hole and cannot place it itself.',
  },
  {
    side: 'app',
    surface: 'season-sheet-garden',
    why: 'The prototype draws one garden; this is the same sheet over eight spaces, where each row says which one it is in.',
  },
  {
    side: 'app',
    surface: 'garden-count',
    why: '`component-inputs.html` draws the counting panel and places it on no surface.',
  },
  {
    side: 'app',
    surface: 'garden-waiting',
    why: 'A crop chosen and waiting on its sowing window, with the two dates under its chip. Every garden the prototype draws is drawn in a season that is already under way, so no card in it holds a bed whose crop the calendar has not reached yet.',
  },
  {
    side: 'app',
    surface: 'garden-crowded',
    why: 'The prototype draws no space that fills the picture. This is twelve beds in one box, which is the only way to see the drawing re-pack into more, smaller columns rather than grow taller.',
  },
  {
    side: 'app',
    surface: 'diary-loading',
    why: "`component-states.html` draws the lane's skeleton under Loading, and the prototype has no loading state.",
  },
  {
    side: 'app',
    surface: 'garden-foot',
    why: '`garden-plot.html` draws the purpose row and puts it below the fold on purpose; the prototype does not scroll.',
  },
  {
    side: 'app',
    surface: 'garden-allotment-quiets',
    why: "The disclosed quiet panel, which the app draws several hundred rows below the fold and the picture is therefore scrolled to. The prototype does not scroll: it draws the panel's heading at the fold and one of its eleven rows under that, clipped, so there is no picture of the disclosed panel to lay this one over. The head of that space is judged whole by `garden-allotment` beside it.",
  },
  {
    side: 'app',
    surface: 'garden-name',
    why: '`component-naming.html` draws the screen and the field on it, and the prototype was made before a name could be changed at all.',
  },
  {
    side: 'app',
    surface: 'place',
    why: 'The prototype draws the chevron and no screen behind it, and no card draws it either.',
  },
  {
    side: 'app',
    surface: 'place-source',
    why: 'The same, for the same reason.',
  },
  {
    side: 'app',
    surface: 'daily-message',
    why: 'No prototype counterpart. `screens-daily-message.html` draws it, and the prototype was made before that card existed.',
  },
  {
    side: 'app',
    surface: 'daily-message-off',
    why: 'The same. It is the state the notification scenario writes no copy at all for, and the card writes all of it.',
  },
  {
    side: 'app',
    surface: 'daily-message-refused',
    why: 'The same. The card adds this state itself, on the captain\u2019s decision of 15 August 2026.',
  },
  {
    side: 'app',
    surface: 'notices',
    why: 'No prototype counterpart and no card either. `docs/licensing.md` is what asks for the screen.',
  },
  {
    side: 'app',
    surface: 'account',
    why: 'No prototype counterpart. `component-sign-out.html` draws it.',
  },
  {
    side: 'app',
    surface: 'account-working',
    why: 'No prototype counterpart. `component-sign-out.html` draws it.',
  },
  {
    side: 'app',
    surface: 'account-failed',
    why: 'No prototype counterpart. `component-sign-out.html` draws it.',
  },
  {
    side: 'app',
    surface: 'onboarding-town',
    why: "The prototype's postcode route has no state of its own.",
  },
  {
    side: 'app',
    surface: 'onboarding-greenhouse',
    why: 'Only a greenhouse is asked it, and the prototype never chooses one.',
  },
  {
    side: 'app',
    surface: 'onboarding-how-many',
    why: "None drawn. The prototype folds how many of them there are into its own first question, and this is the one surface the free tier's container ceiling changes.",
  },
  {
    side: 'app',
    surface: 'add-space-grow',
    why: 'None drawn. `garden-plot.html` states the six steps in a table rather than drawing them.',
  },
  {
    side: 'app',
    surface: 'add-space-name',
    why: 'None drawn. `component-inputs.html` draws the field it holds, pre-filled with a name.',
  },
  {
    side: 'app',
    surface: 'garden-out-of-reach',
    why: 'None drawn. The prototype has no database behind it, so it never draws the screen that stands where setting up would when a garden cannot be reached.',
  },
];

/**
 * The prototype surface an app surface is judged against.
 *
 * @param app - The app surface's name.
 * @returns The prototype surface's name, or null when it has no counterpart.
 */
export function counterpartOf(app: string): string | null {
  if (app in NAMED_COUNTERPARTS) return NAMED_COUNTERPARTS[app] ?? null;
  return PROTOTYPE_SURFACES.some((surface) => surface.name === app) ? app : null;
}

/**
 * Every pair the comparison judges, in the order the app catalogue names them.
 *
 * @returns The pairs.
 */
export function pairings(): readonly Pairing[] {
  const pairs: Pairing[] = [];
  for (const surface of APP_SURFACES) {
    const proto = counterpartOf(surface.name);
    if (proto !== null) pairs.push({ app: surface.name, proto });
  }
  return pairs;
}

/**
 * The surfaces of one side that are in no pair.
 *
 * @param side - Which catalogue to look in.
 * @returns Their names, in catalogue order.
 */
export function unpaired(side: Catalogue): readonly string[] {
  const paired = new Set(pairings().map((pair) => (side === 'app' ? pair.app : pair.proto)));
  const catalogue = side === 'app' ? APP_SURFACES : PROTOTYPE_SURFACES;
  return catalogue.map((surface) => surface.name).filter((name) => !paired.has(name));
}
