/**
 * Every surface either side can be driven to, and the exact state that reaches
 * it.
 *
 * One catalogue, read by both sides, because a comparison is only a comparison
 * when the two pictures are of the same thing. `SURFACES.md` is written from
 * this file by hand and states the same mapping in prose; when the two disagree,
 * this file is the one that is true.
 */

import type { TimePeriod, TimeUnit } from '@trellis/domain';

import { STUB_USER } from './stub-user.js';
import type { Binding } from './what-the-screen-reaches.js';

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

/**
 * Where the design system draws a surface, and how to reach the state it draws.
 *
 * This is the whole contract for a card-backed surface. A card is a page of the
 * design system with several phone specimens on it, so a surface names the card
 * file, one CSS selector that picks its own specimen out of that page, and the
 * clicks that move the specimen to the state this surface is about.
 *
 * The selector has to match exactly one element and `cards.ts` refuses a run
 * where it matches none or several: the cards carry no per-specimen identifier,
 * so every selector here is a structural path and a card that is refreshed with
 * a specimen added above one of them has to fail loudly rather than photograph
 * the neighbour under this name.
 */
export interface Card {
  /** The card's file name, inside `../cards`. */
  readonly file: string;
  /** A CSS selector for the one `.screen` this surface is drawn on. */
  readonly specimen: string;
  /**
   * The specimen's own controls, pressed in order before the shutter.
   *
   * CSS selectors rather than accessible names, because a card's specimen is
   * redrawn by its own script after each press, so each one is resolved again
   * against the specimen at the moment it is pressed. Each has to match at
   * least one element, and the first is the one pressed.
   */
  readonly clicks?: readonly string[];
}

/** One surface of the prototype. */
export interface PrototypeSurface {
  /** What the harness calls it, and what its file is named after. */
  readonly name: string;
  /** One line on what the surface is, for `--list`. */
  readonly summary: string;
  /**
   * The state patch that reaches it, where the prototype drew it at all.
   *
   * Absent on a surface the design system draws and the prototype never did.
   * The prototype is a frozen artefact no machine here can refresh, so a screen
   * the system published after it was frozen has no state that reaches it, and
   * the absence is written as an absence: inventing a patch would name a state
   * the artefact does not have. `prototypeStateFor` refuses such a surface
   * rather than driving the prototype to whatever the base state draws.
   */
  readonly state?: PrototypeState;
  /**
   * The design system's own drawing of this surface, where it draws one.
   *
   * Every catalogued surface names one today, and `coverage.ts` names the
   * reason wherever a drawn surface is still in no pair. It stays optional
   * because absent is never a gap to fill in with the nearest picture: a
   * surface the design system draws as a panel rather than as a phone has no
   * reference, and saying so is the honest answer.
   */
  readonly card?: Card;
}

/**
 * Which garden the harness stands the app on.
 *
 * `index`, `three-spaces` and `allotment` are the three gardens the design
 * system's
 * own garden cards draw, one per rung of the ladder those cards state. `crowded`
 * is one space of twelve beds, which is the count the space screen used to
 * shortlist and fold at and is now the count its plain list has to stay readable
 * at: `harness-garden.ts` says why for all four. The names are the values
 * `use-garden.harness.ts` reads.
 */
export type HarnessGarden =
  /** The seven spaces `garden-scale.html` sorts into an index, which is rung two. */
  | 'index'
  /** The three spaces `garden-plot.html` draws, which is the smallest overview. */
  | 'three-spaces'
  /** The one space of fourteen containers `garden-scale.html` opens, which is rung three. */
  | 'allotment'
  | 'crowded'
  /**
   * One bed holding one job, so the day opens on a job this repository states
   * rather than one the calendar picked. `harness-garden.ts` says why.
   */
  | 'sowing'
  /**
   * One bed holding one crop the calendar has not reached yet, so the Garden
   * tab draws the sentence that says when it will be sown. Nothing in the app's
   * own garden waits on a sowing. `harness-garden.ts` says why.
   */
  | 'waiting'
  /**
   * One bed the rain is about to water, on a day releasing nothing at all, so
   * the Tasks screen draws the quiet day with both halves of its reason.
   * Nothing in the app's own season holds a watering back for rain.
   * `harness-garden.ts` says why.
   */
  | 'resting'
  /**
   * One garden per status, each holding one job, so the day puts that job on
   * the stage on its own. `apps/app/src/garden/harness-garden.ts` says why
   * there are six of them rather than one garden of six jobs.
   */
  | 'status-late'
  | 'status-frost'
  | 'status-heat'
  | 'status-closing'
  | 'status-routine'
  | 'status-unconfirmed';

/**
 * Where a picture is taken from, on the one axis a screen can be moved along.
 *
 * Two shapes and no third. An end of the box, which needs nothing said about
 * the screen's contents, and a sentence on the screen, which the picture starts
 * at. Both are the same act: the box is scrolled once, after the resize to the
 * phone's width and before the shutter, so where a picture is taken from is
 * decided by the surface rather than left to whichever press happened to be
 * last.
 */
export type ScrolledTo = 'foot' | { readonly headOf: string };

/**
 * What a surface is recognised by: one line it draws, or every line of several.
 *
 * A string is one line this surface draws and nothing before it does, which is
 * what almost every surface names and what the check has always been. An array
 * is every one of them at once, so a page drawing some of them is a page that is
 * not ready.
 *
 * **The array is for a surface whose groups wait on reads of their own**, where
 * no single line can say the screen is whole: a line out of one group proves
 * that group arrived and leaves every other group unproven, so the shutter can
 * open on a screen with a whole group still missing. One line per gated group is
 * what closes that, and re-gating such a surface on a different single line
 * would be the same defect narrowed rather than the class of it closed. The You
 * tab is the surface that has it, and its own entry in `APP_SURFACES` names the
 * read each of its groups waits on.
 *
 * The single-string form behaves exactly as it did before this existed, so a
 * surface really proved by one line stays one line and no catalogue entry moved
 * for the widening.
 */
export type DrawnWhen = string | readonly [string, ...string[]];

/**
 * Every line a surface is recognised by, whichever of the two forms it names.
 *
 * @param drawnWhen - What the surface says it is recognised by.
 * @returns The lines, in the order they were written, which is the order they
 *   are drawn down the screen.
 */
export function drawnSentencesOf(drawnWhen: DrawnWhen): readonly [string, ...string[]] {
  return typeof drawnWhen === 'string' ? [drawnWhen] : drawnWhen;
}

/**
 * A line the device route waits on instead, and the module that writes it.
 *
 * One value rather than two fields, so a surface cannot hold a device line with
 * nothing standing behind it: `writtenIn` cannot answer for this one, because a
 * surface names a device line exactly where the web line is data rather than
 * copy, so the two are written in two different places by construction.
 */
export interface DrawnOnDevice {
  /** What the phone waits for. */
  readonly line: string;
  /** The module it is written in, relative to the repository root. */
  readonly writtenIn: string;
}

/** The two ways a picture of the app can be taken, since each waits on its own line. */
export const APP_ROUTES = ['web', 'device'] as const;

/** One of them. */
export type AppRoute = (typeof APP_ROUTES)[number];

/** One line a route waits on, and where this repository says it is written. */
export interface RecognisedBy {
  /** What the route waits for. */
  readonly line: string;
  /** The module it is written in, relative to the repository root. */
  readonly writtenIn: string;
  /**
   * Whether the line is deliberately part of a longer piece of copy rather than
   * the whole of one, which is what `recognisedByPartOfALine` declares.
   */
  readonly partOfALine: boolean;
}

