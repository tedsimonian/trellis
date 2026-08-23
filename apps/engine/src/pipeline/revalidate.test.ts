import type { Task, TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { candidate, task } from './fixtures.test-helper.js';
import { cancellationsToFile, revalidate, supersededTasks } from './revalidate.js';

/**
 * Window revalidation, which is the pass asking each open task whether today's
 * generator would still propose it.
 */

/** Inside both fixtures' windows, so a test decides what closes and what does not. */
const DURING_THE_WINDOW = new Date('2027-04-16T00:00:00Z');

/** The frosty night the open card and its unchanged proposal both name. */
const FROST_NIGHT_ENDS = new Date('2027-04-20T00:00:00Z');

/** The open frost card, at the elevated band's own urgency. */
function frostTask(overrides: Partial<Task> = {}): Task {
  return task({
    id: 'task-frost',
    template_id: 'frost.protect.cover',
    urgency: 4,
    window_end: FROST_NIGHT_ENDS,
    ...overrides,
  });
}

/** Today's proposal for the same plant and the same template. */
function frostCandidate(overrides: Partial<TaskCandidate> = {}): TaskCandidate {
  return candidate({
    id: 'candidate-frost',
    family: 'frost.protect',
    rule_id: 'frost.protect.cover',
    template_id: 'frost.protect.cover',
    urgency: 4,
    window_end: FROST_NIGHT_ENDS,
    ...overrides,
  });
}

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

  it('files a cancellation as a precondition that stopped holding', () => {
    const cancelled = revalidate([task()], [], [], DURING_THE_WINDOW);
    expect(cancelled[0]?.statusReason).toBe('precondition_false');
  });

  it('retires a frost card whose night moved under it', () => {
    // A frost window closes on the frosty night, so one card spans every night
    // of a warning and cannot be reworded. Left alone, `rejectForDuplicate`
    // refuses every later candidate and the card names Friday on the night the
    // plants are killed.
    const nearer = frostCandidate({ window_end: new Date('2027-04-18T00:00:00Z') });
    const cancelled = revalidate([frostTask()], [nearer], [], DURING_THE_WINDOW);

    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.statusReason).toBe('superseded_by_new_task');
    expect(cancelled[0]?.reason).toBe('the forecast moved, so a newer warning names the night');
  });

  it('retires a frost card whose band hardened under it', () => {
    const harder = frostCandidate({ urgency: 5 });
    const cancelled = revalidate([frostTask()], [harder], [], DURING_THE_WINDOW);

    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.statusReason).toBe('superseded_by_new_task');
  });

  it('leaves a frost card today would say exactly what it says', () => {
    // A pass that changes nothing raises nothing, which is what keeps the
    // gardener from reading one warning restated every morning of a cold snap.
    expect(revalidate([frostTask()], [frostCandidate()], [], DURING_THE_WINDOW)).toEqual([]);
  });

  it('never supersedes an ordinary job whose window moved', () => {
    // Whether a job of any other family should be reissued when its own figures
    // move is a separate question, and the duplicate rule still answers it.
    const moved = candidate({ window_end: new Date('2027-04-19T00:00:00Z') });
    expect(revalidate([task()], [moved], [], DURING_THE_WINDOW)).toEqual([]);
  });
});

describe('cancellationsToFile', () => {
  /** The night the replacement names, one closer than the card already open. */
  const NEARER_NIGHT_ENDS = new Date('2027-04-18T00:00:00Z');

  /** A pass that has decided to retire the open frost card. */
  function proposals(): ReturnType<typeof revalidate> {
    return revalidate(
      [frostTask()],
      [frostCandidate({ window_end: NEARER_NIGHT_ENDS })],
      [],
      DURING_THE_WINDOW,
    );
  }

  /** The replacement as it looks once it has been promoted. */
  function promoted(): Task {
    return frostTask({ id: 'task-frost-2', window_end: NEARER_NIGHT_ENDS });
  }

  it('names the tasks a pass is replacing, for the validator', () => {
    expect(supersededTasks(proposals()).map((one) => one.id)).toEqual(['task-frost']);
  });

  it('files the retirement once the replacement is out', () => {
    expect(cancellationsToFile(proposals(), [promoted()])).toEqual(proposals());
  });

  it('keeps the stale card where the replacement never landed', () => {
    // The gardener must never hold two cards about one night, and never fewer
    // than one. Filing this with nothing behind it takes the warning off their
    // screen on the night it matters.
    expect(cancellationsToFile(proposals(), [])).toEqual([]);
  });

  it('files a lost precondition whatever came out, because nothing replaces it', () => {
    const lost = revalidate([task()], [], [], DURING_THE_WINDOW);
    expect(cancellationsToFile(lost, [])).toEqual(lost);
  });
});
