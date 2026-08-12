/**
 * Every surface either side can be driven to, and the exact state that reaches
 * it.
 *
 * One catalogue, read by both sides, because a comparison is only a comparison
 * when the two pictures are of the same thing. `SURFACES.md` is written from
 * this file by hand and states the same mapping in prose; when the two disagree,
 * this file is the one that is true.
 */

/**
 * A patch handed to the prototype's own `setState`.
 *
 * The prototype is one React class component whose state is the whole state
 * machine, at lines 677 to 831 of `Trellis App.dc.html`. Driving it by patching
 * that state is what lets a surface be reached in one step rather than by
 * replaying the clicks that would reach it, and it is the only way to reach a
 * state such as `step: 1.5` whose control is an operating system sheet.
 */
export type PrototypeState = Readonly<Record<string, unknown>>;

/** One surface of the prototype. */
export interface PrototypeSurface {
  /** What the harness calls it, and what its file is named after. */
  readonly name: string;
  /** One line on what the surface is, for `--list`. */
  readonly summary: string;
  /** The state patch that reaches it. */
  readonly state: PrototypeState;
}

/** One surface of the app, as it exists on `develop` today. */
export interface AppSurface {
  /** What the harness calls it. The prototype surface of the same name is its counterpart. */
  readonly name: string;
  /** One line on what the surface is, for `--list`. */
  readonly summary: string;
  /** Whether a signed-in session is seeded before the app is loaded. */
  readonly signedIn: boolean;
  /** The accessible names of the controls pressed after load, in order. */
  readonly steps: readonly string[];
  /**
   * The page title the surface sits under.
   *
   * React Navigation writes the screen's own name into the document title on
   * the web, so this says which screen is underneath even when a sheet is over
   * it. It is the check that no amount of shared copy can fool: the Garden
   * screen embeds the day's own card, so `Not today` is drawn there too, and
   * text alone let a run photograph Garden and file it as Tasks.
   */
  readonly titledWhen: string;

  /**
   * Text this surface draws and no other one does.
   *
   * Checked after the steps and before the shutter, because the tab bar's own
   * labels are on every signed-in screen and a run that watched for one of
   * those could photograph any of them. One did, on 2026-08-11.
   */
  readonly drawnWhen: string;

  /**
   * Whether the app draws the fixture garden instead of its own.
   *
   * The garden the app opens on is generated at build time from one curated
   * space, so the ladder never reaches the index and never shortlists a
   * drawing. Two of the three garden surfaces the design system draws are
   * unreachable without this, and a surface with no picture cannot be reviewed.
   * `apps/app/src/garden/harness-garden.ts` is the fixture and says the rest.
   */
  readonly fixtureGarden?: boolean;
}

/**
 * The state every prototype surface starts from.
 *
 * The component's own initial state, restated so that each patch below says
 * only what its surface changes. Without it a run that had just captured the
 * season sheet would capture the next surface with the sheet still up.
 */
const PROTOTYPE_BASE: PrototypeState = {
  flow: 'app',
  tab: 'tasks',
  job: 0,
  sheet: false,
  detail: false,
  thin: false,
  why: false,
  garden: 'index',
  quiets: false,
  step: 0,
  plants: false,
};

/**
 * The eleven surfaces, and the states within them that are separate pictures.
 *
 * A surface here is one thing a reviewer looks at, which is finer than the
 * eleven the state machine's own note names: the task stack is one surface with
 * four states in it, and a disclosure that is open is a different picture from
 * the same disclosure closed. Every state a control can reach is a state the
 * app has to match, so every one of them gets a name.
 */
