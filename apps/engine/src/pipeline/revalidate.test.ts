import { describe, expect, it } from 'vitest';

import { candidate, task } from './fixtures.test-helper.js';
import { revalidate } from './revalidate.js';

/**
 * Window revalidation, which is the pass asking each open task whether today's
 * generator would still propose it.
 */

/** Inside both fixtures' windows, so a test decides what closes and what does not. */
const DURING_THE_WINDOW = new Date('2027-04-16T00:00:00Z');

describe('revalidate', () => {
  it('leaves a task today generator still proposes', () => {
    expect(revalidate([task()], [candidate()], [], DURING_THE_WINDOW)).toEqual([]);
  });

  it('cancels a weather-dependent task the generator no longer proposes', () => {
    const cancelled = revalidate([task()], [], [], DURING_THE_WINDOW);
    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.task.id).toBe('task-1');
  });

  it('files the generator own words as the reason', () => {
    const held = [
      {
        family: 'water.outdoor' as const,
        crop_slug: 'cherry-tomato',
        planting_id: 'planting-1',
        reason: 'rain is forecast inside the window',
        // Revalidation reads the generator's own sentence and never the closed
        // vocabulary, which is a fact for a phone rather than for a cancellation.
        note: null,
      },
    ];
    const cancelled = revalidate([task()], [], held, DURING_THE_WINDOW);
    expect(cancelled[0]?.reason).toBe('rain is forecast inside the window');
  });

  it('says something true when the generator held without a reason of its own', () => {
    const cancelled = revalidate([task()], [], [], DURING_THE_WINDOW);
    expect(cancelled[0]?.reason).toBe('the weather that justified it has changed');
  });

  it('never cancels a weather-independent task', () => {
    // A sowing job is not invalidated by weather, so a generator that does not
    // propose it today says nothing about whether it still holds.
    const sowing = task({
      template_id: 'sow.direct.open_window',
      weather_dependent: false,
    });
    expect(revalidate([sowing], [], [], DURING_THE_WINDOW)).toEqual([]);
  });

  it('leaves a task whose window has already closed to the expiry sweep', () => {
    const after = new Date('2027-04-21T00:00:00Z');
    expect(revalidate([task()], [], [], after)).toEqual([]);
  });

  it('matches on the planting as well as on the template', () => {
    // The same job for a different planting is not this job.
    const elsewhere = candidate({ planting_id: 'planting-2' });
    const cancelled = revalidate([task()], [elsewhere], [], DURING_THE_WINDOW);
    expect(cancelled).toHaveLength(1);
  });
});
