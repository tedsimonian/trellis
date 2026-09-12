/**
 * Which picture is judged against which, and what has no reference at all.
 *
 * Coverage is stated here rather than implied by whichever files happen to be
 * on the disk. A comparison that quietly skipped half the app would read as a
 * green run, which is the failure this whole instrument exists to prevent, so
 * every surface on either side is either in a pair or is named below with the
 * reason it has none. `coverage.test.ts` holds those two lists against the two
 * catalogues in `surfaces.ts`, so a surface that gains a reference later stops
 * being silently skipped on the same day it gains one.
 *
 * **The reference is the design system's own cards.** It was the retired
 * prototype until 21 August 2026 and a frozen photograph of the app itself
 * until now; `../README.md` says what a green run means and what each of those
 * two answered. The cards are the source of truth for anything a gardener sees,
 * so a run against them answers whether the app matches what was designed
 * rather than whether it has moved since somebody last looked at it.
 *
 * The frozen photograph is still reachable, behind `--reference baseline`,
 * because it answers the other question and the two are worth having apart.
 *
 * `SURFACES.md` states the same mapping in prose. `surfaces.ts` is the
 * machine-readable half and is the one that is true when the two disagree.
 */

import { APP_SURFACES, PROTOTYPE_SURFACES, type Card } from './surfaces.js';

/** Which of the two catalogues a surface belongs to. */
export type Catalogue = 'cards' | 'app';

/**
 * The two halves of the comparison a run can judge the app against.
 *
 * `cards` is the design system's own drawings, captured from the vendored copy
 * in `../cards`, and is what a run does by default. `baseline` is the frozen
 * photograph of the app in `../baseline`, which answers whether anything moved
 * since it was taken. They are two questions rather than two settings of one,
 * so a run says which it asked.
 */
export const REFERENCE_KINDS = ['cards', 'baseline'] as const;

/** One of them. */
export type ReferenceKind = (typeof REFERENCE_KINDS)[number];

/** One picture of the app judged against one reference picture. */
export interface Pairing {
  /** The app surface's name, which is what the pair is called. */
  readonly app: string;
  /** The reference surface it is judged against. */
  readonly reference: string;
}

/**
 * The app surfaces whose reference is not the catalogued surface of the same
 * name.
 *
 * Every line is transcribed from the counterpart column of `SURFACES.md`, which
 * has stated all of them since the harness was built. Two app surfaces may name
 * one catalogued surface, because two screens of the app can be judged against
 * one drawing, and no two do here. The comment above `'onboarding-time'` is
 * where the pair that did until 5 September 2026 is recorded.
 *
 * `null` is the third answer, and it is for the case the fallback below would
 * otherwise get wrong: a catalogued surface of the same name exists and is
 * still not the thing to judge this picture against.
 *
 * Nothing takes it today, and it stays because what it guards against is the
 * two catalogues sharing one naming scheme rather than any one surface. It was
 * `garden-allotment-quiets` until 3 September 2026, when the captain's playtest
 * took the drawing off the Garden tab: the folded panel that surface was about
 * went with it, so the app has no screen of that name at all and the fallback
 * has nothing to get wrong. The day a name collides again, this is where the
 * pair is refused and `WITHOUT_REFERENCE` is where the reason goes.
 */
