import { defaultUnitPreferences, redrawn, type GardenSpace } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import {
  addContainerQuestions,
  containerFrom,
  containerIsDescribed,
  CONTAINERS_ASK,
  NOTHING_SAID,
  type AddContainerAnswers,
} from './add-container';
import { askedNumber } from '../onboarding/questions';
import { gardenSpaceOf } from './garden.test-helper';

/**
 * One more thing to plant in, described the way setting up describes the first.
 *
 * What is worth holding here is the difference from setting up rather than the
 * part it reuses: three questions and never five, because what is beside a bed
 * and what is over it are facts about the place and belong to the space.
 */

const METRIC = defaultUnitPreferences('DE');

/** The bed the new container is joining. */
function space(overrides: Partial<Parameters<typeof gardenSpaceOf>[0]> = {}): GardenSpace {
  return gardenSpaceOf({
    id: 'space-1',
    name: 'Back beds',
    containers: [{ id: 'space-1-bed' }],
    ...overrides,
  });
}

/** A whole run of the flow, answered. */
function described(overrides: Partial<AddContainerAnswers> = {}): AddContainerAnswers {
  return {
    ...NOTHING_SAID,
    containerKind: 'raised_bed',
    count: 2,
    lengthBandId: '1m-2m',
    widthBandId: 'under-1m',
    depthBandId: '20cm-30cm',
    alreadyFilled: 'yes',
    alreadyGrowing: 'no',
    ...overrides,
  };
}

describe('addContainerQuestions', () => {
  it('asks nothing about the place, however the space itself is covered', () => {
    const asked = addContainerQuestions(space(), described()).map((question) => question.id);

    expect(asked).not.toContain('beside');
    expect(asked).not.toContain('above');
  });

  it('counts to three on every route, unlike setting up', () => {
    // Setting up drops question four under cover and keeps it in the open, so
    // its counter moves. Neither of the two it moves over is asked here.
    const open = addContainerQuestions(space(), described());
    const glass = addContainerQuestions(space({ exposure: 'greenhouse' }), described());

    expect(new Set(open.map((question) => question.question)).size).toBe(CONTAINERS_ASK);
    expect(glass.map((question) => question.id)).toStrictEqual(open.map((question) => question.id));
  });

  it('asks what is in it last, which is where the container card draws it', () => {
    // `garden-containers.html` numbers the three: what and how many, how big,
    // then what is in it already. The last of those is the only one this flow
    // does not share word for word with question one or question two of setting
    // up, and it is the one the card draws, and the card draws it as two
    // screens: whether it already holds its fill, then whether anything is
    // growing in it. Both carry the same ordinal, which is why the counter still
    // reads three of three.
    const asked = addContainerQuestions(space(), described()).map((question) => question.id);
    expect(asked.slice(-2)).toStrictEqual(['alreadyFilled', 'alreadyGrowing']);
  });

  it('counts that last question as the third, whatever ordinal it carries', () => {
    // It is question five at setting up, because setting up asks two questions
    // about the light in between. Neither of those is asked here, so the rank
    // the counter prints is three of three rather than five of three.
    const asked = addContainerQuestions(space(), described());
    const last = asked.at(-1);
    if (last === undefined) throw new Error('The run asked nothing at all.');
    expect(askedNumber(asked, last.question)).toBe(CONTAINERS_ASK);
  });

  it('holds back the questions that need to know what the container is', () => {
    const opening = addContainerQuestions(space(), NOTHING_SAID).map((question) => question.id);

    expect(opening).toContain('containerKind');
    expect(opening).not.toContain('depthBandId');
  });
});

describe('containerIsDescribed', () => {
  it('is finished once every question this run asks has an answer', () => {
    expect(containerIsDescribed(space(), described())).toBe(true);
  });

  it('is not finished while one of them is still unanswered', () => {
    expect(containerIsDescribed(space(), described({ alreadyFilled: null }))).toBe(false);
    expect(containerIsDescribed(space(), described({ alreadyGrowing: null }))).toBe(false);
    expect(containerIsDescribed(space(), NOTHING_SAID)).toBe(false);
  });
});

describe('containerFrom', () => {
  it('builds the container the gardener described, with the volume worked out', () => {
    const built = containerFrom(space(), described(), METRIC);

    expect(built?.kind).toBe('raised_bed');
    expect(built?.quantity).toBe(2);
    expect(built?.already_filled).toBe(true);
    expect(built?.volume_l).toBeGreaterThan(0);
  });

  it('keeps every band the gardener pressed beside the figure it means', () => {
    // The other door a container enters the product through, and it owes the
    // same pair as setting up's: the band is the answer and the figure is what
    // the product derived from it. `redrawn` works all three out again from the
    // answers alone, so a container it leaves untouched is one whose figures
    // this flow really derived rather than wrote down.
    const built = containerFrom(space(), described(), METRIC);

    expect({
      depth: built?.depth_band,
      length: built?.length_band,
      width: built?.width_band,
    }).toEqual({ depth: '20cm-30cm', length: '1m-2m', width: 'under-1m' });
    expect(built === null || built === undefined ? null : redrawn(built)).toEqual(built);
  });

  it('gives a pot the one band it was asked for, and no band for a side nobody asked about', () => {
    // A side nobody was asked about carries neither a figure nor an answer,
    // which is a third state and not a band left empty.
    const pot = containerFrom(
      space(),
      described({ containerKind: 'pot', lengthBandId: null, widthBandId: null }),
      METRIC,
    );

    expect(pot?.depth_band).toBe('20cm-30cm');
    expect([pot?.length_band, pot?.width_band]).toEqual([undefined, undefined]);
  });

  it('calls it the phrase setting up calls one, rather than a second wording', () => {
    expect(containerFrom(space(), described(), METRIC)?.label).toBe('two raised beds');
  });

  it('asks a pot how deep it is and nothing else, so it carries no sides', () => {
    const pot = containerFrom(
      space(),
      described({ containerKind: 'pot', lengthBandId: null, widthBandId: null }),
      METRIC,
    );

    expect(pot?.depth_cm).toBeGreaterThan(0);
    expect(pot?.length_cm).toBeUndefined();
    expect(pot?.volume_l).toBeUndefined();
  });

  it('builds nothing while an answer is missing', () => {
    expect(containerFrom(space(), described({ depthBandId: null }), METRIC)).toBeNull();
  });

  it('mints an identity nothing in the space already answers to', () => {
    const crowded = space({
      containers: [{ id: 'space-1-bed' }, { id: 'space-1-container-2' }],
    });
    const built = containerFrom(crowded, described(), METRIC);

    expect(crowded.containers.some((one) => one.id === built?.id)).toBe(false);
  });
});
