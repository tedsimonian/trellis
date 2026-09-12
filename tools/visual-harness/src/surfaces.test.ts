import { describe, expect, it } from 'vitest';

import { claimFor } from './proof.js';
import {
  APP_ROUTES,
  APP_SURFACES,
  drawnSentencesOf,
  keyedToAJobNobodyStated,
  prototypeStateFor,
  PROTOTYPE_SURFACES,
  readsTheRealDatabase,
  seasonIsWithheld,
  type AppSurface,
} from './surfaces.js';
import { copyByBinding } from './what-the-screen-reaches.js';
import { moduleOnDisk, waitingOnCopyNobodyDraws } from './written-in.js';

/**
 * The text a surface is recognised by has to be text the app actually draws.
 *
 * `drawnWhen` is hand-copied out of the app's copy modules, and a copy that
 * drifts costs a whole run: the harness waits its ten minutes out on a screen
 * that is already on the display and then reports a bundling failure. That
 * happened on 2026-08-12 to `onboarding-town`, whose line had been shortened
 * to "A town or a postcode is close enough." while the app says "A town or a
 * postcode is enough." Twenty-five minutes of capture to learn one string was
 * stale.
 *
 * **The check that asked this used to read a union of thirteen files**, which is
 * the wrong question: a line that had died on the surface drawing it stayed
 * alive as long as any file in that union still held the words, in a doc comment
 * as readily as in a label. **Naming one module was not enough either**, because
 * a copy module is shared: one sentence of `onboarding/copy.ts` recognises both
 * `city` and `onboarding-live`, so either could stop drawing it while the module
 * went on writing it for the other.
 *
 * So every surface names the one module its readiness copy is written in and the
 * binding that draws it, and `written-in.ts` asks both: that module alone writes
 * a whole piece equal to the line, and the declaration writing it is one that
 * screen can reach. That file holds the rest of the reasoning and the cases that
 * prove the check bites; this is the same check run over the whole catalogue, so
 * a stale line fails on the pull request that writes it rather than ten minutes
 * into a capture.
 *
 * The modules a surface may name are whatever this catalogue names, rather than
 * a list kept here: several are not copy at all, and that is the point. A
 * surface can be recognised by what a garden is called rather than by anything
 * the product wrote, so `garden` names the seeded artefact and the fixture
 * surfaces name `harness-garden.ts`, and `sign-out.ts` writes the one sentence a
 * half-finished sign-out leaves behind because nothing on any screen composes it.
 */

describe('APP_SURFACES', () => {
  // Both routes, because a run is refused only for the copy it will really wait
  // on and the two wait on different lines where a surface names one for a
  // phone. Sweeping them here is what keeps that scoping from being a hole.
  it.each(APP_ROUTES)(
    'is recognised on the %s route, on every surface, by a line the module it names still writes',
    (route) => {
      expect(waitingOnCopyNobodyDraws(APP_SURFACES, route, moduleOnDisk)).toEqual([]);
    },
  );

  it('says where that line is written as a module of this repository, never a path out of it', () => {
    const wandering = APP_SURFACES.filter((surface) =>
      [surface.writtenIn, surface.drawnWhenOnDevice?.writtenIn].some(
        (module) =>
          module !== undefined &&
          (module.startsWith('/') || module.includes('..') || !module.endsWith('.ts')),
      ),
    );

    expect(wandering.map((surface) => surface.name)).toEqual([]);
  });

  // A screen is `.tsx` and a route is written in one, so the drawing binding
  // takes the wider rule; what it may never be is a path out of this
  // repository, because the walk resolves every request against it.
  it('says which binding draws it as a module of this repository and a name inside it', () => {
    const wandering = APP_SURFACES.filter(
      (surface) =>
        surface.drawnBy.module.startsWith('/') ||
        surface.drawnBy.module.includes('..') ||
        !/\.tsx?$/u.test(surface.drawnBy.module) ||
        surface.drawnBy.name === '',
    );

    expect(wandering.map((surface) => surface.name)).toEqual([]);
  });

  // The exception exists for a line no static read can follow, and a test is
  // what stands in for the walk, so it names a test of this repository.
  it('names the proof of a stated line as a test of this repository', () => {
    const wandering = APP_SURFACES.filter(
      (surface) =>
        surface.statedRatherThanDrawn !== undefined &&
        (surface.statedRatherThanDrawn.startsWith('/') ||
          surface.statedRatherThanDrawn.includes('..') ||
          !/\.test\.tsx?$/u.test(surface.statedRatherThanDrawn)),
    );

    expect(wandering.map((surface) => surface.name)).toEqual([]);
  });

  // The binding a surface names has to be one the app really declares, because
  // a walk from a name nothing declares reaches nothing and would refuse every
  // line on that surface for the wrong reason.
  it('names a binding the app really declares', () => {
    const missing = APP_SURFACES.filter((surface) => {
      const source = moduleOnDisk(surface.drawnBy.module);
      return source === null || !copyByBinding(source).has(surface.drawnBy.name);
    });

    expect(missing.map((surface) => surface.name)).toEqual([]);
  });
});