const NAMED_COUNTERPARTS: Readonly<Record<string, string | null>> = {
  // `repo` is what this repository drew when the catalogue was written. The
  // pairing is the one SURFACES.md states, and it states it as a loose one.
  signin: 'repo',
  // The seeded garden holds one space, so the garden ladder puts the Garden tab
  // on its bottom rung, which is one space drawn.
  garden: 'garden-space',
  'diary-filed': 'diary',
  'onboarding-live': 'onboarding-1',
  'onboarding-found': 'onboarding-1-allow',
  'onboarding-grow': 'onboarding-2',
  // Two of the card's four questions, and the app asks no more than those two
  // of them: the captain's playtest of 5 September 2026 cut what is beside the
  // bed and what is over the top of it, so `onboarding-3-q3` and
  // `onboarding-3-q4` have no screen of the app to name any more.
  'onboarding-question-1': 'onboarding-3',
  'onboarding-question-2': 'onboarding-3-q2',
  // The weekly question, which setting up still asks. Its neighbour on the same
  // card is `onboarding-5`, and nothing is paired with that one any more: the
  // bed's own settings was the last surface in the product to ask what a bed is
  // for, and the captain's playtest of 11 September 2026 took the question out
  // of the product altogether.
  'onboarding-time': 'onboarding-6',
  'onboarding-shortlist': 'onboarding-7',
  'onboarding-plants': 'plants',
};

/** A surface that is photographed and never judged, and why. */
export interface Unreferenced {
  /** Which catalogue it is in. */
  readonly side: Catalogue;
  /** The surface's name. */
  readonly surface: string;
  /** One sentence on why the other side has nothing to judge it against. */
  readonly why: string;
}

/**
 * The queued request that would close the panel-only gap.
 *
 * Seven of the catalogue's thirty surfaces are drawn as a panel on their card
 * rather than as a phone specimen, so there is no picture of a screen to lay
 * the app's over. That is a request to the design system rather than anything
 * this repository can fix, and naming it here keeps the seven reasons from
 * reading as seven separate problems.
 */
const QUEUED_SPECIMEN_REQUEST = 'trellis-three-cards-gain-a-phone-specimen';

/**
 * Every surface with nothing on the other side to judge it against.
 *
 * Nothing here is missing because it was hard: a surface is on this list
 * because one of the two sides does not draw it, and the gap is what the
 * instrument is for.
 */
