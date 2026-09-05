import { describe, expect, it } from 'vitest';

import type { PageReading } from './chrome.js';
import {
  GARDEN_OUT_OF_REACH_SCREEN,
  readySignalFor,
  screenSignal,
  sentenceSignal,
  sentencesIn,
  SIGN_IN_SCREEN,
  wrongScreensFor,
} from './ready.js';
import {
  APP_SURFACES,
  drawnSentencesOf,
  GARDEN_OUT_OF_REACH_HEADINGS,
  type AppSurface,
} from './surfaces.js';

/**
 * The readiness gate, which is the one part of the browser route a test can
 * reach.
 *
 * It exists because of what the gate costs when it is wrong. A signal the
 * surface can never satisfy is not a fast failure: the run waits its whole
 * ten-minute deadline out and then blames whatever the message names, and on
 * 2026-08-16 that was Metro. Every case below is a page the harness could
 * really be handed, so a gate that could never come is caught here rather than
 * ten minutes into a capture.
 */

/** The route name the tab shell's first screen carries, which is home. */
const HOME_SCREEN = 'Tasks';

/** The document title while nothing is inside a navigator, which is the app's own name. */
const NO_ROUTER_TITLE = 'Trellis';

/** The sign-in screen's own sentence, restated the way the harness restates it. */
const SIGN_IN_SENTENCE = 'You will not be asked for anything else until it is needed.';

/** The heading of the screen the app draws when it could not read the garden. */
const OUT_OF_REACH_SENTENCE = 'I could not reach your garden.';

/**
 * A reading of the page, with everything not named left empty.
 *
 * @param page - Whatever the case is about.
 * @returns The whole reading.
 */
function reading(page: Partial<PageReading>): PageReading {
  return { title: '', visible: '', buried: '', ...page };
}

/**
 * The surface of that name, out of the real catalogue.
 *
 * Off the catalogue rather than hand-built, so a case is about the surface the
 * harness will really be asked for.
 *
 * @param name - What the harness calls it.
 * @returns The surface.
 */
function surfaceNamed(name: string): AppSurface {
  const found = APP_SURFACES.find((surface) => surface.name === name);
  if (found === undefined) throw new Error(`No surface is called ${name}.`);
  return found;
}

describe('sentenceSignal', () => {
  it('is shown by the screen on top and not by one held behind it', () => {
    const signal = sentenceSignal('Not today');
    expect(signal.shown(reading({ visible: 'Not today' }))).toBe(true);
    expect(signal.shown(reading({ buried: 'Not today' }))).toBe(false);
    expect(signal.heldOutOfSight(reading({ buried: 'Not today' }))).toBe(true);
  });

  it('ignores case, because several labels are drawn in capitals', () => {
    expect(sentenceSignal('Not today').shown(reading({ visible: 'NOT TODAY' }))).toBe(true);
  });

  it('names itself as the sentence it is', () => {
    expect(sentenceSignal('Not today').named).toBe('the sentence "Not today"');
  });
});

describe('screenSignal', () => {
  it('is shown only by the router naming that exact screen', () => {
    const signal = screenSignal(HOME_SCREEN);
    expect(signal.shown(reading({ title: HOME_SCREEN }))).toBe(true);
    expect(signal.shown(reading({ title: 'Garden' }))).toBe(false);
    expect(signal.shown(reading({ title: NO_ROUTER_TITLE }))).toBe(false);
  });

  it('is not fooled by the screen name appearing in the page text', () => {
    // The whole reason the tab bar's own labels were rejected on 2026-08-11:
    // every signed-in screen draws all four of them.
    const drawnByTheTabBar = reading({ title: 'Garden', visible: 'Tasks Garden Diary You' });
    expect(screenSignal(HOME_SCREEN).shown(drawnByTheTabBar)).toBe(false);
  });

  it('is never held out of sight, because the router has one answer', () => {
    const signal = screenSignal(HOME_SCREEN);
    expect(signal.heldOutOfSight(reading({ title: 'Garden', buried: HOME_SCREEN }))).toBe(false);
  });

  it('names itself by what the router would have to say', () => {
    expect(screenSignal(HOME_SCREEN).named).toBe('the router to say the screen on top is Tasks');
  });
});