/**
 * A surface that withholds the season has to say what the read of the garden
 * answered, or it is not photographable at all.
 *
 * This is the cheapest half of the lesson of 18 August 2026, when eighteen
 * onboarding surfaces went unphotographed and uncompared for a whole day.
 * Onboarding is drawn with no season on the device, the app asks the database
 * wherever the device holds none, and the session this harness seeds is a stub
 * no real project can decode. So every one of them drew "I could not reach your
 * garden." where setting up belonged, the run spent its ten-minute deadline on
 * the first of them and failed, and the other seventeen never got a picture.
 *
 * The omission was two lines in a catalogue. Catching it needs no browser and no
 * server: it is a question about the catalogue, and it is asked here so that the
 * next one fails on the pull request that writes it.
 */
describe("the read of the gardener's garden", () => {
  it('is answered by a stand-in on every surface that lets it run', () => {
    expect(APP_SURFACES.filter(readsTheRealDatabase).map((surface) => surface.name)).toEqual([]);
  });

  it('is let run on every onboarding surface, which is why they all have to name it', () => {
    const onboarding = APP_SURFACES.filter((surface) => surface.onboardingAt !== undefined);
    expect(onboarding.length).toBeGreaterThan(0);
    expect(onboarding.every(seasonIsWithheld)).toBe(true);
  });
});

/**
 * A surface may be keyed to the job on the stage only where this repository
 * states which job that is.
 *
 * The other half of the lesson of 19 August 2026. The seeded season is real data
 * replayed against the wall clock: on 18 August the day opened on a watering job
 * and on 19 August a heat run in the committed recording put another one in
 * front of it. `task-detail`, `task-detail-expanded` and `diary-filed` were all
 * keyed to the watering job's own words, so each of them waited its whole
 * ten-minute deadline out and failed the run, and the day's own coverage went
 * with them.
 *
 * The words are a fixture's now, and this is what stops one being pointed back
 * at the seeded season. It needs no browser and no server: it is a question
 * about the catalogue, asked here so the next one fails on the pull request that
 * writes it.
 */
describe('the job on the stage', () => {
  it('is named only by a surface standing on a fixture that states it', () => {
    expect(APP_SURFACES.filter(keyedToAJobNobodyStated).map((surface) => surface.name)).toEqual([]);
  });

  it('is what those surfaces are still keyed to, so the check has something to bite on', () => {
    const keyed = APP_SURFACES.filter((surface) => surface.fixtureGarden === 'sowing').map(
      (surface) => surface.name,
    );

    expect(keyed).toEqual(['task-detail', 'task-detail-expanded', 'diary-filed']);
  });

  it('is caught on the season, and on a fixture that releases some other job', () => {
    const filed = surfaceCalled('diary-filed');
    const onTheSeason = surfaceCalled('diary');

    expect(keyedToAJobNobodyStated({ ...onTheSeason, drawnWhen: filed.drawnWhen })).toBe(true);
    expect(keyedToAJobNobodyStated({ ...filed, fixtureGarden: 'crowded' })).toBe(true);
  });
});

/**
 * Where a picture is taken from is a claim about the screen, so it is checked.
 *
 * A surface that names the sentence its picture starts at is naming words the
 * browser has to find at the moment of the shutter, and a sentence that is not
 * there fails the run rather than filing a picture of the head under a name that
 * promises the subject. That is the right failure and it costs a whole capture
 * to learn, so the cheap half of it is here: the sentence has to be one the run
 * has already proved is on the screen, which is either the sentence the surface
 * is recognised by or the name of a control it pressed to get there.
 *
 * `garden-allotment-quiets` is why this exists. Photographed at the head it was
 * byte for byte the picture of `garden-allotment` beside it, in both palettes,
 * so the surface reported on a disclosure it never held and the comparison
 * counted the same drift twice. Both of those surfaces went with the folded
 * panel on 3 September 2026, so nothing names a sentence today and the rule is
 * kept for the next surface that does: the two cases that named that panel are
 * gone and the sweep below is what stands in their place.
 */