export const WITHOUT_REFERENCE: readonly Unreferenced[] = [
  {
    side: 'cards',
    surface: 'tasks-second',
    why: 'The card names each job of its own three-job day. The app draws one day of its own length and the harness photographs the first job of it.',
  },
  {
    side: 'cards',
    surface: 'tasks-third',
    why: "The same: the card's stack is three jobs long by hand and the app stack is whatever the season released.",
  },
  {
    side: 'cards',
    surface: 'tasks-done',
    why: 'The day finished. Reaching it in the app means answering every job the season released, which the harness does not do.',
  },
  {
    side: 'cards',
    surface: 'task-detail',
    why: `\`timeline-task-detail.html\` draws the task in full as a panel rather than as a phone specimen, so there is no picture of a screen for the app's to be laid over. ${QUEUED_SPECIMEN_REQUEST} is the queued request for one.`,
  },
  {
    side: 'cards',
    surface: 'task-detail-expanded',
    why: 'The other half of the same gap: the same card, with both disclosures open, and still a panel.',
  },
  {
    side: 'cards',
    surface: 'garden-allotment-quiets',
    why: "Rung three of `garden-scale.html` with its own disclosure open. The rung itself is in a pair, because the app draws that space as a plain list and `garden-allotment` photographs it; the disclosure is not, because the captain's playtest of 3 September 2026 took the drawing off the Garden tab and the panel that folded the quiet containers away went with it, so this half of the rung has no screen of the app to lay over it. `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md` is the running record of what each card still draws that the app does not.",
  },
  {
    side: 'cards',
    surface: 'onboarding-0',
    why: 'The first-run screen. The app draws sign-in first and opens setting up on its own first question, so there is no screen of the app under this name.',
  },
  {
    side: 'cards',
    surface: 'onboarding-1-ask',
    why: "The operating system's own permission sheet, drawn over a dimmed step one. The app raises that sheet through the platform and draws neither it nor an ask of its own, so there is nothing of the app's in that picture.",
  },
  {
    side: 'cards',
    surface: 'onboarding-3',
    why: `\`scenario-four-questions.html\` draws each of the four questions as a \`.card\` inside a \`.grid two\` rather than as a phone specimen, so there is no picture of a screen for the app's to be laid over. ${QUEUED_SPECIMEN_REQUEST} is the queued request for one.`,
  },
  {
    side: 'cards',
    surface: 'onboarding-3-q2',
    why: 'The same card and the same gap, for the second of its four questions.',
  },
  {
    side: 'cards',
    surface: 'onboarding-3-q3',
    why: "The card's third question, which is what is beside the bed. The same card and the same gap, and since the captain's playtest of 5 September 2026 the app does not ask it at all: the shade around a bed is defaulted rather than asked and is changed from the bed's own settings, so there is no screen of the app under this name either.",
  },
  {
    side: 'cards',
    surface: 'onboarding-3-q4',
    why: 'The same card, the same gap and the same cut, for the fourth, which is what is over the top of the bed.',
  },
  {
    side: 'cards',
    surface: 'onboarding-3-read-back',
    why: "The read-back the four questions ended on. `scenario-four-questions.html` draws it as a phone specimen and the app drew it until the captain's playtest of 5 September 2026, which took the whole screen out: the answers are stated as they are given and a screen that repeats them back is a second telling. `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` is what the system is being asked to settle.",
  },
  {
    side: 'cards',
    surface: 'onboarding-4',
    why: 'Which way the bed faces. The card draws the compass as a phone specimen and the app drew it until 5 September 2026, when the question went with the rest of what the flow stopped asking, so there is no screen of the app to lay over it.',
  },
  {
    side: 'cards',
    surface: 'onboarding-5',
    why: 'What the bed is for. Setting up stopped asking it on 5 September 2026 and the bed\'s own settings carried it until 11 September 2026, when the captain asked for that answer to go: "it is just an initial question asked to help set up the space in the beginning, but does not need to affect the garden after creation as the user can pick any plant they want to grow potentially". So no screen of the app asks it at all, and `docs/design-requests/2026-09-11-a-space-that-opens-its-own-settings.md` is what the system is being asked to settle.',
  },
  {
    side: 'cards',
    surface: 'plants',
    why: `\`scenario-plant-list.html\` draws the escape route behind the shortlist as a panel rather than as a phone specimen, so there is no picture of a screen for the app's to be laid over. ${QUEUED_SPECIMEN_REQUEST} is the queued request for one.`,
  },
  {
    side: 'cards',
    surface: 'lock',
    why: '`scenario-notifications.html` draws the lock screen and the app has no surface under it: notifications are sent by the engine and drawn by the phone, so there is nothing of the app to photograph.',
  },
  {
    side: 'app',
    surface: 'task-detail',
    why: `The task detail view. Its card, \`timeline-task-detail.html\`, draws it as a panel rather than as a phone specimen, so this picture has no reference. ${QUEUED_SPECIMEN_REQUEST} is the queued request for one.`,
  },
  {
    side: 'app',
    surface: 'task-detail-expanded',
    why: 'The same screen with both disclosures open, and the same card, so the same gap.',
  },
  {
    side: 'app',
    surface: 'onboarding-question-1',
    why: `Step three, question one. Its card, \`scenario-four-questions.html\`, draws all four questions as panels inside a \`.grid two\` rather than as phone specimens, so this picture has no reference. ${QUEUED_SPECIMEN_REQUEST} is the queued request for one.`,
  },
  {
    side: 'app',
    surface: 'onboarding-question-2',
    why: 'Question two of the same four, on the same card, so the same gap.',
  },
  {
    side: 'app',
    surface: 'onboarding-plants',
    why: `Everything else that grows here. Its card, \`scenario-plant-list.html\`, draws the list as a panel rather than as a phone specimen, so this picture has no reference. ${QUEUED_SPECIMEN_REQUEST} is the queued request for one.`,
  },
  {
    side: 'app',
    surface: 'onboarding-sun',
    why: 'How much sun a bed gets, which the design system published on 25 August 2026 and no card has drawn as a screen since. It is a step of its own from 5 September 2026 rather than one of the container questions. `docs/design-requests/2026-08-25-how-much-sun-does-it-get.md` is what is waiting on an answer.',
  },
  {
    side: 'app',
    surface: 'day-late',
    why: 'One of the six statuses `component-status-line.html` names. It states each status as a line rather than drawing a day around it, and `screens-season-today.html` draws a three-job day of its own with none of the six on its own.',
  },
  {
    side: 'app',
    surface: 'day-frost',
    why: 'The same. The card does draw a frost job, as the first of its three rather than as the status on its own.',
  },
  {
    side: 'app',
    surface: 'day-heat',
    why: 'The same, and the heat glyph is newer than the day card: `component-status-line.html` drew it on 16 August 2026.',
  },
  {
    side: 'app',
    surface: 'day-closing',
    why: 'The same. No card draws a job three quarters through its window.',
  },
  {
    side: 'app',
    surface: 'day-routine',
    why: 'The same. The day card draws a routine job as the third of its three.',
  },
  {
    side: 'app',
    surface: 'day-unconfirmed',
    why: 'The same. `voice-confirmation.html` draws the question as a card body rather than as a phone screen.',
  },
  {
    side: 'app',
    surface: 'day-resting',
    why: 'The day with nothing on it. `scenario-quiet-day.html` draws it and the day card draws its own rest state at the end of a three-job stack, which is a different screen: this one is a day that released nothing at all.',
  },
  {
    side: 'app',
    surface: 'notice-replanned',
    why: 'The quiet strip. `scenario-add-space.html` draws all of its states as bands rather than as screens.',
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
    why: '`screens-sign-in.html` draws it as one of its four specimens and the catalogue names only the first, which is the one the app is judged against.',
  },
  {
    side: 'app',
    surface: 'signin-working',
    why: 'The same card and the same reason: a third specimen the catalogue does not name.',
  },
  {
    side: 'app',
    surface: 'signin-failed',
    why: 'The same card and the same reason: a fourth specimen the catalogue does not name.',
  },
  {
    side: 'app',
    surface: 'signin-landed',
    why: 'No card at all: `component-sign-out.html` names the hole and cannot place it itself.',
  },
  {
    side: 'app',
    surface: 'garden-out-of-reach',
    why: 'None drawn. No card has a database behind it, so none draws the screen that stands where setting up would when a garden cannot be reached.',
  },
  {
    side: 'app',
    surface: 'season-sheet-garden',
    why: 'The day card draws the sheet over one garden; this is the same sheet over seven spaces, where each row says which one it is in.',
  },
  {
    side: 'app',
    surface: 'garden-index-foot',
    why: 'The foot of the index. `garden-scale.html` draws rung two inside one frame and the app puts the sentence that closes the list below the fold, so the picture is scrolled and the card has no second picture of the same list.',
  },
  {
    side: 'app',
    surface: 'garden-foot',
    why: 'The foot of a space, where the way in to adding a plant stands from 11 September 2026. `garden-plot.html` draws that control under the list rather than at the bottom of the screen, and a card specimen is one frame and is not scrolled.',
  },
  {
    side: 'app',
    surface: 'garden-plant',
    why: "One plant, opened. `component-inputs.html` draws the counting panel and places it on no surface, and no card draws a screen for one plant at all. It was `garden-count` until 3 September 2026, when the count became one block of the plant's own screen rather than the whole of it.",
  },
  {
    side: 'app',
    surface: 'garden-waiting',
    why: "A crop chosen and waiting on its sowing window, with the two dates on the plant's own screen. Every garden the cards draw is drawn in a season already under way, so none of them holds a bed whose crop the calendar has not reached yet.",
  },
  {
    side: 'app',
    surface: 'garden-crowded',
    why: 'No card draws a space this full. This is twelve beds in one space, which is the count the plain list of what is in them has to stay readable at.',
  },
  {
    side: 'app',
    surface: 'garden-setup',
    why: '`garden-plot.html` draws what each plant needs to grow in as a block at the foot of the space rather than as a screen of its own, so there is no specimen for the screen the one setup control opens here.',
  },
  {
    side: 'app',
    surface: 'garden-settings',
    why: "A bed's own settings, which every answer the gardener wrote about the bed moved behind on 11 September 2026. `garden-space-settings.html` draws the rows and the catalogue was written before that card existed, so no catalogued surface names it.",
  },
  {
    side: 'app',
    surface: 'garden-resting',
    why: 'Whether the product plans for a bed at all. `garden-paused-space.html` draws the question and the catalogue was written before it, so no catalogued surface names it.',
  },
  {
    side: 'app',
    surface: 'garden-name',
    why: '`component-naming.html` draws the screen and the field on it, and the catalogue was written before a name could be changed at all.',
  },
  {
    side: 'app',
    surface: 'diary-loading',
    why: "`component-states.html` draws the lane's skeleton under Loading as a specimen rather than as a screen.",
  },
  {
    side: 'app',
    surface: 'city',
    why: 'The You tab draws the chevron and no card draws the question behind it.',
  },
  {
    side: 'app',
    surface: 'you-time',
    why: 'How much time the gardener will give, on the view the row opens. `component-surfaces.html` draws that row with a band beside it and `scenario-onboarding.html` draws the bands as a question, so nothing in the system draws an amount, a unit and a period at all.',
  },
  {
    side: 'app',
    surface: 'you-hour',
    why: '`screens-daily-message.html` draws the list and draws it on a screen of its own, so no card draws it over the view that replaced that screen.',
  },
  {
    side: 'app',
    surface: 'you-notifications',
    why: 'The view itself, which the captain asked for on 11 September 2026. No card draws a list of every kind of message, because the system draws one screen about the daily message and nothing about the rest. `docs/design-requests/2026-09-11-every-notification-is-the-gardeners.md` is the request for one.',
  },
  {
    side: 'app',
    surface: 'you-notifications-message-off',
    why: 'The same view with the daily message off. It is the state the notification scenario writes no copy at all for, and the card writes all of it on a screen this view replaced.',
  },
  {
    side: 'app',
    surface: 'you-notifications-frost-off',
    why: "The same view with the frost warning off. No card draws it at all: `screens-daily-message.html` states that the frost warning comes either way, which is the defect the captain's playtest of 11 September 2026 asked to be rid of.",
  },
  {
    side: 'app',
    surface: 'you-notifications-refused',
    why: "The same view on a refusing phone. The card adds that state itself, on the captain's decision of 15 August 2026, and draws it as a card on the screen this view replaced.",
  },
  {
    side: 'app',
    surface: 'you-none-delivered',
    why: 'The same fact one screen out, said on the You tab own group heading. No card heads a group with it, because the system says it in a paragraph on a screen that no longer exists.',
  },
  {
    side: 'app',
    surface: 'account',
    why: '`component-sign-out.html` draws it and the catalogue was written before that card existed.',
  },
  {
    side: 'app',
    surface: 'account-working',
    why: 'The same card and the same reason.',
  },
  {
    side: 'app',
    surface: 'account-failed',
    why: 'The same card and the same reason.',
  },
  {
    side: 'app',
    surface: 'onboarding-town',
    why: 'The typed-town route. `scenario-onboarding.html` draws the permission road and the catalogue has no state of its own for the other one.',
  },
  {
    side: 'app',
    surface: 'onboarding-greenhouse',
    why: 'Only a greenhouse is asked it, and no card walks a gardener who chooses one.',
  },
  {
    side: 'app',
    surface: 'onboarding-how-many',
    why: "None drawn. The card folds how many of them there are into its own first question, and this is the one surface a plan's container ceiling changes.",
  },
  {
    side: 'app',
    surface: 'add-space-grow',
    why: 'None drawn. `garden-plot.html` states adding a space as a table of steps rather than drawing any of them.',
  },
  {
    side: 'app',
    surface: 'add-space-name',
    why: 'None drawn. `component-inputs.html` draws the field it holds, pre-filled with a name, and places it on no screen.',
  },
];

