import { tokens } from '@trellis/design-tokens';
import { containersNamed } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { countWord } from '../day/copy';

import { GROUP_STATES } from './group';
import {
  PAST_ITS_SOWING_WINDOW,
  SPENT,
  STILL_TO_SET_UP,
  indexSummary,
  plantRowLabel,
  spaceAspect,
  spaceMeta,
} from './copy';

/**
 * The line under a space's name.
 *
 * `garden-plot.html` takes the aspect out of the drawing and says the app bar
 * carries it instead, so this line is the only place in the product a gardener
 * can read which way their own bed faces. The drawing went on 3 September 2026
 * and the line stayed exactly where that card put it.
 */
describe('spaceMeta', () => {
  it('states the three facts the bar carries, in the order the card states them', () => {
    expect(spaceMeta('Outdoors', 'south', 6)).toBe('Outdoors · south · 6 h sun');
  });

  it('says nothing about an aspect the gardener was never sure of', () => {
    expect(spaceMeta('Outdoors', null, 6)).toBe('Outdoors · 6 h sun');
  });

  it('says nothing about the sun on a bed nobody has watched', () => {
    expect(spaceMeta('Outdoors', 'south', undefined)).toBe('Outdoors · south');
  });

  it('leaves what is in the space to the screen body, however it is named', () => {
    // The fourth fact, dropped on 20 August 2026 because four beside a 98dp back
    // control wrapped the bar. It is `SpaceView.containers` now, and no shape of
    // it may come back here: a bed, a pot and a mixture are all named by the
    // same function and all of them are the fact this line no longer states.
    for (const kind of ['raised_bed', 'pot', null] as const) {
      expect(spaceMeta('Outdoors', 'south', 6)).not.toContain(containersNamed(kind, 2));
    }
  });
});

describe('spaceAspect', () => {
  it('reads back each of the three bearings the compass offers', () => {
    expect(spaceAspect(90)).toBe('east');
    expect(spaceAspect(180)).toBe('south');
    expect(spaceAspect(270)).toBe('west');
  });

  it('names nothing for a space that was never asked', () => {
    expect(spaceAspect(undefined)).toBeNull();
  });

  it('names nothing for a bearing the compass could not have produced', () => {
    expect(spaceAspect(45)).toBeNull();
  });
});

/**
 * The sentence under the index rows.
 *
 * `garden-scale.html` writes `Three spaces want something this week.`, so the
 * count opens the sentence and is capitalised for it. Until 2026-08-18 it was
 * spelled by `countWord` and the line began `four spaces`.
 */
describe('indexSummary', () => {
  it('opens the sentence on a capitalised count', () => {
    expect(indexSummary(4, 4)).toBe(
      'Four spaces want something this week. The other four are fine and I will move them up when they are not.',
    );
  });

  it('capitalises the digits form the same way, from ten up', () => {
    expect(indexSummary(12, 1)?.startsWith('12 spaces want')).toBe(true);
  });

  it('speaks of one space in the singular, at both ends', () => {
    expect(indexSummary(1, 1)).toBe(
      'One space wants something this week. The other one is fine and I will move them up when they are not.',
    );
  });

  it('says nothing at all where nothing is asking', () => {
    expect(indexSummary(0, 5)).toBeNull();
  });
});

describe('the label for a plant every way of sowing has run out for', () => {
  it('says the words the design system published, and not a phrase coined here', () => {
    // `scenario-plant-list.html` draws this label alone beside a crop name,
    // which is exactly what a row states, and refuses "Too late to sow this
    // year" by name for standing one row from "Too late to start this year".
    expect(PAST_ITS_SOWING_WINDOW).toBe('Past its sowing window');
  });

  it('fits the cap the card holds all four of its refusal labels to', () => {
    // Read off the token rather than restated, so moving the cap moves the gate.
    expect(PAST_ITS_SOWING_WINDOW.length).toBeLessThanOrEqual(tokens.renderRule.kickerMaxChars);
  });

  it('carries it as the clause after the comma, like every other ending', () => {
    expect(plantRowLabel('Cantaloupe', 'shut')).toBe('Cantaloupe, past its sowing window');
  });

  it('gives every state its own words, with none falling through to a count', () => {
    // The one table that decides this is keyed on `GroupState`, so an eighth
    // state cannot compile without an answer here. This is the other half of the
    // guard: a table widened past its own annotation would leave two states
    // coming out identical.
    //
    // The growing plant is the bare crop name, because the figure it carried
    // moved onto the card's own badge on 11 September 2026 and the label says
    // what the plant is rather than how many of it there are.
    const said = GROUP_STATES.map((state) => plantRowLabel('Radish', state));
    expect(new Set(said).size).toBe(GROUP_STATES.length);
    expect(said).toStrictEqual([
      'Radish to plant',
      'Radish sown',
      'Radish',
      'Radish, finished',
      'Radish, no harvest',
      'Radish, past its sowing window',
      'Radish, spent',
    ]);
  });
});

describe('the label for a plant the season has drained', () => {
  it('says the word the design system published, and not one coined here', () => {
    // `garden-plant-glyphs.html` heads the fifth column of its glyph library
    // `Spent` and glosses it "Finished or lost. Same shape, drained of colour",
    // then gives the state a section of its own under the same word.
    expect(SPENT).toBe('Spent');
  });

  it('fits the cap the card holds its labels to', () => {
    // Read off the token rather than restated, so moving the cap moves the gate.
    expect(SPENT.length).toBeLessThanOrEqual(tokens.renderRule.kickerMaxChars);
  });

  it('carries it as the clause after the comma, like every other ending', () => {
    expect(plantRowLabel('Radish', 'spent')).toBe('Radish, spent');
  });

  it('never claims a harvest was taken, because the word withholds which', () => {
    // The whole reason this is not `finished`. Drained means finished or lost,
    // and the two are drawn identically on purpose; where the status names which,
    // the row names it and this state is never reached.
    expect(plantRowLabel('Radish', 'spent')).not.toContain('finished');
    expect(plantRowLabel('Radish', 'spent')).not.toContain('no harvest');
  });
});

describe('what sits under the setup control', () => {
  it('says setting the bed up is not finished', () => {
    expect(STILL_TO_SET_UP).toBe('Setting this bed up is not finished.');
  });

  it('states no count at all, in a figure or in a word', () => {
    // firstmate's decision of 4 September 2026. The sentence carried a count
    // until then and no noun could hold it: the figure is of plantings, so
    // `plant` was false about what was counted, and `group` is this
    // repository's own word for what a tap acts on rather than a gardener's.
    // The screen one press behind this states the whole list, so the figure is
    // read there instead of here.
    const counts = [1, 2, 3, 12];

    expect(STILL_TO_SET_UP).not.toMatch(/\d/u);
    for (const count of counts) {
      expect(STILL_TO_SET_UP).not.toContain(countWord(count));
    }
  });

  it('names neither noun a count here could have been of', () => {
    expect(STILL_TO_SET_UP).not.toContain('group');
    expect(STILL_TO_SET_UP).not.toContain('plant');
  });
});