/** One surface of the app, as it exists on `main` today. */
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
   *
   * One line, or every line of several where one cannot prove the screen is
   * whole; `DrawnWhen` says when the second form is the right one.
   */
  readonly drawnWhen: DrawnWhen;

  /**
   * The one module every line above is written in, relative to the repository
   * root.
   *
   * **Required, on every surface, because a wait on copy nothing draws any more
   * fails nothing at all.** The wait runs its whole deadline down and the run
   * blames the bundler, or the shutter opens late on a half-drawn screen and
   * files the picture under the name of the surface that never arrived. This
   * machine has no emulator, so that picture is the only evidence there is.
   *
   * The check that stands behind it is `refuseCopyNobodyDraws` in
   * `written-in.ts`, and what it asks is why this field exists: the check it
   * replaced looked for the line anywhere in a union of thirteen files, so a
   * line that had died on the surface drawing it stayed alive as long as any of
   * them still held the words, a doc comment included. Naming one module narrows
   * that to a question about one file, and the line has to be the whole of a
   * piece of copy that file declares rather than anything inside one.
   *
   * It is the module the words are written in rather than the screen that draws
   * them, because a screen names a constant and holds no copy of its own. Which
   * screen draws it is the other half of the same claim and it is `drawnBy`
   * below, so this field narrows the search to one file and that one binds the
   * line to one surface.
   *
   * **There is deliberately no way to say a surface has no such module.** Every
   * line in this catalogue is written whole in one of them today, fixtures and
   * the seeded artefact included, and a line that is not is the signal to
   * recognise the surface by a line that is rather than to widen this field: an
   * absence allowed here is how the check gets quietly emptied.
   */
  readonly writtenIn: string;

  /**
   * The binding that draws every line above, relative to the repository root
   * and named inside its module.
   *
   * **Required, on every surface, because naming the module is not the same as
   * saying this screen draws the line.** A copy module is shared: `city` and
   * `onboarding-live` are recognised by one sentence of `onboarding/copy.ts`
   * and are two different screens, so either could stop drawing it while the
   * module still wrote it for the other. The fault of 12 September 2026 was the
   * same shape, with `How many` written once and drawn by a counted field on the
   * plant and by the counting screen setting up, and it is the fault that raised
   * this field.
   *
   * So the check walks the app's own import graph from here, binding by binding,
   * and asks whether the declaration in `writtenIn` that writes the line is one
   * this screen can reach. Reaching one export of a copy module reaches only
   * that export, which is what lets the plant screen reach `notSownUntilLine`
   * without reaching `HOW_MANY` beside it.
   *
   * **It is the route rather than the component wherever the app has one.** This
   * app splits deciding from drawing, so a screen component is handed its words
   * as props and reaches no copy at all: `space-settings-screen.tsx` draws
   * `Resting and removing` and never mentions it, because `SpaceSettingsRoute`
   * in `navigation.tsx` is what asks `space-settings.ts` for the group and hands
   * it down. The route is the one binding that holds both halves.
   *
   * **There is deliberately no way to say a surface has no such binding.** A
   * line the named screen cannot reach is either drawn by another screen, which
   * is the fault this closes, or written nowhere a static read can follow, which
   * is `statedRatherThanDrawn` and is asked for by name.
   */
  readonly drawnBy: Binding;

  /**
   * The test that proves the line, where no binding the screen reaches writes
   * it, relative to the repository root.
   *
   * **The exception, and it is asked for, policed and countable.** Eight
   * surfaces of sixty-five need it and all eight are one shape: the line is
   * never a piece of copy on the screen's own path, because it is assembled at
   * run time or it crosses the device's own storage. `STATUS_KICKERS` states
   * what the six status cards say, four of them composed from a slack and a
   * weekday that no module writes whole; `SOWING_JOB_FILED` states the diary
   * line an answered job files, which the book reads back off the device; and
   * `ACCOUNT_STILL_CACHED` is written by the sign-out act on the Account screen
   * and read back by the sign-in screen a flow later.
   *
   * What stands in for the walk is the named test, which runs the real templates
   * over the real fixture and fails the day the statement stops being true. The
   * check reads it: it has to be a module of this repository and it has to name
   * the declaration that writes the line, so a test renamed away from the
   * constant it proves fails here rather than quietly vouching for nothing.
   *
   * **A surface may not claim it while the screen really does reach the line.**
   * The check refuses that outright and says to take the exception off, which is
   * what stops this becoming the way out of a real failure.
   */
  readonly statedRatherThanDrawn?: string;

  /**
   * Whether every line above is deliberately part of a longer piece of copy
   * rather than the whole of one.
   *
   * **The exception, and it is asked for rather than assumed.** A line is held
   * to a whole piece of the module's declared copy by default, because accepting
   * a line anywhere inside a piece lets a longer literal that merely holds the
   * words vouch for a label that has gone: `QUESTION_LABEL` in
   * `onboarding/copy.ts` says `what and how many`, which would stand in for the
   * counting screen's own `How many` after that constant had been deleted.
   *
   * The surfaces that really are recognised by part of a sentence each say which
   * words in their own entry, and they are of two kinds: `day-resting`, whose
   * line ends both halves of a rain clause the engine composes at run time, and
   * every other one, which takes one sentence of a constant the app writes as
   * two. A line beside a template's slot needs no exception, because the piece
   * in front of the slot is declared whole; `garden-waiting` is that case. Setting this anywhere else is how the whole-piece rule
   * gets quietly emptied, so set it only where the module genuinely declares no
   * piece equal to the line, and say in a comment which words the rest of that
   * piece carries.
   */
  readonly recognisedByPartOfALine?: true;

  /**
   * What the device route waits for instead, where `drawnWhen` is seeded data.
   *
   * The two routes look at two different gardens. A browser run stages the
   * seeded Minneapolis garden, so a sentence out of it is a fixed thing to
   * recognise; a phone run drives the gardener's own garden, where that
   * sentence is somebody else's bed. Measured on the captain's handset on 14
   * August 2026: the Garden tab was reached correctly and the run then refused
   * to photograph it, because the seeded space is called `Back yard raised bed`
   * and the captain's is called `One pot`.
   *
   * So this is not a looser check, and it must never be used as one. It is the
   * same claim made against product copy rather than against one garden's
   * contents, and it is set only where the web sentence is data. Take it from
   * the app's own copy constants rather than off a screenshot, and take one no
   * other surface draws, exactly as `drawnWhen` requires.
   */
  readonly drawnWhenOnDevice?: DrawnOnDevice;

  /**
   * Whether this surface covers the tab bar, though a destination is under it.
   *
   * `titledWhen` says which screen is underneath, and the browser route reads
   * that off the router, which still says Tasks while a sheet stands over it.
   * A phone has no router to read and the tab bar is the only part of the app
   * that states the same thing, so a sheet tall enough to cover the bar leaves
   * the device route asserting something that is not on the screen at all.
   * Measured on the captain's handset on 14 August 2026: the season sheet was
   * reached correctly, drew its own heading, and covered all four tabs.
   *
   * So this is not an exemption from the chrome check. It says which of the two
   * claims is the true one here: a surface with the bar covered has to show no
   * destination selected, exactly as a pushed screen does, and it still has to
   * draw the sentence only it draws.
   */
  readonly coversTheTabBar?: boolean;

  /**
   * Which fixture garden the app draws instead of its own.
   *
   * The garden the app opens on is generated at build time from one curated
   * space, so the ladder never reaches the index and never shortlists a
   * drawing. Two of the three garden surfaces the design system draws are
   * unreachable without this, and a surface with no picture cannot be reviewed.
   * `apps/app/src/garden/harness-garden.ts` is the fixture and says the rest.
   *
   * It stands the whole app on that garden's season, not only the Garden tab.
   * A season sheet behind a seven-space garden that named the seeded single bed
   * would be the app disagreeing with itself, and the sheet's place line is
   * drawn only above one space, so this is the only way to photograph it.
   */
  readonly fixtureGarden?: HarnessGarden;

  /**
   * Which state to drive sign-in or sign-out to, where this is one of theirs.
   *
   * The name `google-auth.harness.ts` recognises, which is what decides whether
   * the call answers, refuses or never answers at all. Both cards draw four
   * states each and only one of the eight is reachable in a browser without it.
   */
  readonly authAt?: string;

  /**
   * Which screen of onboarding to open on, where this is an onboarding surface.
   *
   * The route's own name, and a question index after a colon for step three:
   * `Question:2` is the third **screen** of that step rather than its third
   * question, because two of the questions take more than one screen and the
   * count the gardener reads holds still across them. `use-onboarding.harness.ts`
   * reads it and states the format.
   *
   * A surface that names one is drawn with no season on the device, because
   * onboarding is what the app draws when there is none. So it is the one kind
   * of signed-in surface the seeded garden is deliberately kept away from.
   */
  readonly onboardingAt?: string;

  /**
   * Where the picture is taken from, on a surface whose subject the design
   * system deliberately puts below the fold.
   *
   * Absent is the head of every scrolling box, which is where a screen lands
   * and where the prototype is drawn, and it is what every other surface takes.
   *
   * `foot` is the foot of every scrolling box, for a subject the design system
   * puts last: the purpose row at the foot of a space is the one, and
   * `garden-plot.html` argues for that position rather than apologising for it.
   *
   * `{ headOf }` names the sentence the picture starts at, for a subject the
   * design system puts in the middle of a long screen. The allotment's disclosed
   * quiet panel is the one: the app draws it several hundred rows down, so
   * neither end of the box holds it and the surface has to say where its own
   * subject begins. The sentence is matched the way `drawnWhen` is, without
   * case, and a run that cannot find it fails rather than filing a picture of
   * the head under this name.
   */
  readonly scrolledTo?: ScrolledTo;

  /**
   * What the daily message is doing, where this surface is about it.
   *
   * `on`, `off`, or `frost-off`, which is the answer the captain's playtest of
   * 11 September 2026 asked for and nothing could store before it.
   * `apps/app/src/you/reach-account.harness.ts` answers them, because the
   * session the harness seeds is a stub the real project would refuse and a
   * live read would leave the rows off every picture of the view.
   *
   * A surface that leaves it off gets an account reached once a day at seven,
   * which is what a fresh one holds.
   */
  readonly reachAt?: 'on' | 'off' | 'frost-off';

  /**
   * How much time the account says the gardener will give, where this surface
   * is about it.
   *
   * The amount, the unit and the period in that order, which is the mark
   * `apps/app/src/you/time-investment-account.harness.ts` reads and the order
   * the view draws them in. A week is three parts rather than a label since
   * `0053`, so the three are stated rather than named out of a vocabulary, and
   * the unit and the period are the catalogue's own types: a period added to
   * `data/enums/time_period.yaml` is nameable here on the day it lands, and one
   * that does not exist is a type error rather than a picture of a week the
   * product cannot hold.
   *
   * The stand-in is there for the reason the reach one is: the session the
   * harness seeds is a stub the real project would refuse, and a live read
   * would leave the second row of `Garden` off every picture of the tab.
   *
   * A surface that leaves it off gets the week an unanswered question falls to,
   * which is what a fresh account holds.
   */
  readonly timeInvestmentAt?: `${number} ${TimeUnit} ${TimePeriod}`;

  /**
   * Whether the phone will let anything through, where this surface is about
   * that.
   *
   * `off` is the only name it takes, and it draws the refused state:
   * `screens-daily-message.html`'s plain card, its outlined way out to the
   * phone's own settings, and the promise with its condition in front of it.
   * `apps/app/src/notify/use-permission.harness.ts` answers it.
   *
   * A surface that leaves it off gets a phone that delivers, which is the
   * resting state of every other picture. It has to be said rather than read,
   * because a browser answers the real platform call with a refusal.
   */
  readonly notificationsAt?: 'off';

  /**
   * What the read of the gardener's garden answered.
   *
   * The read's own two answerable names, which is what
   * `apps/app/src/garden/restore.harness.ts` is keyed on. Naming one also
   * withholds the seeded season, because the two are one gate: the app asks the
   * database only where the device holds no garden.
   *
   * **A signed-in surface that withholds the season has to name one.** The
   * harness's session is a stub no real project can decode, so a surface that
   * asks the database and names no answer gets a read that really goes out, one
   * that really fails, and the out-of-reach screen where its own screen belongs.
   * That is what took every onboarding surface off the comparison for a day on
   * 18 August 2026. `readsTheRealDatabase` below is the check, and
   * `surfaces.test.ts` runs it over this catalogue.
   *
   * A surface that leaves it off gets the season the harness seeds, which is
   * what every other signed-in surface is drawn on.
   */
  readonly gardenReadAt?: 'no-garden' | 'out-of-reach';

  /**
   * Whether reaching this surface answers one of the gardener's own jobs.
   *
   * One surface does, and on the browser route that costs nothing: the season
   * is a stub and the answer log is a browser's `localStorage`, both of which
   * the next run clears. On a real phone neither is true. The answer would be
   * written to the gardener's own device, file a real entry in their diary and
   * mark a real job done, and nothing here could take it back.
   *
   * So it is a fact about the surface rather than a flag for one route: it says
   * what reaching it costs, and each route decides what to do about that.
   * `flow.ts` refuses it on the phone and `app-web.ts` does not have to care.
   */
  readonly answersAJob?: boolean;

  /**
   * Whether the diary's answer log is held unread, which is its loading state.
   *
   * The book is null for exactly one frame while device storage is read, so the
   * standing-in rows the design system draws on `component-states.html` cannot
   * be photographed by being quick. `apps/app/src/diary/use-diary.harness.ts`
   * withholds the read instead.
   *
   * It used to say a second thing, which was that the shutter could open on this
   * one page while it was still moving. `use-reduced-motion.harness.ts` pins the
   * skeleton's pulse now, so this surface is held to a page that has stopped like
   * every other and the field says only which read is withheld.
   */
  readonly diaryLoading?: boolean;

  /**
   * Which of five of the quiet strip's states the day is drawn with, where this
   * surface is about one of them.
   *
   * The surface's own name, which is what `apps/app/src/notice.harness.ts` reads
   * out of device storage. Four of the five cannot be reached in a browser at
   * all: a refusal needs the record to have settled a job first, a failed save
   * needs a write the harness has no server to refuse, and a rebuilt plan needs a
   * space added today. The two freshness states are read off a stubbed season and
   * a stubbed network, so which of them a run drew would depend on the day it ran.
   *
   * `scenario-add-space.html` draws all five as one set, and until 17 August 2026
   * not one of them had a picture on either side of the comparison.
   */
  readonly noticeAt?: string;
}

/**
 * Every line a route waits on to know a surface is on the screen, and where
 * each of them is written.
 *
 * One definition rather than two, because the route that waits and the check
 * that asks whether the wait is still possible have to agree about what is
 * being waited for: a phone waits on `drawnWhenOnDevice` where a surface names
 * one and on `drawnWhen` otherwise, a browser always waits on `drawnWhen`, and
 * a run refused for a line it never waits on is worse than a line never asked
 * about, because it stops work that was fine. `flow.ts` drives the phone from
 * this and `written-in.ts` refuses a run from it.
 *
 * @param surface - The surface.
 * @param route - Which route the run is taking.
 * @returns What that route waits on, in the order the lines are drawn down the
 *   screen.
 */
