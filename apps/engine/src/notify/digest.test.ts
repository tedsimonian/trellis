import { NOTIFICATION_POLICY, type UnitPreferences } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { task } from '../pipeline/fixtures.test-helper.js';
import { composeDigest } from './digest.js';

/**
 * The daily message, which is the whole scheduled notification surface.
 *
 * The gate is what these hold: which jobs count as work, which single one gets
 * named, and what a morning with nothing on it says instead. None of it needs a
 * database, a handset or seven o'clock anywhere.
 */

/** The gardener's own zone, for the weekday a quiet day names. */
const ZONE = 'America/Chicago';

/**
 * The scale these fixtures are read in, which most of them do not turn on.
 *
 * `the-units-a-gardener-chose.test.ts` is where the scale is held over the real
 * account columns. Every fixture in the first block below carries this one, so
 * nothing there depends on which; the last block is the exception and states
 * both, because a message written again from the task's own figures is the
 * whole reason `DigestInput` carries units at all.
 */
const METRIC: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** The gardener who reads inches, which no curated figure is stored in. */
const IMPERIAL: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/** Inside the fixture's window, so the fixture is open work rather than scheduled. */
const DURING_THE_WINDOW = new Date('2027-04-16T12:00:00Z');

/** Before it opens, so the same fixture is something still to come. */
const BEFORE_THE_WINDOW = new Date('2027-04-10T12:00:00Z');