export const PROTOTYPE_SURFACES: readonly PrototypeSurface[] = [
  {
    name: 'repo',
    summary: 'Sign-in, as the repository rendered it when the prototype was drawn.',
    state: { flow: 'repo' },
  },
  {
    name: 'tasks',
    summary: 'Tasks, the season screen, on the first of three jobs.',
    state: { job: 0 },
  },
  {
    name: 'tasks-second',
    summary: 'Tasks, on the second job.',
    state: { job: 1 },
  },
  {
    name: 'tasks-third',
    summary: 'Tasks, on the third and last job.',
    state: { job: 2 },
  },
  {
    name: 'tasks-done',
    summary: 'Tasks, with the day finished and the next thing named.',
    state: { job: 3 },
  },
  {
    name: 'season-sheet',
    summary: 'The whole season, in the sheet over the Tasks screen.',
    state: { sheet: true },
  },
  {
    name: 'task-detail',
    summary: 'One task in full, with both disclosures closed.',
    state: { detail: true },
  },
  {
    name: 'task-detail-expanded',
    summary: 'The same task with "How do I thin?" and "Why now?" both open.',
    state: { detail: true, thin: true, why: true },
  },
  {
    name: 'garden-index',
    summary: 'Garden, the index: seven spaces sorted by what needs you.',
    state: { tab: 'garden', garden: 'index' },
  },
  {
    name: 'garden-space',
    summary: 'Garden, one space drawn: ground, containers and plant glyphs.',
    state: { tab: 'garden', garden: 'space' },
  },
  {
    name: 'garden-allotment',
    summary: 'Garden, one space of fourteen containers, with the quiets folded away.',
    state: { tab: 'garden', garden: 'allotment' },
  },
  {
    name: 'garden-allotment-quiets',
    summary: 'The same space with the eleven quiet containers disclosed.',
    state: { tab: 'garden', garden: 'allotment', quiets: true },
  },
  {
    name: 'diary',
    summary: 'Diary, one book for the whole garden, filed by date.',
    state: { tab: 'diary' },
  },
  {
    name: 'you',
    summary: 'You, stated as values rather than switches.',
    state: { tab: 'you' },
  },
  {
    name: 'onboarding-0',
    summary: 'Onboarding, first run.',
    state: { flow: 'onboarding', step: 0 },
  },
  {
    name: 'onboarding-1',
    summary: 'Onboarding, step one.',
    state: { flow: 'onboarding', step: 1 },
  },
  {
    name: 'onboarding-1-ask',
    summary: 'Onboarding, the app asking before the operating system does.',
    state: { flow: 'onboarding', step: 1.5 },
  },
  {
    name: 'onboarding-1-allow',
    summary: "Onboarding, the operating system's own permission sheet.",
    state: { flow: 'onboarding', step: 1.8 },
  },
  {
    name: 'onboarding-2',
    summary: 'Onboarding, step two.',
    state: { flow: 'onboarding', step: 2 },
  },
  {
    name: 'onboarding-3',
    summary: 'Onboarding, step three.',
    state: { flow: 'onboarding', step: 3 },
  },
  {
    name: 'onboarding-3-photo',
    summary: 'Onboarding, the photo step.',
    state: { flow: 'onboarding', step: 3.5 },
  },
  {
    name: 'onboarding-4',
    summary: 'Onboarding, step four.',
    state: { flow: 'onboarding', step: 4 },
  },
  {
    name: 'onboarding-5',
    summary: 'Onboarding, step five, the shortlist.',
    state: { flow: 'onboarding', step: 5 },
  },
  {
    name: 'onboarding-6',
    summary: 'Onboarding, step six.',
    state: { flow: 'onboarding', step: 6 },
  },
  {
    name: 'onboarding-7',
    summary: 'Onboarding, step seven, the last one before anything is written.',
    state: { flow: 'onboarding', step: 7 },
  },
  {
    name: 'plants',
    summary: 'Everything else that grows here, the escape route behind the shortlist.',
    state: { flow: 'onboarding', plants: true },
  },
  {
    name: 'lock',
    summary: 'The lock screen: one digest a day and one frost interrupt.',
    state: { flow: 'lock' },
  },
];

/**
 * The surfaces the app on `develop` has today.
 *
 * Twelve, against the prototype's twenty-seven, and the gap is the point of the
 * instrument rather than a shortcoming of it. Onboarding and the lock screen
 * have no counterpart in the app yet, so there is nothing to drive them to and
 * nothing to photograph.
 *
 * The four garden surfaces after the first are drawn on the fixture garden, for
 * the reason `fixtureGarden` gives.
 */
/**
 * The two spaces the harness opens from the index.
 *
 * A row is one control with several lines of text on it, so its accessible name
 * is the whole row read out. These name the part of it a person would call the
 * row, and `clickByName` matches the rest.
 */
const GARDEN_ROW = { backBeds: 'Back beds', allotment: 'Allotment' } as const;

/** The heading over the quiet group of the index, which only the index draws. */
const GROWING_QUIETLY = 'Growing quietly';

/** A container the allotment lists only once its quiet panel is open. */
const QUIET_ROW = 'The strawberry row';

/**
 * What the panel of folded containers on the allotment is called.
 *
 * A digit and not a word: `countWord` in `apps/app/src/day/copy.ts` spells out
 * one to nine and hands anything above that back as a numeral, so the allotment's
 * eleven quiet containers read as "11". The app draws the heading and this side
 * has to match it, which is why the number is here as the app writes it.
 */
const QUIET_PANEL_HEADING = '11 containers are fine';

/**
 * The words in the middle of the day card's accessible name, which is how the
 * detail view is reached.
 *
 * A card is one control with the kicker, the headline, the card body and the
 * whole window bar read out as its name, so the job's own words are neither the
 * name nor the start of it and `clickByName` matches them where they are. This
 * is the opening of the watering headline, which the seeded season puts first on
 * the stage every day it still reaches; a regenerated season that opened on a
 * different job would move it.
 */
const THE_JOB_ON_THE_STAGE = 'Water the';

/** The panel title over the success criterion, which only the detail view draws. */
const KNOW_IT_WORKED = 'You will know it worked when';

