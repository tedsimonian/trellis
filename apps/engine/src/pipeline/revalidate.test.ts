import type { Task, TaskCandidate } from '@trellis/domain';
import type { HeldCandidate } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { answeredForecast, candidate, space, task } from './fixtures.test-helper.js';
import { cancellationsToFile, revalidate, supersededTasks } from './revalidate.js';

/**
 * Window revalidation, which is the pass asking each open task whether today's
 * generator would still propose it.
 */

/** Inside both fixtures' windows, so a test decides what closes and what does not. */
const DURING_THE_WINDOW = new Date('2027-04-16T00:00:00Z');

/**
 * A forecast answering for every night the fixtures below name.
 *
 * Answered throughout and reaching past the furthest of them, because a card
 * whose own night the pass has no answer about is kept rather than judged, and
 * every claim in this file is about one of the other judgements.
 * `a-cancellation-says-why-this-card-went.test.ts` is where the silence itself
 * is driven through the pass.
 */
const WEATHER = answeredForecast('2027-04-14', 21);

/** The garden's own day at that instant, which is what a spent night is read against. */
const TODAY = '2027-04-16';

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

/** What a rule writes for the log, which is free to name whatever it read. */
const LOG_SENTENCE = 'the 44.98_-93.26 cell shows rain inside the window on 2027-04-17';

/** What the same rule wrote for the gardener, which names none of that. */
const GARDENER_SENTENCE = 'rain is forecast inside the window';

/** What the book says where no rule wrote the gardener a sentence. */
const UNSTATED_REASON = 'the weather that justified it has changed';

/**
 * One watering hold, carrying both halves.
 *
 * The watering rule looks at the garden as it stands rather than walking the
 * forecast day by day, so its hold is about the job and about no one day. That
 * is the rank a card takes its sentence from where no hold names the card's own
 * day.
 */
function rainHold(): HeldCandidate {
  return {
    family: 'water.outdoor',
    crop_slug: 'cherry-tomato',
    planting_id: 'planting-1',
    reason: LOG_SENTENCE,
    said: GARDENER_SENTENCE,
    // Revalidation never reads the closed vocabulary, which is a fact for a
    // phone rather than for a cancellation.
    note: null,
    about_day: null,
  };
}