export function recognisedOn(
  surface: AppSurface,
  route: AppRoute,
): readonly [RecognisedBy, ...RecognisedBy[]] {
  const onDevice = surface.drawnWhenOnDevice;
  // A device line is product copy stated whole, by the rule `drawnWhenOnDevice`
  // sets out, so there is nothing for the part-of-a-line exception to say here.
  if (route === 'device' && onDevice !== undefined) {
    return [{ line: onDevice.line, writtenIn: onDevice.writtenIn, partOfALine: false }];
  }
  const ownLine = (line: string): RecognisedBy => ({
    line,
    writtenIn: surface.writtenIn,
    partOfALine: surface.recognisedByPartOfALine === true,
  });
  const [first, ...rest] = drawnSentencesOf(surface.drawnWhen);
  return [ownLine(first), ...rest.map(ownLine)];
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
    // The first of the card's four specimens, which is a first run at rest.
    card: {
      file: 'screens-sign-in.html',
      specimen: '.page > .row:nth-of-type(1) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'tasks',
    summary: 'Tasks, the season screen, on the first of three jobs.',
    state: { job: 0 },
    // The card's own interactive day, under `A day with work in it`. Its script
    // redraws `#aRoot` on every press, so the four states of the stack and the
    // season sheet are all this one specimen with different presses in front of it.
    card: {
      file: 'screens-season-today.html',
      specimen: '.screen:has(#aRoot)',
    },
  },
  {
    name: 'tasks-second',
    summary: 'Tasks, on the second job.',
    state: { job: 1 },
    card: {
      file: 'screens-season-today.html',
      specimen: '.screen:has(#aRoot)',
      clicks: ['.btn-primary[data-go]'],
    },
  },
  {
    name: 'tasks-third',
    summary: 'Tasks, on the third and last job.',
    state: { job: 2 },
    card: {
      file: 'screens-season-today.html',
      specimen: '.screen:has(#aRoot)',
      clicks: ['.btn-primary[data-go]', '.btn-primary[data-go]'],
    },
  },
  {
    name: 'tasks-done',
    summary: 'Tasks, with the day finished and the next thing named.',
    state: { job: 3 },
    card: {
      file: 'screens-season-today.html',
      specimen: '.screen:has(#aRoot)',
      clicks: ['.btn-primary[data-go]', '.btn-primary[data-go]', '.btn-primary[data-go]'],
    },
  },
  {
    name: 'season-sheet',
    summary: 'The whole season, in the sheet over the Tasks screen.',
    state: { sheet: true },
    // The same specimen with the sheet raised. The bar's own season control
    // rather than the link at the foot, because both carry `data-season` and the
    // one in the bar is on the screen whichever job the stack is showing.
    card: {
      file: 'screens-season-today.html',
      specimen: '.screen:has(#aRoot)',
      clicks: ['.season[data-season]'],
    },
  },
  {
    name: 'task-detail',
    summary: 'One task in full, with both disclosures closed.',
    state: { detail: true },
    // The first of the card's two phone specimens, under `The same screen,
    // drawn on a phone`. The card has no script, so the design system draws a
    // closed disclosure and an open one as two specimens rather than as one
    // with a press in front of it; `component-container-spec.html` is the
    // precedent and `task-detail-expanded` below is the other half.
    card: {
      file: 'timeline-task-detail.html',
      specimen: '.page > .row:nth-of-type(3) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'task-detail-expanded',
    summary: 'The same task with "How do I thin?" and "Why now?" both open.',
    state: { detail: true, thin: true, why: true },
    // The second specimen on the same row, which is the same screen with both
    // disclosed regions drawn open. No `clicks`, because nothing on it is a
    // control that opens anything: the open state is drawn rather than reached.
    card: {
      file: 'timeline-task-detail.html',
      specimen: '.page > .row:nth-of-type(3) > .phone:nth-of-type(2) .screen',
    },
  },
  {
    name: 'garden-index',
    summary: 'Garden, the index: seven spaces sorted by what needs you.',
    state: { tab: 'garden', garden: 'index' },
    // Rung two of the ladder the card states: seven spaces sorted into an index.
    card: {
      file: 'garden-scale.html',
      specimen: '.page > .cols:nth-of-type(2) > .fig:nth-of-type(2) .screen',
    },
  },
  {
    name: 'garden-space',
    summary: 'Garden, one space drawn: ground, containers and plant glyphs.',
    state: { tab: 'garden', garden: 'space' },
    // The card's opening scene, which is the space the whole page anatomises.
    // `garden-scale.html` draws its own three-space rung one and the two cards
    // draw two different Back beds; `harness-garden.ts` says why the fixture
    // follows this one.
    card: {
      file: 'garden-plot.html',
      specimen: '.page > .row:nth-of-type(1) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'garden-allotment',
    summary: 'Garden, one space of fourteen containers, with the quiets folded away.',
    state: { tab: 'garden', garden: 'allotment' },
    // Rung three: one space of fourteen containers with the quiets folded away.
    card: {
      file: 'garden-scale.html',
      specimen: '.page > .cols:nth-of-type(2) > .fig:nth-of-type(3) .screen',
    },
  },
  {
    name: 'garden-allotment-quiets',
    summary: 'The same space with the eleven quiet containers disclosed.',
    state: { tab: 'garden', garden: 'allotment', quiets: true },
    // The same specimen with its own disclosure open.
    card: {
      file: 'garden-scale.html',
      specimen: '.page > .cols:nth-of-type(2) > .fig:nth-of-type(3) .screen',
      clicks: ['#qBtn'],
    },
  },
  {
    name: 'diary',
    summary: 'Diary, one book for the whole garden, filed by date.',
    state: { tab: 'diary' },
    // The book itself, which is the card's opening specimen; the second is the
    // screen that adds a note to it.
    card: {
      file: 'timeline-diary-entry.html',
      specimen: '.page > .row:nth-of-type(1) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'you',
    summary: 'You, stated as values rather than switches.',
    state: { tab: 'you' },
    // The second of the card's four specimens, which is the whole You tab.
    card: {
      file: 'component-surfaces.html',
      specimen: '.page > .row:nth-of-type(2) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'onboarding-0',
    summary: 'Onboarding, first run.',
    state: { flow: 'onboarding', step: 0 },
    // `Trellis`, the first run.
    card: {
      file: 'scenario-onboarding.html',
      specimen: '.page > .row:nth-of-type(8) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'onboarding-1',
    summary: 'Onboarding, step one.',
    state: { flow: 'onboarding', step: 1 },
    // `Where do you live?`
    card: {
      file: 'scenario-onboarding.html',
      specimen: '.page > .row:nth-of-type(10) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'onboarding-1-ask',
    summary: "Onboarding, the operating system's own permission sheet over a dimmed step one.",
    state: { flow: 'onboarding', step: 1.5 },
  },
  {
    name: 'onboarding-1-allow',
    summary: 'Onboarding, step 1c: the place it found, its zone and its two frost dates.',
    state: { flow: 'onboarding', step: 1.8 },
    // `Found you`, which is Portland, Oregon and its two frost dates.
    card: {
      file: 'scenario-onboarding.html',
      specimen: '.page > .row:nth-of-type(10) > .phone:nth-of-type(3) .screen',
    },
  },
  {
    name: 'onboarding-2',
    summary: 'Onboarding, step two.',
    state: { flow: 'onboarding', step: 2 },
    // `Where will you grow?`
    card: {
      file: 'scenario-onboarding.html',
      specimen: '.page > .row:nth-of-type(12) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'onboarding-3',
    summary: 'Onboarding, step three, question one of four: what will you plant in.',
    state: { flow: 'onboarding', step: 3 },
    // `What will you plant in?`, the first of the five phones the card draws in
    // its own question order.
    //
    // **These four names read as the card's older four-question numbering and
    // are deliberately not renamed.** The card asks five questions and how much
    // sun the bed gets is the third of them, so `-q3` and `-q4` below are the
    // card's fourth and fifth. That renumbering is the one `coverage.ts`
    // already records beside the counterpart map, and a rename here would move
    // every picture filed under these names for no gain.
    card: {
      file: 'scenario-four-questions.html',
      specimen: '.page > .row:nth-of-type(23) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'onboarding-3-q2',
    summary: 'Onboarding, step three, question two: how long is each bed.',
    state: { flow: 'onboarding', step: 3.2 },
    // `How long is each bed?`, the second phone.
    card: {
      file: 'scenario-four-questions.html',
      specimen: '.page > .row:nth-of-type(23) > .phone:nth-of-type(2) .screen',
    },
  },
  {
    name: 'onboarding-3-q3',
    summary: 'Onboarding, step three, question three: what is beside it.',
    state: { flow: 'onboarding', step: 3.4 },
    // `Is anything tall right next to it?`, which is the card's fourth phone.
    card: {
      file: 'scenario-four-questions.html',
      specimen: '.page > .row:nth-of-type(23) > .phone:nth-of-type(4) .screen',
    },
  },
  {
    name: 'onboarding-3-q4',
    summary: 'Onboarding, step three, question four: what is over the top of it.',
    state: { flow: 'onboarding', step: 3.6 },
    // `Is anything over the top of it?`, which is the card's fifth phone.
    card: {
      file: 'scenario-four-questions.html',
      specimen: '.page > .row:nth-of-type(23) > .phone:nth-of-type(5) .screen',
    },
  },
  {
    name: 'onboarding-3-sun',
    summary: 'Onboarding, the sun question: how much sun the bed gets.',
    // `How much sun does it get?`, the card's third phone, which the app draws
    // as a step of its own.
    //
    // No state, because the prototype never drew this screen: the design system
    // published the question on 25 August 2026, after the prototype was frozen.
    // It stands at the end of the stepped run rather than between
    // `onboarding-3-q2` and `onboarding-3-q3`, where the card draws it, because
    // those four names are ordered by the prototype step each one reaches and
    // this one reaches none.
    card: {
      file: 'scenario-four-questions.html',
      specimen: '.page > .row:nth-of-type(23) > .phone:nth-of-type(3) .screen',
    },
  },
  {
    name: 'onboarding-3-read-back',
    summary: 'Onboarding, the read-back the questions end on.',
    state: { flow: 'onboarding', step: 3.8 },
    // The card's one phone specimen: `Here is what I have`. The four questions
    // above it are panels rather than screens, which is why they have no card.
    card: {
      file: 'scenario-four-questions.html',
      specimen: '.page > .row:nth-of-type(7) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'onboarding-4',
    summary: 'Onboarding, step four.',
    state: { flow: 'onboarding', step: 4 },
    // `Which way does it face?`
    card: {
      file: 'scenario-onboarding.html',
      specimen: '.page > .row:nth-of-type(14) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'onboarding-5',
    summary: 'Onboarding, step five: what the bed is for.',
    state: { flow: 'onboarding', step: 5 },
    // `What is this bed for?`
    card: {
      file: 'scenario-onboarding.html',
      specimen: '.page > .row:nth-of-type(14) > .phone:nth-of-type(2) .screen',
    },
  },
  {
    name: 'onboarding-6',
    summary: 'Onboarding, step six.',
    state: { flow: 'onboarding', step: 6 },
    // `How much time do you have?`, which `component-surfaces.html` draws again
    // as one of its own four specimens.
    card: {
      file: 'scenario-onboarding.html',
      specimen: '.page > .row:nth-of-type(14) > .phone:nth-of-type(3) .screen',
    },
  },
  {
    name: 'onboarding-7',
    summary: 'Onboarding, step seven, the last one before anything is written.',
    state: { flow: 'onboarding', step: 7 },
    // `Four that suit this bed`, the shortlist.
    card: {
      file: 'scenario-onboarding.html',
      specimen: '.page > .row:nth-of-type(23) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'plants',
    summary: 'Everything else that grows here, the escape route behind the shortlist.',
    state: { flow: 'onboarding', plants: true },
    // The card's one phone specimen, beside the panel it already drew.
    card: {
      file: 'scenario-plant-list.html',
      specimen: '.page > .row:nth-of-type(3) > .phone:nth-of-type(1) .screen',
    },
  },
  {
    name: 'lock',
    summary: 'The lock screen: one digest a day and one frost interrupt.',
    state: { flow: 'lock' },
    // The quiet morning, which is the first of the card's two lock screens.
    card: {
      file: 'scenario-notifications.html',
      specimen: '.page > .row:nth-of-type(4) > .phone:nth-of-type(1) .screen',
    },
  },
];

/**
 * The surfaces the app has today.
 *
 * The gap against the prototype's own catalogue is the point of the instrument
 * rather than a shortcoming of it. One of the prototype's onboarding states has
 * no counterpart and is named where it is missed: `onboarding-1-ask` is the
 * operating system's own permission sheet, which the app raises and does not
 * draw. The lock screen is a later slice.
 *
 * The garden surfaces after the first and the second season sheet are drawn on a
 * fixture garden, for the reason `fixtureGarden` gives, and every onboarding
 * surface is opened on its own screen for the reason `onboardingAt` gives.
 */
/**
 * The first space of the three-space garden, which is the card that opens it.
 *
 * It is a press as well as a heading from 11 September 2026: a garden of three
 * opens on the overview now, so the card carrying this name is what a surface
 * about one of those spaces goes through, and the same words head the space it
 * opens. It was a heading alone while the tab opened straight onto that space,
 * and a pair of row names before 3 September 2026, when the one eight-space
 * fixture became the three the cards draw.
 */
const BACK_BEDS = 'Back beds';

/** The one space of the crowded garden, which no other surface names. */
const CROWDED_SPACE = 'Twelve beds';

/** The heading over the quiet group of the index, which only the index draws. */
const GROWING_QUIETLY = 'Growing quietly';

/**
 * The card last in the list on the garden overview, which is one of the two
 * ways into adding a space.
 *
 * The other is the control in the row under a garden of one space, and both
 * read the same words, so this is only ever asked for on a surface that row is
 * not drawn on. `garden-index-foot` is that surface, and it is still the foot of
 * the list it is reached at: the card is last among the cards rather than a
 * control under them, which is the captain's playtest of 11 September 2026.
 */
const ADD_A_SPACE = 'Add a space';

/**
 * The words in the middle of the day card's accessible name, which is how the
 * detail view is reached.
 *
 * A card is one control with the kicker, the headline, the card body and the
 * whole window bar read out as its name, so the job's own words are neither the
 * name nor the start of it and `clickByName` matches them where they are.
 *
 * **It is the sowing fixture's own headline, and it may never be the seeded
 * season's.** Until 19 August 2026 this read `Water the`, which is what the
 * seeded season put on the stage on the day it was written down. That season is
 * real data replayed against the wall clock, so a heat run in the recording put
 * another job in front of it, and the surfaces keyed to those words went looking
 * for a card the app was never going to draw. `harness-garden.ts` states this
 * job instead, on a season of one day, so nothing about the calendar or the seed
 * artefact can move it.
 */
const THE_JOB_ON_THE_STAGE = 'Sow radish outdoors';

/**
 * The control that answers the job on the stage.
 *
 * `Done` and not `Mark done`: the card draws the second only once the job's own
 * window has closed, and the sowing fixture's job is a day into an eight-day
 * window at every hour of the day it is drawn on. `donePrimaryLabel` in
 * `apps/app/src/day/copy.ts` is the rule.
 *
 * It is also the day's own word rather than the task detail view's. That screen
 * says the job's own words instead, which `jobPrimaryLabel` beside it decides,
 * so a step that answered a job from the detail view would press a different
 * label.
 */
const ANSWER_DONE = 'Done';

/**
 * The diary headline the sowing job files when it is answered.
 *
 * Past tense, which is what tells an entry from the job that produced it: the
 * stage says "Sow radish outdoors" and the book says "Sowed the radish
 * outdoors". It is the fixture's own sentence for the reason the headline above
 * is; `SOWING_JOB_FILED` in `harness-garden.ts` is where both are stated and
 * `harness-garden.test.ts` is what holds them true.
 */
const FILED_ENTRY = 'Sowed the radish outdoors';

/** The technique behind the sowing job, which is the first of the two disclosures. */
const HOW_DO_I_THIN = 'How do I thin?';

/** The reason behind it, which is the second. */
const WHY_NOW = 'Why now?';

/** The panel title over the success criterion, which only the detail view draws. */
const KNOW_IT_WORKED = 'You will know it worked when';

/** What the reason behind the job says once it is open. */
const HIDE_THE_REASON = 'Hide the reason';

/** The promise under the control, which only a first run draws. */
const FIRST_RUN_NOTE = 'You will not be asked for anything else until it is needed.';

/** The one control on the sign-in screen, which is how its later states are reached. */
const CONTINUE_WITH_GOOGLE = 'Continue with Google';

/**
 * The account row on the You tab, which is what opens the account screen.
 *
 * The gardener's own address, which is what the row is named by since 6
 * September 2026: the heading over it already says `Account`, so a row called
 * the same thing said it twice. It is read out of the one module that declares
 * the stub session rather than written again here, because a second copy of the
 * address would be a step that presses nothing and the failure it produced
 * would be a ten-minute wait rather than a sentence.
 */
export const ACCOUNT_ROW = STUB_USER.email;

/**
 * The time investment row on the You tab, which is what opens the view.
 *
 * The row's own name. It states the week under it rather than beside it since
 * 11 September 2026, because no week the view can produce fits beside the name,
 * so this is the whole of what `pickControl` matches and the caption is left to
 * the surfaces below to say through `timeInvestmentAt`. It was `Weekly time`
 * with a band beside it until that day.
 */
const TIME_INVESTMENT_ROW = 'Time investment';

/**
 * The first row under `Garden` on the You tab, which opens the city question.
 *
 * The row's own name. It states the place under it, which is whatever a
 * geocoder called it, so naming the place would tie the harness to the garden
 * the app happens to ship with. It was the word in front of the zone until 6
 * September 2026, when the zone came off the row.
 */
const CITY_ROW = 'City';

/**
 * The one row of the You tab's `Notifications` group, which opens the view.
 *
 * What a picture of that group waits on, because the group is held back whole
 * until the account has answered and this is the whole of it since 11 September
 * 2026. It states no answer, so it is the same row in every state of the tab
 * and only the heading over it moves.
 */
const MESSAGES_ROW = 'Messages';

/**
 * The heading that group takes on a phone that will let nothing through.
 *
 * A heading rather than a row, which is the one place a gate here names one:
 * the group is a single row that states no answer, so the heading is the only
 * thing the refusing tab draws that the delivering tab does not.
 */
const NOTIFICATIONS_NONE_DELIVERED = 'Notifications, none delivered';

/**
 * The row that opens the hours, drawn only while the daily message is on.
 *
 * It is a row of the notifications view since 11 September 2026, under the one
 * kind the hour governs, so the step that reaches the hours goes through the
 * tab's own row first.
 */
const DELIVERY_TIME_ROW = 'Delivery time';

/**
 * The row that opens the phone's own notification list, drawn only where it is refusing.
 *
 * The first row of the view and never a row of the tab, because a phone that
 * delivers nothing is the one fact that overrides every answer under it. It
 * proves the view is drawn and proves it is in that state, which is what a
 * picture of the refusing view is of.
 */
const PHONE_NOTIFICATIONS_ROW = 'Phone notifications';

/**
 * The heading over the kinds while the phone is refusing everything.
 *
 * The view's own way of saying what the tab says on its group heading, drawn
 * over the rows it is about rather than in any one of their answers.
 */
const NONE_DELIVERED = 'None delivered';

/** The heading over the hours, which only that sheet draws. */
const WHEN_IT_ARRIVES = 'When it arrives';

/**
 * The last kind the view lists, drawn in every state that view has.
 *
 * What a picture of the view waits on, because it is the last row of it
 * whichever answers the account holds and whatever the phone is doing: the rows
 * above it come and go with the phone's own refusal and with the hour, and this
 * one only ever changes its answer. `NOTIFICATION_KIND_LABEL` is where the word
 * comes from, so the last row follows the catalogue too.
 *
 * It stated `Always on` until 11 September 2026, which is the defect the
 * captain's playtest of that day found, and it states `On` or `Off` now.
 *
 * There was a constant for the first kind beside this one until that day, which
 * the You tab named for its own group. Nothing names it now: the kinds are a
 * list, and the last row of a list is what says the whole of it drew.
 */
const FROST_WARNINGS_ROW = 'Frost warnings';

/**
 * The last row of the You tab's `Display` group.
 *
 * What a picture of that group waits on: `DisplayGroup` is held back until both
 * of the handset's own answers are read, and this is its last row.
 *
 * **It proves that group and no other**, which is why the You tab names two rows
 * beside it. The `Garden` group waits on the account's weekly band and the
 * `Notifications` group on the account's reach, and neither read is this one, so
 * a tab recognised by this row alone can be photographed with the whole of
 * `Notifications` missing and `Garden` cut to its first row.
 */
const TEMPERATURE_ROW = 'Temperature';

/** The row naming how the gardener signed in, which nothing else on that screen draws. */
const SIGNED_IN_WITH = 'Signed in with';

/**
 * The promise under the one control on the place question.
 *
 * Two surfaces draw it, because the question setting up asks at step one is the
 * question the city row opens: `screens-your-city.html` settles that "nothing
 * about finding a city is drawn twice".
 *
 * It is the first sentence of the app's own constant, whose second promises the
 * product never tracks where a gardener goes, so both surfaces that take it say
 * they are recognised by part of a line.
 */
const READ_IT_ONCE = 'I read it once, when you press the button.';

/**
 * The one control at the foot of a space, which is what that surface is of.
 *
 * `ADD_A_PLANT` in `apps/app/src/garden/copy.ts`. It stood directly under the
 * list of what is growing here until the captain's playtest of 11 September
 * 2026 asked for it at the bottom, and the block of answers it used to stand
 * above went behind the gear on the same day, so it really is the last thing on
 * the screen now.
 *
 * It is the whole reason this surface is still separate from `garden`, exactly
 * as the purpose row was before it: the words are what the picture is of, and
 * the picture is taken scrolled.
 */
const ADD_A_PLANT = 'Add a plant';

/**
 * What the Time investment view says the planner will really do with an answer.
 *
 * The one sentence in the product about a period the plan cannot honestly act
 * on day by day or month by month, so nothing else draws it and a picture
 * carrying it is a picture of that view.
 */
const PLANNED_A_WEEK_AT_A_TIME =
  'I plan a week at a time, so your answer becomes a share of each week rather than being saved for the day or the month you named.';

/**
 * The heading over a space's plain list of plants, which every planted space draws.
 *
 * `WHAT_IS_GROWING_HERE` in `apps/app/src/garden/copy.ts`. It is the one line
 * about an opened space that neither the season nor the calendar can move: the
 * bed's own name belongs to whichever garden is standing behind it, and every
 * sentence under this heading is a claim about one planting. So a surface whose
 * subject is the list itself is keyed on the heading over it.
 */
const WHAT_IS_GROWING_HERE = 'What is growing here';

/**
 * One plant on the fixture garden's own back beds, as the card that opens it.
 *
 * The fixture's two lettuce in bed one. It was a chip under the picture until
 * 3 September 2026, a row of the space's own list until 11 September, and it is
 * a card of that same list now; `plantRowLabel` has written the crop's own name
 * through all three, so the press is named for the crop and `clickByName`
 * matches it as the start of the card's own name.
 *
 * **It read `Lettuce 2` until 11 September 2026 and the figure is what moved.**
 * The captain asked for the plant names "listed with a badge next to it showing
 * the number of plants", so the count came off the label and stands in the badge
 * beside it, where it is its own accessible name rather than part of this one.
 * A step naming the old label would find no control at all, and nothing in
 * `pnpm gate` can see that, which is why the constant moves in the same change
 * the label does.
 */
const PLANT_ROW = 'Lettuce';

/**
 * The one plant the waiting garden holds, as the row that opens it.
 *
 * `to plant` and never a count, because the gardener has chosen this crop and
 * not sown it: a count there would be a claim about a bed nobody has touched.
 * `tallyPlanned` in `apps/app/src/garden/copy.ts` writes it.
 */
const WAITING_PLANT_ROW = 'Cantaloupe to plant';

/**
 * The one control on a plant that opens the form for adding more.
 *
 * `ADD_MORE` in `apps/app/src/garden/copy.ts`, and `screens/plant-screen.tsx`
 * is the only surface that draws it. It was the counted field's own label
 * `How many` until the captain's playtest of 11 September 2026, which asked for
 * a button to add more instead of a plus and a minus: the stepper went with the
 * label, so the plant draws no such field at all and a run waiting on one waits
 * its whole deadline out on a screen that is already up.
 */
const ADD_MORE = 'Add more';

/**
 * The one control on a space that leads to setting it up.
 *
 * The captain's own words of 3 September 2026, which is why the apostrophe is
 * in it: "just have simple CTA's that will say let's go to setup".
 */
const LETS_GO_TO_SETUP = "Let's go to setup";

/**
 * The heading over the list that control opens, which nothing else draws.
 *
 * It was the heading over a block at the foot of the space until 3 September
 * 2026, so `garden` and `garden-foot` both used to draw it. It is a screen of
 * its own now, and it is what tells that screen from the space behind it.
 */
const WHAT_EACH_NEEDS = 'What each one needs to grow in';

/**
 * The gear in the bar over a space, which is what opens the bed's own settings.
 *
 * `SETTINGS_FOR_THIS_SPACE` in `apps/app/src/garden/copy.ts`, which is what a
 * screen reader says in place of the glyph and therefore what the control is
 * named in the accessibility tree. It was a row at the foot of the space until
 * the captain's playtest of 11 September 2026: "Remove the 'This space', and put
 * all of those options into a settings view, and show a gear icon in the top
 * right corner that opens the settings for that garden space."
 *
 * The bar is at the head of the screen, so nothing is scrolled to reach it,
 * where the row it replaces sat below the fold on both panels of the captain's
 * handset.
 */
const SETTINGS_CONTROL = 'Settings for this space';

/**
 * The last group of that screen, which nothing else in the product draws.
 *
 * There is deliberately no second picture of this screen scrolled to its foot,
 * the way there is of a space: on the app's own garden the whole of it fits one
 * page, so the two captures came out byte-identical and a second surface would
 * be one picture filed under two names.
 */
const RESTING_AND_REMOVING = 'Resting and removing';

/**
 * The row that opens the resting screen, on a bed that is still being tended.
 *
 * The row's own name, which is one word in both of its states since 6 September
 * 2026: the answer is `Yes` or `No` beside it, where the row used to be the
 * answer itself and read `Being tended` on the bed this is photographed on.
 * `pickControl` matches the answer after it.
 */
const RESTING_ROW = 'Resting';

/** The question that screen asks, which nothing beneath it asks. */
const AM_I_PLANNING_FOR_THIS_BED = 'Am I planning for this bed?';

/**
 * The pencil beside the title of a space, which is what opens the naming screen.
 *
 * `changeWhatYouCall` in `apps/app/src/garden/copy.ts` writes it and
 * `spaceNameRow` hands it over as the row's hint, so it is the label the glyph
 * carries in place of a word. It was a row under a heading of its own until the
 * captain's playtest of 11 September 2026: "have the title editable by having an
 * edit icon next to the header as well."
 *
 * It names the act rather than the answer for the reason the row did: the answer
 * is whatever the garden the app ships with happens to be called.
 */
const NAME_CONTROL = 'Change what you call this space';

/**
 * The one control on the naming screen, and the line this surface is known by.
 *
 * The question above it would say more, but the naming card asks one sentence
 * about a space and about a container alike, so `askWhatYouCall` writes it once
 * with the noun handed in and no file holds the whole line. The control is a
 * literal, it is drawn on this screen and on no other, and it is what the
 * picture is of.
 */
const CALL_IT_THAT = 'Call it that';

/** The one control on the account screen. */
const SIGN_OUT = 'Sign out';

/**
 * What each of the five quiet-strip states the harness photographs says, which nothing else draws.
 *
 * The band's own sentence rather than a word off the screen behind it, because
 * the strip is the whole subject of these five pictures and the day under it is
 * the same day in all of them. Restated here rather than imported, for the reason
 * `ready.ts` restates the sign-in screen's sentence: the app is bundled by Metro
 * and this harness is run by Node. `apps/app/src/day/copy.ts` and
 * `apps/app/src/onboarding/copy.ts` are where the app writes them.
 *
 * Three of the five are the half of the sentence that carries no slot in it. The
 * day and the count are written into the other half at run time, and a surface
 * recognised by a rendered figure would be recognised by what
 * `apps/app/src/notice.harness.ts` happens to have fixed rather than by the
 * product's own words, which is what `surfaces.test.ts` refuses.
 *
 * The plan-moved line carries two slots as of 17 August 2026, the count of jobs
 * and the noun for what was added, so the half with none in it is its second
 * sentence. See `planMovedLine`.
 */
const PLAN_MOVED_LINE = 'Your week is shared across the whole garden.';
const NO_SIGNAL_LINE = 'No signal here. This is what I knew on';
const STALE_WEATHER_LINE = 'I have not been able to check your weather since';
const COULD_NOT_SAVE_HEADING = 'I could not save that';
/**
 * Exported, alone of these lines, because it is also a failure rather than only
 * a surface. `ready.ts` watches for the whole set below on every surface that
 * did not ask for one, so that a surface which fell through to a real database
 * read gives up in seconds instead of running its ten-minute deadline down.
 *
 * It stays the `drawnWhen` of the surface that asks for this screen, because the
 * harness's own stand-in names the fault that draws exactly this heading. See
 * `HARNESS_FAULT` in `apps/app/src/garden/restore.harness.ts`.
 */
export const COULD_NOT_REACH_HEADING = 'I could not reach your garden.';

/**
 * Every heading that same screen can be drawing, rather than one of them.
 *
 * `statementForReadFailure` in `apps/app/src/garden/read-failure.ts` states them,
 * and they are restated here rather than imported for the reason the sign-in
 * screen's own sentence is: the app is bundled by Metro and this harness is run
 * by Node, and the two programs are kept apart on purpose. They are in the order
 * `GARDEN_READ_CASES` declares, so the two lists can be read against each other.
 *
 * What reads them against each other is `read-failure.test.ts` in that same
 * directory, which imports this list and compares it against the heading of
 * every case there is. So this axis is held as well now, by a different thing
 * than the one below it: that one is held by watching the whole set rather than
 * whichever of it a stub session reaches today, and this one by a test that
 * fails on a heading reworded on either side, on a case added, and on one taken
 * away. It is made from the app's side because that is the one program that can
 * hold both, and this file imports nothing at all, so reading it from there
 * costs the app one data file and costs this harness nothing.
 *
 * Every one of them is watched for, because a fall-through reaches whichever the
 * real read's own fault decides. The harness signs in against a stub session no
 * real project can decode, so the reply that comes back is a 401 carrying
 * `PGRST301`, which since 2 September 2026 is trouble at our end that passes
 * rather than a refusal, and therefore the second of these headings. Watching
 * for the first alone would run the whole ten-minute deadline down on the very
 * screen this signal exists to recognise, and then report the bundler; watching
 * for the one the stub session happens to reach today would do the same the day
 * that classification moves again.
 */
export const GARDEN_OUT_OF_REACH_HEADINGS: readonly string[] = [
  COULD_NOT_REACH_HEADING,
  'I could not open your garden just now.',
  'I could not open your garden.',
  'I could not check your weather.',
];

const DID_NOT_STAND_HEADING = 'That one did not stand';

/* ---------------------------------------------------------------------------
 * The bindings that draw
 * ------------------------------------------------------------------------ */

/**
 * Where a route is wired to the screen it draws, which is where most walks
 * start.
 *
 * The route rather than the screen component, because this app splits deciding
 * from drawing: `garden/`, `day/` and `diary/` are pure TypeScript that work out
 * what a screen says, `screens/` draws what it is handed, and the route in
 * between is the one binding that reaches both. A walk started at a screen
 * component would find no copy at all on the eight surfaces whose words are
 * handed down as props.
 */
const NAVIGATION = 'apps/app/src/navigation.tsx';

/** The app's own root, which draws what stands outside the navigator. */
const APP = 'apps/app/src/app.tsx';

/** Where both onboarding flows are assembled, which is also outside the navigator. */
const ONBOARDING = 'apps/app/src/screens/onboarding-screen.tsx';

/** Signing in, which the app draws itself while there is no session. */
const SIGNING_IN: Binding = { module: APP, name: 'SignIn' };

/** The read of the gardener's own garden, and the screen it draws when it fails. */
const READING_THE_GARDEN: Binding = { module: APP, name: 'Garden' };

/** The day, which is the Tasks tab and everything the day screen stands under. */
const THE_DAY: Binding = { module: NAVIGATION, name: 'DayScreenRoute' };

/** One job, pushed over the day. */
const ONE_JOB: Binding = { module: NAVIGATION, name: 'TaskDetailRoute' };

/** The Garden tab, which draws the index and one opened space alike. */
const THE_GARDEN: Binding = { module: NAVIGATION, name: 'GardenScreenRoute' };

/** One plant, pushed over the Garden tab. */
const ONE_PLANT: Binding = { module: NAVIGATION, name: 'PlantRoute' };

/** What a space is set up with, pushed over the Garden tab. */
const SPACE_SETUP: Binding = { module: NAVIGATION, name: 'SpaceSetupRoute' };

/** A space's own settings, pushed over the Garden tab. */
const SPACE_SETTINGS: Binding = { module: NAVIGATION, name: 'SpaceSettingsRoute' };

/** Resting a space, pushed over its settings. */
const RESTING_A_SPACE: Binding = { module: NAVIGATION, name: 'RestingRoute' };

/** Naming a space, pushed over the Garden tab. */
const NAMING_A_SPACE: Binding = { module: NAVIGATION, name: 'NamingRoute' };

/** The Diary tab. */
const THE_DIARY: Binding = { module: NAVIGATION, name: 'DiaryTab' };

/** The You tab, which is the list itself. */
const THE_YOU_LIST: Binding = { module: NAVIGATION, name: 'YouScreenRoute' };

/** Changing the city, one press behind the You tab. */
const CHANGING_THE_CITY: Binding = { module: NAVIGATION, name: 'ChangeCityRoute' };

/** The time investment view, one press behind the You tab. */
const TIME_INVESTMENT: Binding = { module: NAVIGATION, name: 'TimeInvestmentRoute' };

/** The notification settings view, one press behind the You tab. */
const NOTIFICATION_SETTINGS: Binding = { module: NAVIGATION, name: 'NotificationSettingsRoute' };

/** The account screen, one press behind the You tab. */
const THE_ACCOUNT: Binding = { module: NAVIGATION, name: 'AccountRoute' };

/** Setting up a first garden, which is the six-step flow. */
const SETTING_UP: Binding = { module: ONBOARDING, name: 'OnboardingScreen' };

/** Describing another space, which is the five-step flow. */
const ADDING_A_SPACE: Binding = { module: ONBOARDING, name: 'AddSpaceScreen' };

/**
 * What proves the six status kickers and the diary line an answered job files.
 *
 * Four of the six are assembled from a slack and a weekday at run time and none
 * of the six is a piece of copy the day screen reaches, so the fixture states
 * what each card will say and this runs the real templates over the real garden
 * to prove it still does.
 */
const THE_FIXTURE_IS_STILL_TRUE = 'apps/app/src/garden/harness-garden.test.ts';

/**
 * What proves the sentence a half-finished sign-out leaves on the sign-in
 * screen.
 *
 * The sign-out act writes it on the Account screen and the sign-in screen reads
 * it back off the device a flow later, so no import carries it between the two.
 * This is the test that holds both ends of that handover.
 */
const THE_NOTE_STILL_LANDS = 'apps/app/src/sign-in/landing-note.test.ts';

export const APP_SURFACES: readonly AppSurface[] = [
  {
    name: 'signin',
    summary: 'The sign-in surface, with no session.',
    signedIn: false,
    titledWhen: 'Trellis',
    drawnWhen: FIRST_RUN_NOTE,
    writtenIn: 'apps/app/src/sign-in/copy.ts',
    drawnBy: SIGNING_IN,
    steps: [],
  },
  {
    name: 'signin-returning',
    summary: 'The sign-in surface for a phone that has signed in with Google before.',
    signedIn: false,
    titledWhen: 'Trellis',
    drawnWhen: 'You signed in with Google last time.',
    writtenIn: 'apps/app/src/sign-in/copy.ts',
    drawnBy: SIGNING_IN,
    steps: [],
    authAt: 'signin-returning',
  },
  {
    name: 'signin-working',
    summary: 'The sign-in surface with the sign-in running.',
    signedIn: false,
    titledWhen: 'Trellis',
    drawnWhen: 'Signing you in',
    writtenIn: 'apps/app/src/sign-in/copy.ts',
    drawnBy: SIGNING_IN,
    steps: [CONTINUE_WITH_GOOGLE],
    authAt: 'signin-working',
  },
  {
    name: 'signin-failed',
    summary: 'The sign-in surface after a sign-in that did not happen.',
    signedIn: false,
    titledWhen: 'Trellis',
    drawnWhen: 'I could not sign you in.',
    writtenIn: 'apps/app/src/sign-in/copy.ts',
    drawnBy: SIGNING_IN,
    steps: [CONTINUE_WITH_GOOGLE],
    authAt: 'signin-failed',
  },
  {
    name: 'signin-landed',
    summary: 'The sign-in surface a half-finished sign-out lands on.',
    signedIn: false,
    titledWhen: 'Trellis',
    drawnWhen: 'Google still remembers this account on this phone.',
    writtenIn: 'apps/app/src/sign-out.ts',
    drawnBy: SIGNING_IN,
    // The sign-out act on the Account screen writes this sentence and the
    // sign-in screen reads it back off the device, so no import carries it
    // from the one to the other.
    statedRatherThanDrawn: THE_NOTE_STILL_LANDS,
    // The second sentence of the one line a half-finished sign-out leaves,
    // whose first says the session ended.
    recognisedByPartOfALine: true,
    steps: [],
    authAt: 'signin-landed',
  },
  {
    name: 'garden-out-of-reach',
    summary: 'What a phone draws when it cannot reach the garden the gardener already has.',
    signedIn: true,
    gardenReadAt: 'out-of-reach',
    titledWhen: 'Trellis',
    drawnWhen: COULD_NOT_REACH_HEADING,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: READING_THE_GARDEN,
    steps: [],
  },
  {
    name: 'tasks',
    summary: 'The Tasks tab, which is home.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Not today',
    writtenIn: 'apps/app/src/day/copy.ts',
    drawnBy: THE_DAY,
    steps: [],
  },
  {
    name: 'day-late',
    summary: 'The day, on a job past its own window. The late status.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Still open, closed today',
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_DAY,
    // One of the six kickers `STATUS_KICKERS` states. That table is the fixture
    // saying what each card will draw, four of the six assembled at run time
    // from a slack and a weekday, and nothing the day screen reaches reads it.
    statedRatherThanDrawn: THE_FIXTURE_IS_STILL_TRUE,
    steps: [],
    fixtureGarden: 'status-late',
  },
  {
    name: 'day-frost',
    summary: 'The day, on a job a frost closes. The frost status.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Frost, up to Saturday',
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_DAY,
    // One of the six kickers `STATUS_KICKERS` states. That table is the fixture
    // saying what each card will draw, four of the six assembled at run time
    // from a slack and a weekday, and nothing the day screen reaches reads it.
    statedRatherThanDrawn: THE_FIXTURE_IS_STILL_TRUE,
    steps: [],
    fixtureGarden: 'status-frost',
  },
  {
    name: 'day-heat',
    summary: 'The day, on a job a run of hot days closes. The heat status.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Heat, up to Saturday',
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_DAY,
    // One of the six kickers `STATUS_KICKERS` states. That table is the fixture
    // saying what each card will draw, four of the six assembled at run time
    // from a slack and a weekday, and nothing the day screen reaches reads it.
    statedRatherThanDrawn: THE_FIXTURE_IS_STILL_TRUE,
    steps: [],
    fixtureGarden: 'status-heat',
  },
  {
    name: 'day-closing',
    summary: 'The day, on a job three quarters through its window. The closing status.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Tomorrow is the last day',
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_DAY,
    // One of the six kickers `STATUS_KICKERS` states. That table is the fixture
    // saying what each card will draw, four of the six assembled at run time
    // from a slack and a weekday, and nothing the day screen reaches reads it.
    statedRatherThanDrawn: THE_FIXTURE_IS_STILL_TRUE,
    steps: [],
    fixtureGarden: 'status-closing',
  },
  {
    name: 'day-routine',
    summary: 'The day, on a job in a comfortable window. The routine status.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Any day up to Wednesday',
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_DAY,
    // One of the six kickers `STATUS_KICKERS` states. That table is the fixture
    // saying what each card will draw, four of the six assembled at run time
    // from a slack and a weekday, and nothing the day screen reaches reads it.
    statedRatherThanDrawn: THE_FIXTURE_IS_STILL_TRUE,
    steps: [],
    fixtureGarden: 'status-routine',
  },
  {
    name: 'day-unconfirmed',
    summary: 'The day, on a window that closed with nothing said. The unconfirmed status.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Nothing written down',
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_DAY,
    // One of the six kickers `STATUS_KICKERS` states. That table is the fixture
    // saying what each card will draw, four of the six assembled at run time
    // from a slack and a weekday, and nothing the day screen reaches reads it.
    statedRatherThanDrawn: THE_FIXTURE_IS_STILL_TRUE,
    steps: [],
    fixtureGarden: 'status-unconfirmed',
  },
  {
    name: 'day-resting',
    summary: 'The day with nothing on it, saying why: rain ahead, and nothing closing.',
    signedIn: true,
    titledWhen: 'Tasks',
    // The rain half, which is the half the app could not say until 22 August
    // 2026 and the reason this surface exists. It is composed at run time from
    // the fixture's own horizon, so the claim stops at the words `held/spoken.ts`
    // holds as a literal.
    drawnWhen: 'covers the watering',
    writtenIn: 'apps/app/src/held/spoken.ts',
    drawnBy: THE_DAY,
    // The words end both halves of that clause, `rain today covers the watering`
    // and the counted one, so the module declares no piece equal to them.
    recognisedByPartOfALine: true,
    steps: [],
    fixtureGarden: 'resting',
  },
  {
    name: 'notice-replanned',
    summary: 'The day under the band that says the plan moved to fit a new space in.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: PLAN_MOVED_LINE,
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: THE_DAY,
    // The half of `planMovedLine` that carries no slot; see the constant.
    recognisedByPartOfALine: true,
    steps: [],
    noticeAt: 'notice-replanned',
  },
  {
    name: 'notice-offline',
    summary: 'The day under the band that says nothing could be reached.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: NO_SIGNAL_LINE,
    writtenIn: 'apps/app/src/day/copy.ts',
    drawnBy: THE_DAY,
    steps: [],
    noticeAt: 'notice-offline',
  },
  {
    name: 'notice-stale',
    summary: 'The day under the band that says the forecast is old. The one band in the due hue.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: STALE_WEATHER_LINE,
    writtenIn: 'apps/app/src/day/copy.ts',
    drawnBy: THE_DAY,
    steps: [],
    noticeAt: 'notice-stale',
  },
  {
    name: 'notice-failed',
    summary:
      'The day under the ruled card for an answer that did not save, which offers one action.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: COULD_NOT_SAVE_HEADING,
    writtenIn: 'apps/app/src/day/copy.ts',
    drawnBy: THE_DAY,
    steps: [],
    noticeAt: 'notice-failed',
  },
  {
    name: 'notice-refused',
    summary:
      'The day under the ruled card for an answer the record would not take, which offers none.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: DID_NOT_STAND_HEADING,
    writtenIn: 'apps/app/src/day/copy.ts',
    drawnBy: THE_DAY,
    steps: [],
    noticeAt: 'notice-refused',
  },
  {
    name: 'season-sheet',
    summary: 'The whole season, in the sheet over the Tasks screen.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Your first season',
    writtenIn: 'apps/app/src/season/copy.ts',
    drawnBy: THE_DAY,
    // The sheet stands over the whole screen, tab bar included.
    coversTheTabBar: true,
    steps: ['The whole season'],
  },
  {
    name: 'season-sheet-garden',
    summary: 'The same sheet over a garden of seven spaces, where each row says which one.',
    signedIn: true,
    titledWhen: 'Tasks',
    drawnWhen: 'Your first season',
    writtenIn: 'apps/app/src/season/copy.ts',
    drawnBy: THE_DAY,
    steps: ['The whole season'],
    // The place line under a row is drawn only where a garden holds more than
    // one space, because at one space the space is the garden. The seeded season
    // has one, so this is the only surface that can photograph it.
    fixtureGarden: 'index',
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
    writtenIn: 'apps/app/src/day/copy.ts',
    drawnBy: ONE_JOB,
    steps: [THE_JOB_ON_THE_STAGE],
    fixtureGarden: 'sowing',
  },
  {
    name: 'task-detail-expanded',
    summary: 'The same task with the technique and the reason behind it both open.',
    signedIn: true,
    titledWhen: 'Task',
    // The second of the two presses, so a picture that has it has both. The
    // first control is drawn only for a job with a named action behind it and
    // the second only for a template that writes a connective clause, and the
    // sowing job is the one in the catalogue that carries both.
    drawnWhen: HIDE_THE_REASON,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: ONE_JOB,
    steps: [THE_JOB_ON_THE_STAGE, HOW_DO_I_THIN, WHY_NOW],
    fixtureGarden: 'sowing',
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
    writtenIn: 'apps/app/src/generated/seeded-season.ts',
    drawnBy: THE_GARDEN,
    // On a phone the garden is the gardener's own, so the seeded name above is
    // not on the screen. `WHAT_IS_GROWING_HERE` in `apps/app/src/garden/copy.ts`
    // is the heading over the list of plants an opened space draws, on whatever
    // space the tab opens on, and it draws wherever that space holds a planting,
    // which is the one condition this check carries.
    //
    // It was `WHAT_EACH_NEEDS` until 3 September 2026, on the same condition:
    // that heading stood over a block at the foot of this screen and is a pushed
    // screen of its own now, so `garden-setup` is where it is waited on.
    drawnWhenOnDevice: { line: WHAT_IS_GROWING_HERE, writtenIn: 'apps/app/src/garden/copy.ts' },
    steps: ['Garden'],
  },
  {
    name: 'garden-index',
    summary: 'Garden, the index: seven spaces sorted by what needs you.',
    signedIn: true,
    titledWhen: 'Garden',
    drawnWhen: GROWING_QUIETLY,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: THE_GARDEN,
    steps: ['Garden'],
    fixtureGarden: 'index',
  },
  {
    name: 'garden-index-foot',
    summary:
      'The foot of the garden index: the sentence that closes the list, and the way in to adding a space.',
    signedIn: true,
    titledWhen: 'Garden',
    // The control itself, which is the whole reason this surface is separate
    // from `garden-index`: on a garden of seven spaces the foot of the list is
    // below the fold, so the picture of the index above shows neither the
    // sentence that closes it nor the way in to adding another space.
    drawnWhen: ADD_A_SPACE,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: THE_GARDEN,
    steps: ['Garden'],
    scrolledTo: 'foot',
    fixtureGarden: 'index',
  },
  {
    name: 'garden-space',
    summary: 'Garden, one space opened: every plant in it as a plain list.',
    signedIn: true,
    titledWhen: 'Garden',
    drawnWhen: BACK_BEDS,
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_GARDEN,
    // The card is pressed, because a garden of three opens on the overview from
    // 11 September 2026 and the back beds is the first card on it.
    steps: ['Garden', BACK_BEDS],
    fixtureGarden: 'three-spaces',
  },
  {
    name: 'garden-allotment',
    summary: 'Garden, the allotment: one space of fourteen containers as a plain list.',
    signedIn: true,
    titledWhen: 'Garden',
    // The heading over the plain list, because that list is the whole of what
    // this surface is for: fourteen containers of plants in one column, which is
    // the count `garden-scale.html` drew a fold at and the app now draws whole.
    // The allotment garden holds one space, so the tab opens straight onto it
    // and no row is pressed.
    //
    // Not the bed's own name and not a plant's own line, which are the two other
    // sentences on the screen: the first says which garden is standing behind
    // the tab and the second is a claim about one planting that the fixture's
    // season can move under it. This heading draws wherever the space holds a
    // planting, and the allotment holds one per container.
    drawnWhen: WHAT_IS_GROWING_HERE,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: THE_GARDEN,
    steps: ['Garden'],
    fixtureGarden: 'allotment',
  },
  {
    name: 'garden-waiting',
    summary: 'One plant chosen and waiting: the two dates its sowing is between.',
    signedIn: true,
    // The plant is a pushed screen over the bed, so the route on top is its own
    // rather than the tab's. It was the tab until 3 September 2026, when the
    // sentence moved off the space with everything else about one plant.
    titledWhen: 'Plant',
    // The sentence itself, which is the whole of what this surface is for. It
    // is the crop shortlist's own line, said about a crop already chosen, and
    // `held/spoken.ts` is the one place either surface takes it from. The dates
    // are the fixture's own, so the claim stops at the part
    // `onboarding/copy.ts` holds as a literal, which is the whole of the half in
    // front of the first slot and is why no exception is declared below.
    drawnWhen: 'I will not sow it until',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: ONE_PLANT,
    steps: ['Garden', WAITING_PLANT_ROW],
    fixtureGarden: 'waiting',
  },
  {
    name: 'garden-plant',
    summary: 'One plant, opened: where it stands, what is asking for it, and how many there are.',
    signedIn: true,
    // A pushed screen and no longer the sheet the counted field was drawn in, so
    // the route on top is the plant's own rather than the tab beneath it. It was
    // `garden-count` until 3 September 2026 and the count is one block of it
    // now: the captain asked for a plant that opens for more, so the surface is
    // the screen rather than the one field on it.
    titledWhen: 'Plant',
    drawnWhen: ADD_MORE,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: ONE_PLANT,
    // Two presses from 11 September 2026: the three-space garden opens on the
    // overview, so the back beds card is opened first and the row this presses
    // is a row of that space's own list of plants.
    steps: ['Garden', BACK_BEDS, PLANT_ROW],
    fixtureGarden: 'three-spaces',
  },
  {
    name: 'garden-setup',
    summary: "What every plant in one bed needs to grow in, behind the space's one setup control.",
    signedIn: true,
    // A pushed screen over the bed, like the plant beside it.
    titledWhen: 'Setup',
    // The heading over the list, which is what tells this screen from the space
    // that opened it. It stood at the foot of that space until 3 September 2026;
    // the captain refused the list there, so it is a screen behind one control.
    drawnWhen: WHAT_EACH_NEEDS,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: SPACE_SETUP,
    // The app's own garden rather than a fixture, because nothing on this screen
    // is keyed to a job or to a count: the seeded space holds four plants and
    // none of them has been answered, so all four are outstanding and the
    // control that opens this is drawn.
    steps: ['Garden', LETS_GO_TO_SETUP],
  },
  {
    name: 'garden-crowded',
    summary: 'Garden, twelve beds in one space: the count the plain list has to stay readable at.',
    signedIn: true,
    titledWhen: 'Garden',
    // The crowded garden's only space, which the tab opens straight onto
    // because a garden of one space is the one count the tab still opens on a
    // space at all.
    drawnWhen: CROWDED_SPACE,
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_GARDEN,
    steps: ['Garden'],
    fixtureGarden: 'crowded',
  },
  {
    name: 'diary',
    summary: 'The Diary tab.',
    signedIn: true,
    titledWhen: 'Diary',
    drawnWhen: 'The diary',
    writtenIn: 'apps/app/src/diary/copy.ts',
    drawnBy: THE_DIARY,
    steps: ['Diary'],
  },
  {
    name: 'diary-filed',
    summary: "The Diary tab with one entry in it, filed by answering the day's first job.",
    signedIn: true,
    titledWhen: 'Diary',
    // The entry's own headline, which only a filed entry draws. The quiet line
    // is what stands here when nothing has been filed, so waiting on the title
    // would photograph an empty book and call it a lane.
    drawnWhen: FILED_ENTRY,
    writtenIn: 'apps/app/src/garden/harness-garden.ts',
    drawnBy: THE_DIARY,
    // The book reads the answer log back off the device, so the line an
    // answered job files is on no import path the Diary tab takes.
    statedRatherThanDrawn: THE_FIXTURE_IS_STILL_TRUE,
    // The garden files nothing of its own: a diary entry is what a completed
    // job leaves behind, and nothing has been answered on a fresh device. So the
    // run answers one, which is what a gardener does, and the entry in the
    // picture is the real one the template wrote.
    steps: [ANSWER_DONE, 'Diary'],
    answersAJob: true,
    fixtureGarden: 'sowing',
  },
  {
    name: 'diary-loading',
    summary: 'The Diary tab while device storage is being read: the lane standing in for itself.',
    signedIn: true,
    titledWhen: 'Diary',
    // The title, which the chrome draws before anything is read. The lane's own
    // words are exactly what this surface does not have, so there is nothing
    // finer to wait on.
    drawnWhen: 'The diary',
    writtenIn: 'apps/app/src/diary/copy.ts',
    drawnBy: THE_DIARY,
    steps: ['Diary'],
    diaryLoading: true,
  },
  {
    name: 'you',
    summary: 'The You tab.',
    signedIn: true,
    // No band named, so the stand-in answers the lowest one, which is what a
    // fresh account holds and what the real account answers on a phone. Naming
    // one would take this surface off the device route, and the whole list is
    // what it photographs rather than any one row's answer.
    titledWhen: 'You',
    // One row per group that waits on a read of its own, because this tab's
    // groups arrive separately and no one line says the list is whole:
    // `gardenRows` answers `[place]` alone until the account's own week is
    // read, `NotificationsGroup` answers nothing until the account's reach is,
    // and `DisplayGroup` answers nothing until both handset answers are. The
    // `Account` group carries no read at all, since `accountRows` states the
    // session that mounted the tree, so it needs no row here and four groups are
    // drawn where three are named.
    //
    // Re-gating on one of the other rows instead was considered and refused: it
    // proves whichever read that row waits on and leaves the rest unproven, so a
    // capture with no `Notifications` group at all is still possible. It was the
    // sentence under the weekly time row until 6 September 2026, when every
    // sentence under a row on this tab went and the rows became names with their
    // answers beside them; the time investment row took a caption of its own
    // back on 11 September 2026, and the name is still what is matched here.
    //
    // `MESSAGES_ROW` is the `Notifications` row since 11 September 2026, when
    // every answer about a notification moved into a view of its own and this
    // group became the one row that opens it. It was `FROST_WARNINGS_ROW`,
    // which is a row of that view now.
    drawnWhen: [TIME_INVESTMENT_ROW, MESSAGES_ROW, TEMPERATURE_ROW],
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: THE_YOU_LIST,
    steps: ['You'],
  },
  {
    name: 'garden-foot',
    summary: 'The foot of a space: the one act a gardener comes back to a bed to make.',
    signedIn: true,
    titledWhen: 'Garden',
    // The one control at the bottom of the screen, which is where the captain
    // asked for it on 11 September 2026 and which is the whole reason this
    // surface is still separate from `garden`. It was the heading over the
    // purpose row until that day, and that block is behind the gear now.
    //
    // Whether the control really falls below the fold on the app's own garden is
    // a question the next capture answers rather than this file: the block that
    // used to end the screen was taller than the cards that replaced it are, so
    // the foot has come up. A picture that comes back byte-identical to `garden`
    // is one picture under two names, which is `garden-allotment-quiets`' own
    // lesson, and the surface is to be retired rather than kept if it does.
    drawnWhen: ADD_A_PLANT,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: THE_GARDEN,
    steps: ['Garden'],
    scrolledTo: 'foot',
  },
  {
    name: 'garden-settings',
    summary: "A bed's own settings: every answer the gardener wrote about it, behind the gear.",
    signedIn: true,
    // Pushed over the Garden tab rather than being a shape of it, so the
    // innermost focused route is what tells this picture from a picture of the
    // space it came off. `Garden` is the space's own title.
    titledWhen: 'Settings',
    // The last group, which nothing beneath this screen draws. The three facts
    // at the head of it are the space's own meta line, so naming those would
    // pass on the screen this one was opened from.
    drawnWhen: RESTING_AND_REMOVING,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: SPACE_SETTINGS,
    steps: ['Garden', SETTINGS_CONTROL],
  },
  {
    name: 'garden-resting',
    summary:
      'Whether the product plans for one bed at all, asked as two answers and no confirmation.',
    signedIn: true,
    titledWhen: 'Resting',
    drawnWhen: AM_I_PLANNING_FOR_THIS_BED,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: RESTING_A_SPACE,
    steps: ['Garden', SETTINGS_CONTROL, RESTING_ROW],
  },
  {
    name: 'garden-name',
    summary: 'What the gardener calls a bed, on the screen the pencil beside the title opens.',
    signedIn: true,
    // Pushed over the Garden tab for the same reason the settings screen is, and
    // told apart from it by the innermost focused route.
    titledWhen: 'Name',
    drawnWhen: CALL_IT_THAT,
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: NAMING_A_SPACE,
    steps: ['Garden', NAME_CONTROL],
  },
  {
    name: 'city',
    summary: 'The city a new bed is planned against, one press behind the You tab.',
    signedIn: true,
    // The question is registered as `City` in the You stack, and the browser
    // title is the innermost focused route, so this is what tells a picture of
    // it from a picture of the list beneath.
    titledWhen: 'City',
    drawnWhen: READ_IT_ONCE,
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: CHANGING_THE_CITY,
    // The first sentence of that promise; see the constant.
    recognisedByPartOfALine: true,
    // One press rather than two since 6 September 2026. The row opened a screen
    // that stated the city and offered one control that opened this question,
    // so a gardener pressed once to read what the row had already told them.
    // It was `place` until that day, and it photographed that screen.
    steps: ['You', CITY_ROW],
  },
  {
    name: 'you-time',
    summary: 'The view the time investment row opens, one press behind the You tab.',
    signedIn: true,
    // An hour a day, which is the captain's own example of a week no band could
    // ever have named, so the picture is of the thing the view was asked for
    // rather than of a band in a new frame. It also stands the dial in hours,
    // which is the unit whose bounds differ from the one a fresh account holds.
    timeInvestmentAt: '1 hour day',
    // The view is registered as `Time` in the You stack and the browser title is
    // the innermost focused route, so this is what tells a picture of it from a
    // picture of the list beneath. It was a sheet over the tab until 11
    // September 2026, and before that the screen `time-budget`, which was
    // setting up's step 4 with the counter taken off.
    titledWhen: 'Time',
    // The one sentence the view says about what the planner can honestly do
    // with an answer, which nothing else in the product draws.
    drawnWhen: PLANNED_A_WEEK_AT_A_TIME,
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: TIME_INVESTMENT,
    steps: ['You', TIME_INVESTMENT_ROW],
  },
  {
    name: 'you-hour',
    summary: 'The hours the delivery-time row opens, over the notifications view.',
    signedIn: true,
    reachAt: 'on',
    // The same sheet the daily-message screen opened, over the view that screen
    // became. It was `daily-message` until 6 September 2026 and stood over the
    // You tab itself until 11 September 2026.
    titledWhen: 'Notifications',
    drawnWhen: WHEN_IT_ARRIVES,
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: NOTIFICATION_SETTINGS,
    // Two presses rather than one, because the hour is a row of the view rather
    // than of the tab: a gardener reaches every answer about a notification
    // through the one row the tab draws.
    steps: ['You', MESSAGES_ROW, DELIVERY_TIME_ROW],
  },
  {
    name: 'you-notifications',
    summary: 'Every kind of message the product sends, each one the gardener can answer.',
    signedIn: true,
    reachAt: 'on',
    // A screen pushed over the You tab rather than a shape of it, so the
    // innermost focused route is what tells this picture from a picture of the
    // list it came off. It is the view the captain asked for on 11 September
    // 2026, so the tab has one notification row and this has them all.
    titledWhen: 'Notifications',
    // The last row of the view, which is a kind rather than a heading for the
    // reason every other gate here names a row: the view exists to state one
    // row per kind, and the rows above this one come and go with the hour and
    // with the phone's own refusal.
    drawnWhen: FROST_WARNINGS_ROW,
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: NOTIFICATION_SETTINGS,
    steps: ['You', MESSAGES_ROW],
  },
  {
    name: 'you-notifications-message-off',
    summary: 'The notifications view with the daily message off, so no hour is offered.',
    signedIn: true,
    reachAt: 'off',
    titledWhen: 'Notifications',
    // The same last row, and the picture is of what is missing above it: the
    // delivery time is drawn under the one kind the hour governs and only while
    // that kind is on, so this state is the shorter list.
    drawnWhen: FROST_WARNINGS_ROW,
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: NOTIFICATION_SETTINGS,
    steps: ['You', MESSAGES_ROW],
  },
  {
    name: 'you-notifications-frost-off',
    summary: 'The frost warning switched off, which is the answer nothing could store before.',
    signedIn: true,
    reachAt: 'frost-off',
    titledWhen: 'Notifications',
    // The row the picture is of. It read `Always on` with no press on it until
    // 11 September 2026, so this surface is the evidence the defect the
    // captain's playtest found is closed rather than reworded.
    drawnWhen: FROST_WARNINGS_ROW,
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: NOTIFICATION_SETTINGS,
    steps: ['You', MESSAGES_ROW],
  },
  {
    name: 'you-notifications-refused',
    summary: 'The notifications view on a phone that will let nothing through.',
    signedIn: true,
    reachAt: 'on',
    notificationsAt: 'off',
    titledWhen: 'Notifications',
    // Two lines, because this state is two things at once and one of them is an
    // absence: the way out to the phone's own list, which only this state
    // draws, and the heading over the gardener's own answers, which is where
    // the view says nothing arrives. Neither says the other, and the rows
    // between them are the same rows the delivering view draws.
    drawnWhen: [PHONE_NOTIFICATIONS_ROW, NONE_DELIVERED],
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: NOTIFICATION_SETTINGS,
    steps: ['You', MESSAGES_ROW],
  },
  {
    name: 'you-none-delivered',
    summary: 'The You tab on a phone that will let nothing through.',
    signedIn: true,
    reachAt: 'on',
    notificationsAt: 'off',
    // The tab rather than the view behind it: the group is one row that states
    // no answer, so what a refusing phone costs is said on the heading over it
    // and nowhere else on this screen. It was `you-notifications-off`, and
    // `daily-message-refused` before that.
    titledWhen: 'You',
    // The heading and not a row, which is the one place a gate on these
    // surfaces names one. Every row of this tab is drawn in both states, so a
    // row proves the group arrived and proves nothing about the state this
    // picture is of; the heading is the whole difference. The other two rows
    // are named for the reason `you` names them, which is that each group
    // waits on a read of its own.
    drawnWhen: [TIME_INVESTMENT_ROW, NOTIFICATIONS_NONE_DELIVERED, TEMPERATURE_ROW],
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: THE_YOU_LIST,
    steps: ['You'],
  },
  {
    name: 'account',
    summary: 'The account, one step behind the You tab, with the way out on it.',
    signedIn: true,
    // The account is a screen pushed over the You tab rather than a fifth
    // destination, and the browser title is the innermost focused route, so this
    // is what tells a picture of the account from a picture of the list beneath.
    titledWhen: 'Account',
    drawnWhen: SIGNED_IN_WITH,
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: THE_ACCOUNT,
    steps: ['You', ACCOUNT_ROW],
  },
  {
    name: 'account-working',
    summary: 'The account screen with the sign-out running.',
    signedIn: true,
    titledWhen: 'Account',
    drawnWhen: 'Signing you out',
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: THE_ACCOUNT,
    steps: ['You', ACCOUNT_ROW, SIGN_OUT],
    authAt: 'account-working',
  },
  {
    name: 'account-failed',
    summary: 'The account screen after a sign-out that did not happen.',
    signedIn: true,
    titledWhen: 'Account',
    drawnWhen: 'I could not sign you out.',
    writtenIn: 'apps/app/src/you/copy.ts',
    drawnBy: THE_ACCOUNT,
    steps: ['You', ACCOUNT_ROW, SIGN_OUT],
    authAt: 'account-failed',
  },
  {
    name: 'onboarding-live',
    summary: 'Onboarding, step one: where do you live.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: READ_IT_ONCE,
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    // The first sentence of that promise; see the constant.
    recognisedByPartOfALine: true,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Live',
  },
  {
    name: 'onboarding-town',
    summary: 'Onboarding, the route for a gardener who will not give their location.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'A town or a postcode is enough.',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    // The first sentence of a two-sentence promise, whose second says what
    // the place is read for.
    recognisedByPartOfALine: true,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Town',
  },
  {
    name: 'onboarding-found',
    summary: 'Onboarding, step 1c: the place, its zone and its two frost dates.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'Wrong city?',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    // The question `WRONG_CITY` opens with, whose second half is the answer.
    recognisedByPartOfALine: true,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Found',
  },
  {
    name: 'onboarding-grow',
    summary: 'Onboarding, step two: where will you grow.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'You can add more later. Start with one.',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Grow',
  },
  {
    name: 'onboarding-greenhouse',
    summary: 'Onboarding, the second half of step two, which only a greenhouse is asked.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'What kind of greenhouse is it?',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Greenhouse',
  },
  {
    name: 'onboarding-question-1',
    summary: 'Onboarding, step three, question one: what you will plant in.',
    signedIn: true,
    titledWhen: 'Trellis',
    // The heading, which is one noun since the captain's playtest of
    // 5 September 2026. It was the line under it, `Pick the one that fits`, and
    // that line went with every other piece of helper text under a control.
    drawnWhen: 'Containers',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Question:0',
  },
  {
    name: 'onboarding-how-many',
    summary: 'Onboarding, step three, question one again: how many of them there are.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'How many',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    steps: [],
    gardenReadAt: 'no-garden',
    // The second screen of question one, and the one surface a plan's own
    // ceiling changes. It is the counting panel since 25 August 2026, so what
    // a ceiling changes here is the plus target and the card over it rather
    // than how many answers are offered; no plan sets one today, so this
    // picture is the panel with both targets open.
    onboardingAt: 'Question:1',
  },
  {
    name: 'onboarding-question-2',
    summary: 'Onboarding, step three, question two: how long each bed is.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'Length',
    writtenIn: 'apps/app/src/garden/copy.ts',
    drawnBy: SETTING_UP,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Question:2',
  },
  {
    name: 'onboarding-time',
    summary: 'Onboarding, step four: how much time a week the gardener has.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'It does not decide what you can grow.',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    // The second sentence of the time question's own line, whose first says
    // what the answer does change.
    recognisedByPartOfALine: true,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Time',
  },
  {
    name: 'onboarding-sun',
    summary: 'Onboarding, step five: how much sun the bed gets.',
    signedIn: true,
    titledWhen: 'Trellis',
    // The line under the heading rather than the heading, because the heading
    // is the one word `Sun`. It was `onboarding-question-3` and a screen of
    // step three until the captain's playtest of 5 September 2026 made the sun
    // a step of its own.
    drawnWhen: 'Near enough on a bright day.',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    // The first sentence of the sun question's own line, whose second offers
    // the answer a gardener who has not watched the bed gives.
    recognisedByPartOfALine: true,
    steps: [],
    gardenReadAt: 'no-garden',
    // The only question in the flow whose answers are figures rather than
    // descriptions, and the one place the vague answer is drawn, so it is
    // photographed for the labels as much as for the layout.
    onboardingAt: 'Sun',
  },
  {
    name: 'onboarding-plants',
    summary:
      'Onboarding, step six: the catalogue of every plant there is, where the gardener chooses.',
    signedIn: true,
    titledWhen: 'Trellis',
    // The captain's playtest of 11 September 2026 replaced the heading along
    // with the screen under it: the list was always every plant the catalogue
    // holds, and "Everything that grows here" was the narrower claim of the two.
    drawnWhen: 'Every plant',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    steps: [],
    gardenReadAt: 'no-garden',
    // The captain's sixth ask of 5 September 2026, which is a step before
    // anything is recommended. It was an overlay opened from the shortlist and
    // closed again until that day, so it stood after the shortlist rather than
    // in front of it.
    onboardingAt: 'Plants',
  },
  {
    name: 'onboarding-shortlist',
    summary: 'Onboarding, step six again: the crops the product suggests for this bed.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'See every crop',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: SETTING_UP,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'Shortlist',
  },
  {
    name: 'add-space-grow',
    summary: 'Adding a space, step one of five: the same question, one line shorter.',
    signedIn: true,
    titledWhen: 'Trellis',
    drawnWhen: 'Where it grows',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: ADDING_A_SPACE,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'another-space/Grow',
  },
  {
    name: 'add-space-name',
    summary: 'Adding a space, step five of five: what the gardener calls it.',
    signedIn: true,
    titledWhen: 'Trellis',
    // The control rather than the question, because the question is composed:
    // the naming card asks the same sentence about a container and about a
    // space, so `askWhatYouCall` writes it once with the noun handed in and no
    // file holds the whole line. This is the last step of that flow and the
    // only one that draws its finish control, so it recognises this screen and
    // no other.
    drawnWhen: 'Add this space',
    writtenIn: 'apps/app/src/onboarding/copy.ts',
    drawnBy: ADDING_A_SPACE,
    steps: [],
    gardenReadAt: 'no-garden',
    onboardingAt: 'another-space/Name',
  },
];

/**
 * Whether the harness withholds the seeded season from this surface.
 *
 * A season, a screen of onboarding and a read that did not happen are three
 * readings of one gate, so exactly one of them is ever seeded: the app asks the
 * database only where the device holds no season, and draws setting up only once
 * the database has said there is no garden.
 *
 * It is here rather than beside the storage it decides, because the check below
 * is the same question read the other way round and one definition of it is what
 * keeps the two from disagreeing.
 *
 * @param surface - The surface being reached.
 * @returns Whether the app will find no season on the device.
 */
export function seasonIsWithheld(surface: AppSurface): boolean {
  return (
    surface.signedIn && (surface.onboardingAt !== undefined || surface.gardenReadAt !== undefined)
  );
}

/**
 * Whether reaching this surface puts a real database read behind it.
 *
 * **A surface that answers yes cannot be photographed.** The harness signs in
 * against a stub session no real project can decode, so the read goes out, comes
 * back refused, and the app draws the out-of-reach screen where this surface's
 * own screen belongs. On 18 August 2026 that was all eighteen onboarding
 * surfaces at once: `gardenReadAt` had one name and none of them said it, so the
 * run waited its ten-minute deadline out on the first of them and took the
 * other seventeen down with it.
 *
 * So it is a question about the catalogue rather than about a run, and
 * `surfaces.test.ts` asks it of every surface. That is what makes the next
 * omission a failed test on the pull request that writes it rather than a day of
 * missing pictures.
 *
 * @param surface - The surface being reached.
 * @returns Whether the app will ask a real database for this gardener's garden.
 */
export function readsTheRealDatabase(surface: AppSurface): boolean {
  return seasonIsWithheld(surface) && surface.gardenReadAt === undefined;
}

/**
 * The words that belong to whichever job is on the stage rather than to the
 * product.
 *
 * A control label, a heading and a title are the same on every garden. These
 * two are the job's own sentences, so a surface keyed to either of them is
 * keyed to what the season released, and only a season this repository states
 * can be relied on to release it.
 */
const JOB_COPY: readonly string[] = [THE_JOB_ON_THE_STAGE, FILED_ENTRY];

/** The fixture garden that releases the job those two sentences belong to. */
const STATES_THE_JOB: HarnessGarden = 'sowing';

/**
 * Whether this surface names the job on the stage while standing on the season
 * the app ships with.
 *
 * **A surface that answers yes expires with the calendar.** The seeded season is
 * real data replayed against the wall clock, so which job it puts on the stage
 * moves as the weather in the recording does. On 19 August 2026 a heat run moved
 * it, and the three surfaces keyed to the job of the day before all lost their
 * picture and the run with it: two went looking for a card that was not there,
 * and the third held the whole run for ten minutes waiting on an entry that was
 * never going to be filed.
 *
 * So it is a question about the catalogue rather than about a run, exactly as
 * `readsTheRealDatabase` is, and `surfaces.test.ts` asks it of every surface. A
 * surface that wants the job's own words has to stand on the fixture that states
 * the job, and standing on some other fixture is no better than standing on the
 * season; `apps/app/src/garden/harness-garden.ts` is where the sowing one is.
 *
 * @param surface - The surface being reached.
 * @returns Whether the words it is keyed to are the seeded season's to move.
 */
export function keyedToAJobNobodyStated(surface: AppSurface): boolean {
  if (surface.fixtureGarden === STATES_THE_JOB) return false;
  return [...surface.steps, ...drawnSentencesOf(surface.drawnWhen)].some((words) =>
    JOB_COPY.includes(words),
  );
}

/**
 * Applies the base state under a surface's patch.
 *
 * @param surface - The surface being reached.
 * @returns The whole state to hand the prototype.
 * @throws {Error} When the prototype never drew the surface, so no patch
 *   reaches it. Driving it to the base state instead would file a picture of
 *   some other screen under this name, which is the one thing a comparison may
 *   never do.
 */
export function prototypeStateFor(surface: PrototypeSurface): PrototypeState {
  if (surface.state === undefined) {
    throw new Error(
      `The prototype never drew ${surface.name}, so no state reaches it. The design system draws it and the cards side is where it is judged.`,
    );
  }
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