describe('readySignalFor', () => {
  it('waits on a step-less surface for the sentence the shutter itself checks', () => {
    const signIn = surfaceNamed('signin');
    expect(signIn.steps).toHaveLength(0);
    const [drawn] = drawnSentencesOf(signIn.drawnWhen);
    expect(readySignalFor(signIn).named).toBe(sentenceSignal(drawn).named);
  });

  it('waits on a signed-out surface with steps for the sign-in screen', () => {
    const working = surfaceNamed('signin-working');
    expect(working.steps.length).toBeGreaterThan(0);
    expect(readySignalFor(working).shown(reading({ visible: SIGN_IN_SENTENCE }))).toBe(true);
  });

  it('waits on a signed-in surface with steps for the router to say Tasks', () => {
    const signal = readySignalFor(surfaceNamed('garden'));
    expect(signal.shown(reading({ title: HOME_SCREEN }))).toBe(true);
    expect(signal.shown(reading({ title: 'Garden' }))).toBe(false);
  });

  it('is shown on a day with nothing in it, which is what garden-crowded opens on', () => {
    // The defect this gate was changed for. The crowded garden's season is
    // deliberately empty, so the day draws its quiet line and never the
    // deferral control the gate used to watch for.
    const emptyDay = reading({
      title: HOME_SCREEN,
      visible: 'Saturday 16 August\nNothing needs you today\nTasks Garden Diary You',
    });
    expect(readySignalFor(surfaceNamed('garden-crowded')).shown(emptyDay)).toBe(true);
    expect(sentenceSignal('Not today').shown(emptyDay)).toBe(false);
  });

  it('holds for every signed-in surface with steps, whatever its day holds', () => {
    const atHome = reading({ title: HOME_SCREEN });
    const stepped = APP_SURFACES.filter((surface) => surface.signedIn && surface.steps.length > 0);
    expect(stepped.length).toBeGreaterThan(0);
    for (const surface of stepped) {
      expect(readySignalFor(surface).shown(atHome), surface.name).toBe(true);
    }
  });

  it('refuses every signed-in surface with steps while another destination is on top', () => {
    // A gate that passed here would press the surface's own steps against the
    // wrong screen, which is what the tab labels did on 2026-08-11.
    const onAnotherTab = reading({ title: 'Diary', visible: 'Tasks Garden Diary You' });
    for (const surface of APP_SURFACES) {
      if (!surface.signedIn || surface.steps.length === 0) continue;
      expect(readySignalFor(surface).shown(onAnotherTab), surface.name).toBe(false);
    }
  });

  it('refuses every surface while the app has drawn nothing at all', () => {
    const blank = reading({});
    for (const surface of APP_SURFACES) {
      expect(readySignalFor(surface).shown(blank), surface.name).toBe(false);
    }
  });
});

describe('SIGN_IN_SCREEN', () => {
  it('is the sentence only the sign-in screen says', () => {
    expect(SIGN_IN_SCREEN.shown(reading({ visible: SIGN_IN_SENTENCE }))).toBe(true);
    expect(SIGN_IN_SCREEN.shown(reading({ title: HOME_SCREEN, visible: 'Not today' }))).toBe(false);
  });
});