describe('revalidate', () => {
  it('leaves a task today generator still proposes', () => {
    expect(
      revalidate(space(), [task()], [candidate()], [], WEATHER, DURING_THE_WINDOW, TODAY),
    ).toEqual([]);
  });

  it('cancels a weather-dependent task the generator no longer proposes', () => {
    const cancelled = revalidate(space(), [task()], [], [], WEATHER, DURING_THE_WINDOW, TODAY);
    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.task.id).toBe('task-1');
  });

  it('files the generator own words for the event log', () => {
    const cancelled = revalidate(
      space(),
      [task()],
      [],
      [rainHold()],
      WEATHER,
      DURING_THE_WINDOW,
      TODAY,
    );
    expect(cancelled[0]?.detail).toBe(LOG_SENTENCE);
  });

  it('tells the gardener the rule own sentence and never the log one', () => {
    const cancelled = revalidate(
      space(),
      [task()],
      [],
      [rainHold()],
      WEATHER,
      DURING_THE_WINDOW,
      TODAY,
    );
    expect(cancelled[0]?.said).toBe(GARDENER_SENTENCE);
  });

  it('says what the product already publishes where the rule wrote nothing to say', () => {
    // The ordinary case: a hold is a sentence for a log, so unless a rule wrote
    // words of its own for a gardener the book gets the product's own line
    // rather than a terminal's.
    const held = [{ ...rainHold(), said: null }];
    const cancelled = revalidate(space(), [task()], [], held, WEATHER, DURING_THE_WINDOW, TODAY);
    expect(cancelled[0]?.said).toBe(UNSTATED_REASON);
    expect(cancelled[0]?.detail).toBe(LOG_SENTENCE);
  });

  it('says something true when the generator held without a reason of its own', () => {
    const cancelled = revalidate(space(), [task()], [], [], WEATHER, DURING_THE_WINDOW, TODAY);
    expect(cancelled[0]?.said).toBe(UNSTATED_REASON);
    expect(cancelled[0]?.detail).toBe(UNSTATED_REASON);
  });

  it('never cancels a weather-independent task', () => {
    // A sowing job is not invalidated by weather, so a generator that does not
    // propose it today says nothing about whether it still holds.
    const sowing = task({
      template_id: 'sow.direct.open_window',
      weather_dependent: false,
    });
    expect(revalidate(space(), [sowing], [], [], WEATHER, DURING_THE_WINDOW, TODAY)).toEqual([]);
  });

  it('leaves a task whose window has already closed to the expiry sweep', () => {
    const after = new Date('2027-04-21T00:00:00Z');
    expect(revalidate(space(), [task()], [], [], WEATHER, after, '2027-04-21')).toEqual([]);
  });

  it('matches on the job subject as well as on the template', () => {
    // `isTheSameJob`, which is the call the duplicate rule makes. A watering job
    // is about the crop in the container, so the radish beside the tomato in the
    // one bed is a different job and this one really has lost its weather.
    const elsewhere = candidate({ planting_id: 'planting-2' });
    const cancelled = revalidate(
      space(),
      [task()],
      [elsewhere],
      [],
      WEATHER,
      DURING_THE_WINDOW,
      TODAY,
    );
    expect(cancelled).toHaveLength(1);
  });

  it('files a cancellation as a precondition that stopped holding', () => {
    const cancelled = revalidate(space(), [task()], [], [], WEATHER, DURING_THE_WINDOW, TODAY);
    expect(cancelled[0]?.statusReason).toBe('precondition_false');
  });

  it('retires a frost card whose night moved under it', () => {
    // A frost window closes on the frosty night, so one card spans every night
    // of a warning and cannot be reworded. Left alone, `rejectForDuplicate`
    // refuses every later candidate and the card names Friday on the night the
    // plants are killed.
    const nearer = frostCandidate({ window_end: new Date('2027-04-18T00:00:00Z') });
    const cancelled = revalidate(
      space(),
      [frostTask()],
      [nearer],
      [],
      WEATHER,
      DURING_THE_WINDOW,
      TODAY,
    );

    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.statusReason).toBe('superseded_by_new_task');
    expect(cancelled[0]?.detail).toBe('the forecast moved, so a newer warning names the night');
  });

  it('retires a frost card whose band hardened under it', () => {
    const harder = frostCandidate({ urgency: 5 });
    const cancelled = revalidate(
      space(),
      [frostTask()],
      [harder],
      [],
      WEATHER,
      DURING_THE_WINDOW,
      TODAY,
    );

    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.statusReason).toBe('superseded_by_new_task');
  });

  it('leaves a frost card today would say exactly what it says', () => {
    // A pass that changes nothing raises nothing, which is what keeps the
    // gardener from reading one warning restated every morning of a cold snap.
    expect(
      revalidate(space(), [frostTask()], [frostCandidate()], [], WEATHER, DURING_THE_WINDOW, TODAY),
    ).toEqual([]);
  });

  it('replaces rather than cancels a frost card whose plant moved inside one bed', () => {
    // A frost card is about the container, and it names the least frost-tolerant
    // plant in it read at the stage that plant is standing on, so it moves to
    // the plant beside it as stages advance. Keyed on the planting, the pass read
    // that as a job that had lost its weather: it cancelled the card with
    // `precondition_false` and filed a diary entry saying the work was cancelled
    // in the same pass that promoted a live warning about the same bed.
    const neighbour = frostCandidate({
      planting_id: 'planting-2',
      window_end: new Date('2027-04-18T00:00:00Z'),
    });
    const cancelled = revalidate(
      space(),
      [frostTask()],
      [neighbour],
      [],
      WEATHER,
      DURING_THE_WINDOW,
      TODAY,
    );

    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.statusReason).toBe('superseded_by_new_task');
  });

  it('cancels a frost card whose bed today proposes nothing for', () => {
    // The other bed's card says nothing about this one, so this one really has
    // lost its weather and the diary is right to say the work was cancelled.
    const otherBed = frostCandidate({ planting_id: 'planting-3' });
    const cancelled = revalidate(
      space(),
      [frostTask()],
      [otherBed],
      [],
      WEATHER,
      DURING_THE_WINDOW,
      TODAY,
    );

    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.statusReason).toBe('precondition_false');
  });

  it('never supersedes an ordinary job whose window moved', () => {
    // Whether a job of any other family should be reissued when its own figures
    // move is a separate question, and the duplicate rule still answers it.
    const moved = candidate({ window_end: new Date('2027-04-19T00:00:00Z') });
    expect(revalidate(space(), [task()], [moved], [], WEATHER, DURING_THE_WINDOW, TODAY)).toEqual(
      [],
    );
  });
});