describe('the scroll before the shutter', () => {
  it('names a sentence the run has already proved is on the screen, on every surface', () => {
    const guessed = APP_SURFACES.filter((surface) => {
      const scrolledTo = surface.scrolledTo;
      if (scrolledTo === undefined || scrolledTo === 'foot') return false;
      return !(
        drawnSentencesOf(surface.drawnWhen).includes(scrolledTo.headOf) ||
        surface.steps.includes(scrolledTo.headOf)
      );
    });

    expect(guessed.map((surface) => surface.name)).toEqual([]);
  });

  it('leaves the foot to the surfaces the design system puts the subject last on', () => {
    const atTheFoot = APP_SURFACES.filter((surface) => surface.scrolledTo === 'foot');

    expect(atTheFoot.map((surface) => surface.name)).toEqual(['garden-index-foot', 'garden-foot']);
  });

  it('photographs everything else at the head, which is where the prototype is drawn', () => {
    const scrolled = APP_SURFACES.filter((surface) => surface.scrolledTo !== undefined);

    expect(scrolled.map((surface) => surface.name)).toEqual(['garden-index-foot', 'garden-foot']);
  });
});

/**
 * A surface that proves a geometry about its own box names one line, because
 * that line is what the box is found by.
 *
 * `claimFor` in `proof.ts` answers for a surface carrying a `noticeAt` and for no
 * other one, and `refuseAnotherStylesheet` in `app-web.ts` settles the claim it
 * answers with by measuring the innermost box that carries a boundary and holds
 * the surface's own sentence. There is one sentence to hand it, so it takes the
 * first the surface names.
 *
 * That reading is true only while such a surface names one. `drawnWhen` took a
 * list from 6 September 2026, so a surface whose groups arrive separately can
 * name one row per gated group, and a claim read off the first of several would
 * be a measurement of whichever line happened to be written first with nothing
 * anywhere saying the other lines were not the subject.
 *
 * So the claim the read rests on is a property of the catalogue rather than a
 * sentence above the read, and this is where it is held. It costs no browser and
 * no server, and it fails on the pull request that widens one of these surfaces
 * rather than on a capture.
 */
describe('the geometry a notice proves about its own box', () => {
  it('is read off the one line such a surface names, on every surface that proves one', () => {
    const proving = APP_SURFACES.flatMap((surface) => {
      const claim = claimFor(surface);
      return claim === null ? [] : [{ surface, claim }];
    });

    expect(proving.length).toBeGreaterThan(0);

    const readOffOneOfSeveral = proving.flatMap(({ surface, claim }) => {
      const lines = drawnSentencesOf(surface.drawnWhen);
      if (lines.length === 1) return [];
      return [
        `${surface.name} names ${lines.length} lines, so ${claim.named} would be measured off the box holding ${lines[0]} and nothing would say the other lines were not the subject. Recognise it by the one line the claim is about, or take its noticeAt off and let its counterpart picture judge it.`,
      ];
    });

    expect(readOffOneOfSeveral).toEqual([]);
  });
});

/**
 * The prototype is a frozen artefact, so a surface it never drew has no state.
 *
 * `onboarding-3-sun` is the first of them: the design system published how much
 * sun a bed gets on 25 August 2026, after the prototype was frozen, and the
 * card draws it now. Driving the prototype to the base state instead would file
 * a picture of step nought under that name, which is the one thing a comparison
 * may never do, so the absence is refused out loud rather than filled in.
 */
describe('the state that reaches a catalogued surface', () => {
  it('is applied over the base state where the prototype drew the surface', () => {
    const tasks = prototypeSurfaceCalled('tasks');

    expect(prototypeStateFor(tasks)).toMatchObject({ flow: 'app', job: 0 });
  });

  it('is refused, by name, on a surface the prototype never drew', () => {
    const sun = prototypeSurfaceCalled('onboarding-3-sun');

    expect(sun.state).toBeUndefined();
    expect(() => prototypeStateFor(sun)).toThrow('onboarding-3-sun');
  });
});

/**
 * One catalogued surface, by name.
 *
 * @param name - What it is called.
 * @returns The surface.
 * @throws {Error} When the catalogue no longer holds one under that name.
 */
function prototypeSurfaceCalled(name: string): (typeof PROTOTYPE_SURFACES)[number] {
  const surface = PROTOTYPE_SURFACES.find((known) => known.name === name);
  if (surface === undefined) throw new Error(`No catalogued surface is called ${name}.`);
  return surface;
}

/**
 * One surface out of the catalogue, by name.
 *
 * @param name - What it is called.
 * @returns The surface.
 * @throws {Error} When the catalogue no longer holds one under that name.
 */
function surfaceCalled(name: string): AppSurface {
  const surface = APP_SURFACES.find((known) => known.name === name);
  if (surface === undefined) throw new Error(`No app surface is called ${name}.`);
  return surface;
}