describe('composeDigest', () => {
  it('names the one job on a day with work', () => {
    const digest = composeDigest({
      tasks: [task()],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.channel).toBe('digest.active');
    expect(digest.title).toBe('Water the tomatoes');
    expect(digest.body).toBe('Nothing has fallen for four days.');
  });

  it('leads back to the space the job is in, and never to the job', () => {
    const digest = composeDigest({
      tasks: [task()],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.gardenSpaceId).toBe(task().garden_space_id);
  });

  it('names the one with the nearer end when two need doing', () => {
    const sooner = task({
      id: 'task-sooner',
      headline: 'Thin the radishes',
      window_end: new Date('2027-04-17T00:00:00Z'),
    });
    const digest = composeDigest({
      tasks: [task(), sooner],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.title).toBe('Thin the radishes');
  });

  it('names the same job whichever order the tasks arrive in', () => {
    const tied = task({ id: 'task-2', headline: 'Cover the basil' });
    const forwards = composeDigest({
      tasks: [task(), tied],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    const backwards = composeDigest({
      tasks: [tied, task()],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(forwards.title).toBe(backwards.title);
  });

  it('breaks a tied window on urgency before identity', () => {
    const moreUrgent = task({ id: 'task-z', headline: 'Cover the basil', urgency: 4 });
    const digest = composeDigest({
      tasks: [task(), moreUrgent],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.title).toBe('Cover the basil');
  });

  it('counts nothing below the digest urgency floor as work', () => {
    // One below the floor, which is where a greenhouse condition statement sits.
    const quiet = task({ urgency: 2 });
    expect(NOTIFICATION_POLICY.minimumDigestUrgency).toBe(3);
    const digest = composeDigest({
      tasks: [quiet],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.channel).toBe('digest.quiet');
  });

  it('counts a job whose window has not opened yet as work still to come', () => {
    const digest = composeDigest({
      tasks: [task()],
      at: BEFORE_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.channel).toBe('digest.quiet');
    expect(digest.title).toBe('Nothing to do today');
    expect(digest.body).toBe('The next thing is on Tuesday.');
  });

  it('carries an overdue job in the same message rather than a nag of its own', () => {
    const afterTheWindow = new Date('2027-04-25T12:00:00Z');
    const digest = composeDigest({
      tasks: [task()],
      at: afterTheWindow,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.channel).toBe('digest.active');
    expect(digest.title).toBe('Water the tomatoes');
  });

  it('still speaks on a morning with nothing at all', () => {
    const digest = composeDigest({
      tasks: [],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.channel).toBe('digest.quiet');
    expect(digest.title).toBe('Nothing to do today');
    expect(digest.body).toBeNull();
  });

  it('says nothing about a job further out than the week it is describing', () => {
    const farOff = task({
      window_start: new Date('2027-06-01T00:00:00Z'),
      window_end: new Date('2027-06-08T00:00:00Z'),
    });
    const digest = composeDigest({
      tasks: [farOff],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.body).toBeNull();
  });

  it('drops the reason rather than sending one that will be cut', () => {
    // Both halves survive truncation independently, so a card body that will not
    // fit beside its own headline goes rather than arriving without its tail.
    const wordy = task({
      card_body:
        'Nothing has fallen for four days and the top of the soil is dry, so water at the base until it is damp.',
    });
    const digest = composeDigest({
      tasks: [wordy],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.title).toBe('Water the tomatoes');
    expect(digest.body).toBeNull();
  });

  it('claims no task, so tomorrow can name the same one', () => {
    const digest = composeDigest({
      tasks: [task()],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    expect(digest.taskIds).toEqual([]);
  });

  it('reads the weekday off the gardener own clock', () => {
    // Half past six in the evening in Chicago is already the next day in Seoul,
    // and the message is about the gardener's day rather than about UTC.
    const opensLateOnMonday = task({
      window_start: new Date('2027-04-13T02:00:00Z'),
      window_end: new Date('2027-04-20T00:00:00Z'),
    });
    const chicago = composeDigest({
      tasks: [opensLateOnMonday],
      at: BEFORE_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });
    const seoul = composeDigest({
      tasks: [opensLateOnMonday],
      at: BEFORE_THE_WINDOW,
      timeZone: 'Asia/Seoul',
      units: METRIC,
    });
    expect(chicago.body).toBe('The next thing is on Monday.');
    expect(seoul.body).toBe('The next thing is on Tuesday.');
  });
});

describe('the message the daily digest sends', () => {
  /**
   * One stage question, with the figures its sentences were written from.
   *
   * `observe.confirm` is the family this is provable on, and the reason is the
   * cap rather than the family: `notificationMaxChars` covers a title and a body
   * together, and the six stage questions are the only cards in the catalogue
   * whose two lines fit inside it, because their body is the curated prompt and
   * nothing else. So they are what a daily message really sends.
   *
   * The prompt carries its figure as `{{2.5 cm}}`, which is how every curated
   * field in `data/crops` states one, and `writtenSlots` renders it through the
   * same conversion layer a declared measurement slot goes through. Fifteen
   * curated records write a prompt or a cue that way today.
   *
   * The stored copy is deliberately not what the catalogue writes for those
   * figures now: an older wording of the headline, and the figure in the scale
   * that was in force the morning the card was promoted. That is what a released
   * row looks like, and nothing can rewrite one.
   */
  function stageQuestion() {
    return task({
      template_id: 'observe.confirm.germinated',
      slot_values: {
        plant_name: 'radish',
        container_label: 'one raised bed',
        observation: 'Is the shoulder about {{2.5 cm}} across?',
      },
      headline: 'Go and look for the first radish shoots',
      card_body: 'Is the shoulder about 2.5 cm across?',
      diary_headline: null,
      diary_note: null,
    });
  }

  it('names the job in the words the catalogue writes now, not the ones it was promoted with', () => {
    const digest = composeDigest({
      tasks: [stageQuestion()],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });

    expect(stageQuestion().headline).toBe('Go and look for the first radish shoots');
    expect(digest.title).toBe('Look for the first radish shoots');
  });

  it('states the figure in the scale the account holds, for a gardener who reads inches', () => {
    // The defect this closes. The daily message sends the card body, that body
    // can carry a curated figure, and the gardener answers the You tab's two
    // unit rows whenever they like. Read off the stored sentence it says
    // whatever was in force the morning the card was promoted.
    const digest = composeDigest({
      tasks: [stageQuestion()],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: IMPERIAL,
    });

    expect(digest.body).toBe('Is the shoulder about 1 in across?');
  });

  it('states the same figure in centimetres for a gardener who reads centimetres', () => {
    const digest = composeDigest({
      tasks: [stageQuestion()],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
      units: METRIC,
    });

    expect(digest.body).toBe('Is the shoulder about 2.5 cm across?');
  });
});