describe('cancellationsToFile', () => {
  /** The night the replacement names, one closer than the card already open. */
  const NEARER_NIGHT_ENDS = new Date('2027-04-18T00:00:00Z');

  /** A pass that has decided to retire the open frost card. */
  function proposals(): ReturnType<typeof revalidate> {
    return revalidate(
      space(),
      [frostTask()],
      [frostCandidate({ window_end: NEARER_NIGHT_ENDS })],
      [],
      WEATHER,
      DURING_THE_WINDOW,
      TODAY,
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
    expect(cancellationsToFile(space(), proposals(), [promoted()])).toEqual(proposals());
  });

  it('keeps the stale card where the replacement never landed', () => {
    // The gardener must never hold two cards about one night, and never fewer
    // than one. Filing this with nothing behind it takes the warning off their
    // screen on the night it matters.
    expect(cancellationsToFile(space(), proposals(), [])).toEqual([]);
  });

  it('files a lost precondition whatever came out, because nothing replaces it', () => {
    const lost = revalidate(space(), [task()], [], [], WEATHER, DURING_THE_WINDOW, TODAY);
    expect(cancellationsToFile(space(), lost, [])).toEqual(lost);
  });
});

/**
 * Milliseconds in one hour, for placing a pass instant at a stated UTC offset.
 */
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;

/**
 * The offsets a garden's own morning is read at.
 *
 * Chosen to bracket the boundary rather than to sample it. UTC+5 is where five
 * in the garden's morning lands exactly on the UTC midnight a frost window ends
 * at, and it is the westernmost offset that was wrong, because the instant
 * comparison counts a window ending exactly now as still open. Minus eight and
 * minus seven are the western end of the inhabited range and were always right,
 * plus nine is the captain's own, and plus fourteen is the furthest any garden
 * can be.
 */
const OFFSETS_HOURS = [-8, -7, 0, 5, 9, 14] as const;

/** The garden's own day the pass runs on. */
const THE_MORNING_AFTER = '2027-04-21';

/** Five in the garden's own morning, which is when the daily cron plans it. */
function morningPassAt(day: string, offsetHours: number): Date {
  return new Date(Date.parse(`${day}T05:00:00Z`) - offsetHours * MILLISECONDS_PER_HOUR);
}

/**
 * The UTC end of the night before the pass, which is that card's window end.
 *
 * The midnight that opens `THE_MORNING_AFTER`, so at every offset east of UTC+5
 * the pass instant is still inside the window and at every offset west of it the
 * instant is already past it. That is the whole of the asymmetry this sweep
 * exists to close, and it is why the figure is the pass day's own midnight
 * rather than the other fixtures' night.
 */
const LAST_NIGHT_ENDS = new Date('2027-04-21T00:00:00Z');

/** Last night's frost card, whose night is the day before the pass. */
function spentFrostTask(): Task {
  return frostTask({ id: 'task-frost-last-night', window_end: LAST_NIGHT_ENDS });
}

describe('a frost card whose night has already gone', () => {
  for (const offsetHours of OFFSETS_HOURS) {
    const at = morningPassAt(THE_MORNING_AFTER, offsetHours);

    it(`is not retired in favour of the next frost at UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`, () => {
      // The gardener was warned about last night and may have covered the
      // plants. Retiring the card takes the record of that away, and takes the
      // confirmation question that would have asked about it with the card.
      const nextFrost = frostCandidate({ window_end: new Date('2027-04-24T00:00:00Z') });

      expect(
        revalidate(space(), [spentFrostTask()], [nextFrost], [], WEATHER, at, THE_MORNING_AFTER),
      ).toEqual([]);
    });

    it(`is not cancelled as a precondition that stopped holding at UTC${offsetHours >= 0 ? '+' : ''}${String(offsetHours)}`, () => {
      // The other retirement, and the one that fires when no further frost is
      // coming. Last night's frost is not a precondition today's forecast can
      // falsify: it happened. The expiry sweep is what closes this card, once
      // the confirmation has had its opportunity.
      expect(
        revalidate(space(), [spentFrostTask()], [], [], WEATHER, at, THE_MORNING_AFTER),
      ).toEqual([]);
    });
  }

  it('still retires a card whose night is the day the pass is running on', () => {
    // The guard is about a night that has gone, not about frost cards in
    // general. On the frosty day itself the card is live, its band can still
    // harden under it, and a supersession is the correction that carries that.
    const onTheNight = frostTask({ window_end: new Date('2027-04-22T00:00:00Z') });
    const harder = frostCandidate({ urgency: 5, window_end: new Date('2027-04-22T00:00:00Z') });
    const at = morningPassAt('2027-04-21', 9);

    const cancelled = revalidate(space(), [onTheNight], [harder], [], WEATHER, at, '2027-04-21');

    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]?.statusReason).toBe('superseded_by_new_task');
  });
});