/**
 * The reference surface an app surface is judged against.
 *
 * @param app - The app surface's name.
 * @returns The catalogued surface's name, or null when it has none.
 */
export function counterpartOf(app: string): string | null {
  if (app in NAMED_COUNTERPARTS) return NAMED_COUNTERPARTS[app] ?? null;
  return PROTOTYPE_SURFACES.some((surface) => surface.name === app) ? app : null;
}

/**
 * The design system's own drawing of a catalogued surface.
 *
 * @param reference - The catalogued surface's name.
 * @returns Its card, or null where the design system draws no phone specimen of
 *   it and where the name is not a catalogued surface at all.
 */
export function cardOf(reference: string): Card | null {
  return PROTOTYPE_SURFACES.find((surface) => surface.name === reference)?.card ?? null;
}

/**
 * Every pair the comparison judges, in the order the app catalogue names them.
 *
 * @param kind - Which half the app is judged against.
 * @returns The pairs.
 */
export function pairings(kind: ReferenceKind): readonly Pairing[] {
  const pairs: Pairing[] = [];
  for (const surface of APP_SURFACES) {
    if (kind === 'baseline') {
      pairs.push({ app: surface.name, reference: surface.name });
      continue;
    }
    const reference = counterpartOf(surface.name);
    if (reference !== null && cardOf(reference) !== null) {
      pairs.push({ app: surface.name, reference });
    }
  }
  return pairs;
}

