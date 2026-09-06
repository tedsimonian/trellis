import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { claimFor } from './proof.js';
import {
  APP_SURFACES,
  drawnSentencesOf,
  keyedToAJobNobodyStated,
  readsTheRealDatabase,
  seasonIsWithheld,
  type AppSurface,
} from './surfaces.js';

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
 * So the check is a string search rather than a renderer, over every file the
 * words on a screen can come from. That is cheap enough to sit in the pure suite
 * and it catches the whole failure, because a line the app really draws is in
 * one of these files by construction.
 *
 * Three of those files are not copy at all, and that is the point: a surface can
 * be recognised by what the garden is called rather than by anything the product
 * wrote. `garden` waits on the seeded space's own name and the fixture surfaces
 * wait on theirs, so a check that read only the copy modules would fail four
 * correct surfaces and teach the next person to delete it. `sign-out.ts` is the
 * third: the one sentence a half-finished sign-out leaves behind is written
 * beside the rule that produces it rather than in a copy module, because nothing
 * on any screen composes it.
 */

/** Every file a line on a screen can come from: what the product says, and what the garden is called. */
const DRAWN_SOURCES = [
  'apps/app/src/onboarding/copy.ts',
  'apps/app/src/sign-in/copy.ts',
  'apps/app/src/day/copy.ts',
  'apps/app/src/garden/copy.ts',
  'apps/app/src/diary/copy.ts',
  'apps/app/src/you/copy.ts',
  'apps/app/src/sign-out.ts',
  'apps/app/src/season/copy.ts',
  // What a gardener is told when their plan holds no more garden. Its own file
  // for the reason the six above have one: `eslint.config.mjs` names it in the
  // folk-measure and hardcoded-unit gates.
  'apps/app/src/entitlement/copy.ts',
  // What the app says about a job the engine decided not to raise. Its own file
  // for the same reason, and it is where the quiet day's rain half is written
  // rather than in `day/copy.ts`, which only joins the halves.
  'apps/app/src/held/spoken.ts',
  'apps/app/src/generated/seeded-season.ts',
  'apps/app/src/garden/harness-garden.ts',
  // The task engine's own templates. The diary's headlines and notes are
  // written there rather than in an app copy module, because the engine renders
  // them into the gardener's units on the device, so a surface recognised by an
  // entry's own words is recognised by a line this file holds.
  'packages/task-engine/src/templates.ts',
];

/** Every one of them, read once and joined, which is what a line is looked for in. */
const ALL_DRAWN = DRAWN_SOURCES.map((path) => readFileSync(join(REPO_ROOT, path), 'utf8')).join(
  '\n',
);

/**
 * The set of exemptions is empty, and it is stated rather than removed.
 *
 * There was one until 3 September 2026: the allotment's quiet panel was headed
 * with a count, `countWord` hands back a numeral above nine, so the heading read
 * "11 containers are fine" and only the template behind it was in a file. The
 * captain's playtest of that day took the drawing off the Garden tab and the
 * folded panels went with it, so every surface is now recognised by a line one
 * of the files above holds whole.
 *
 * Adding to this set is how the check gets quietly disabled, so add to it only
 * for a line the product really assembles, and say which words it assembles.
 */
const COMPOSED_AT_RUN_TIME = new Set<string>();

describe('APP_SURFACES', () => {
  // Every element and not the first of them, because a surface naming several
  // names one row per group that waits on a read of its own and each of those is
  // a separate claim about the app's copy; checking one would leave the rest to
  // drift and cost the run the ten minutes this check exists to save.
  it.each(
    APP_SURFACES.filter((surface) => !COMPOSED_AT_RUN_TIME.has(surface.name)).flatMap((surface) =>
      drawnSentencesOf(surface.drawnWhen).map((line) => [surface.name, line] as const),
    ),
  )('%s is recognised by %s, which is a line the app really draws', (_name, line) => {
    expect(ALL_DRAWN).toContain(line);
  });

  it('exempts nothing that is not a surface', () => {
    const names = new Set(APP_SURFACES.map((surface) => surface.name));
    for (const exempt of COMPOSED_AT_RUN_TIME) expect(names).toContain(exempt);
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