describe('the out-of-reach screen', () => {
  it('is the heading only that screen carries', () => {
    expect(GARDEN_OUT_OF_REACH_SCREEN.shown(reading({ visible: OUT_OF_REACH_SENTENCE }))).toBe(
      true,
    );
    expect(
      GARDEN_OUT_OF_REACH_SCREEN.shown(reading({ title: HOME_SCREEN, visible: 'Not today' })),
    ).toBe(false);
  });

  it('is recognised by whichever of its headings the screen is drawing', () => {
    // The screen states one of them, and which one is decided by the fault the
    // read met rather than by anything the harness picks. A signal that named
    // only the first would sit through the whole ten-minute deadline in front of
    // the very screen it exists to recognise, which is the failure this whole
    // signal was written to end.
    for (const heading of GARDEN_OUT_OF_REACH_HEADINGS) {
      expect(GARDEN_OUT_OF_REACH_SCREEN.shown(reading({ visible: heading })), heading).toBe(true);
    }
  });

  it('has the page carry back every one of those headings', () => {
    // A reading of the page is bounded, so a heading standing past the bound is
    // only found where the page was asked about it. Recognising every heading
    // and asking about one is the same ten-minute failure one layer down.
    expect(sentencesIn([GARDEN_OUT_OF_REACH_SCREEN])).toStrictEqual(GARDEN_OUT_OF_REACH_HEADINGS);
  });

  it('is watched for on every signed-in surface but the one it belongs to', () => {
    const watchedBy = (name: string): readonly string[] =>
      wrongScreensFor(surfaceNamed(name)).map((each) => each.arrival);
    expect(watchedBy('onboarding-live')).toContain('garden-out-of-reach');
    expect(watchedBy('tasks')).toContain('garden-out-of-reach');
    expect(watchedBy('garden-out-of-reach')).not.toContain('garden-out-of-reach');
  });

  it('is not watched for on a surface drawn with no session', () => {
    expect(wrongScreensFor(surfaceNamed('signin'))).toHaveLength(0);
  });

  it('ends the wait on the first surface that fell through, rather than the deadline', () => {
    // The whole point of watching for it. On 18 August 2026 every onboarding
    // surface drew this screen, and the run spent ten minutes on the first of
    // them before failing and taking the other seventeen with it.
    const fellThrough = reading({ title: 'Trellis', visible: OUT_OF_REACH_SENTENCE });
    const onboarding = surfaceNamed('onboarding-live');
    expect(readySignalFor(onboarding).shown(fellThrough)).toBe(false);
    expect(wrongScreensFor(onboarding).some((each) => each.signal.shown(fellThrough))).toBe(true);
  });
});

/**
 * What a reading of the page has to be asked to carry back.
 *
 * A reading is bounded, because the bridge under it cuts the middle out of
 * anything longer than about eight thousand characters and hands back something
 * that no longer parses. Measured on 2026-08-19 against the notices screen,
 * which was then the only surface in this app with more text on it than that
 * and has since gone. So a signal recognised by a sentence says which sentence,
 * and the page carries it back whenever it is drawing it, wherever on the
 * screen it stands.
 */
describe('what a reading is asked about', () => {
  it('is the sentence behind every signal one wait watches for', () => {
    const signals = [sentenceSignal('Not today'), sentenceSignal('Nothing needs you today')];

    expect(sentencesIn(signals)).toStrictEqual(['Not today', 'Nothing needs you today']);
  });

  it('is nothing at all for a signal the router answers, which is always carried whole', () => {
    expect(sentencesIn([screenSignal(HOME_SCREEN)])).toStrictEqual([]);
  });

  it('names one sentence once, however many signals watch for it', () => {
    const twice = [sentenceSignal('Not today'), sentenceSignal('Not today')];

    expect(sentencesIn(twice)).toStrictEqual(['Not today']);
  });

  it('carries every wrong screen a real wait watches for as well as the one it wants', () => {
    const surface = APP_SURFACES.find((each) => each.name === 'account');
    if (surface === undefined) throw new Error('The account surface is gone.');
    const wrong = wrongScreensFor(surface).map((each) => each.signal);

    expect(sentencesIn([readySignalFor(surface), ...wrong]).length).toBeGreaterThan(0);
  });
});