/**
 * Every surface the comparison judges, in the order the catalogue names them.
 *
 * @param kind - Which half the app is judged against.
 * @returns The app surface names.
 */
export function judgedSurfaces(kind: ReferenceKind): readonly string[] {
  return pairings(kind).map((pair) => pair.app);
}

/**
 * Every card picture a run has to have taken, in catalogue order.
 *
 * Derived from the pairs rather than from the catalogue, so a card-backed
 * surface no app screen is judged against is never captured: the run would
 * photograph it and then have nothing to lay it over.
 *
 * @returns The catalogued surface names, each named once.
 */
export function referencedCards(): readonly string[] {
  const wanted = new Set(pairings('cards').map((pair) => pair.reference));
  return PROTOTYPE_SURFACES.map((surface) => surface.name).filter((name) => wanted.has(name));
}

/**
 * Whether a name is a surface the comparison could judge.
 *
 * Asked of the whole app catalogue rather than of the pairs, because a reviewer
 * naming a surface with no reference has named a real surface and is owed the
 * reason it is unreferenced rather than a sentence saying it does not exist.
 *
 * @param name - The name asked for.
 * @returns Whether the catalogue holds it.
 */
export function isJudgedSurface(name: string): boolean {
  return APP_SURFACES.some((surface) => surface.name === name);
}

/**
 * The surfaces of one side that are in no pair.
 *
 * @param side - Which catalogue to look in.
 * @returns Their names, in catalogue order.
 */
export function unpaired(side: Catalogue): readonly string[] {
  const paired = new Set(
    pairings('cards').map((pair) => (side === 'app' ? pair.app : pair.reference)),
  );
  const catalogue = side === 'app' ? APP_SURFACES : PROTOTYPE_SURFACES;
  return catalogue.map((surface) => surface.name).filter((name) => !paired.has(name));
}

/**
 * What a run says about the surfaces it did not judge.
 *
 * @param side - Which catalogue to answer for.
 * @returns One entry a surface, in catalogue order, each with its reason.
 */
export function unreferenced(side: Catalogue): readonly Unreferenced[] {
  const stated = new Map(
    WITHOUT_REFERENCE.filter((entry) => entry.side === side).map((entry) => [entry.surface, entry]),
  );
  return unpaired(side).map(
    (name) => stated.get(name) ?? { side, surface: name, why: 'No reason has been written down.' },
  );
}