/** What the reason behind the job says once it is open. */
const HIDE_THE_REASON = 'Hide the reason';

export const APP_SURFACES: readonly AppSurface[] = [
  {
    name: 'signin',
    summary: 'The sign-in surface, with no session.',
    signedIn: false,
    titledWhen: 'Trellis',
    drawnWhen: 'You will not be asked for anything else until it is needed.',
    steps: [],
  },
  {
    name: 'tasks',
    summary: 'The Tasks tab, which is home.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Not today',
    steps: [],
  },
  {
    name: 'season-sheet',
    summary: 'The whole season, in the sheet over the Tasks screen.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Your first season',
    steps: ['The whole season'],
  },
  {
    name: 'task-detail',
    summary: 'One task in full, one step from the card, with every disclosure closed.',
    signedIn: true,
    // The detail is a screen pushed over the Tasks tab rather than a fifth
    // destination, and the browser title is the innermost focused route, so this
    // is what tells a picture of the detail from a picture of the day beneath it.
    titledWhen: 'Task',
    drawnWhen: KNOW_IT_WORKED,
    steps: [THE_JOB_ON_THE_STAGE],
  },
  {
    name: 'task-detail-expanded',
    summary: 'The same task with the reason behind it open.',
    signedIn: true,
    titledWhen: 'Task',
    drawnWhen: HIDE_THE_REASON,
    // One disclosure rather than the prototype's two. The technique control is
    // drawn only for a job with a named action behind it, and the watering job
    // the seeded season opens on has none: a gardener told to water is not
    // being asked to learn anything the figure does not already say.
    steps: [THE_JOB_ON_THE_STAGE, 'Why now?'],
  },
  {
    name: 'garden',
    summary: "The Garden tab, on the app's own garden: one space, drawn.",
    signedIn: true,
    titledWhen: 'Garden',
    // The seeded space's own name, because the garden the app ships with holds
    // one space and the tab therefore opens on that space rather than on the
    // index. `The garden` is the index's title and this surface never draws it.
    drawnWhen: 'Back yard raised bed',
    steps: ['Garden'],
  },
  {
    name: 'garden-index',
    summary: 'Garden, the index: eight spaces sorted by what needs you.',
    signedIn: true,
    titledWhen: 'Garden',
    drawnWhen: GROWING_QUIETLY,
    steps: ['Garden'],
    fixtureGarden: true,
  },
  {
    name: 'garden-space',
    summary: 'Garden, one space drawn: ground, containers and plant glyphs.',
    signedIn: true,
    titledWhen: 'Garden',
    drawnWhen: GARDEN_ROW.backBeds,
    steps: ['Garden', GARDEN_ROW.backBeds],
    fixtureGarden: true,
  },
  {
    name: 'garden-allotment',
    summary: 'Garden, one space of fourteen containers, with the quiets folded away.',
    signedIn: true,
    titledWhen: 'Garden',
    drawnWhen: QUIET_PANEL_HEADING,
    steps: ['Garden', GARDEN_ROW.allotment],
    fixtureGarden: true,
  },
  {
    name: 'garden-allotment-quiets',
    summary: 'The same space with the eleven quiet containers disclosed.',
    signedIn: true,
    titledWhen: 'Garden',
    drawnWhen: QUIET_ROW,
    steps: ['Garden', GARDEN_ROW.allotment, QUIET_PANEL_HEADING],
    fixtureGarden: true,
  },
  {
    name: 'diary',
    summary: 'The Diary tab.',
    signedIn: true,
    titledWhen: 'Diary',
    drawnWhen: 'The diary',
    steps: ['Diary'],
  },
  {
    name: 'you',
    summary: 'The You tab.',
    signedIn: true,
    titledWhen: 'You',
    drawnWhen: 'The app',
    steps: ['You'],
  },
];

/**
 * Applies the base state under a surface's patch.
 *
 * @param surface - The surface being reached.
 * @returns The whole state to hand the prototype.
 */
export function prototypeStateFor(surface: PrototypeSurface): PrototypeState {
  return { ...PROTOTYPE_BASE, ...surface.state };
}

/**
 * Picks the surfaces a run was asked for.
 *
 * @param all - Every surface the side offers.
 * @param requested - The names asked for, or `all`.
 * @returns The surfaces to capture, in catalogue order.
 * @throws {Error} When a requested name is not in the catalogue.
 */
export function selectSurfaces<T extends { readonly name: string }>(
  all: readonly T[],
  requested: readonly string[],
): readonly T[] {
  if (requested.length === 0 || requested.includes('all')) return all;
  const unknown = requested.filter((name) => !all.some((surface) => surface.name === name));
  if (unknown.length > 0) {
    throw new Error(
      `No such surface: ${unknown.join(', ')}. Run with --list to see the names this side accepts.`,
    );
  }
  return all.filter((surface) => requested.includes(surface.name));
}
