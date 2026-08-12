import { NOTIFICATION_POLICY } from '@trellis/domain';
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

/** Inside the fixture's window, so the fixture is open work rather than scheduled. */
const DURING_THE_WINDOW = new Date('2027-04-16T12:00:00Z');

/** Before it opens, so the same fixture is something still to come. */
const BEFORE_THE_WINDOW = new Date('2027-04-10T12:00:00Z');

describe('composeDigest', () => {
  it('names the one job on a day with work', () => {
    const digest = composeDigest({ tasks: [task()], at: DURING_THE_WINDOW, timeZone: ZONE });
    expect(digest.channel).toBe('digest.active');
    expect(digest.title).toBe('Water the tomatoes');
    expect(digest.body).toBe('Nothing has fallen for four days.');
  });

  it('leads back to the space the job is in, and never to the job', () => {
    const digest = composeDigest({ tasks: [task()], at: DURING_THE_WINDOW, timeZone: ZONE });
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
    });
    expect(digest.title).toBe('Thin the radishes');
  });

  it('names the same job whichever order the tasks arrive in', () => {
    const tied = task({ id: 'task-2', headline: 'Cover the basil' });
    const forwards = composeDigest({
      tasks: [task(), tied],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
    });
    const backwards = composeDigest({
      tasks: [tied, task()],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
    });
    expect(forwards.title).toBe(backwards.title);
  });

  it('breaks a tied window on urgency before identity', () => {
    const moreUrgent = task({ id: 'task-z', headline: 'Cover the basil', urgency: 4 });
    const digest = composeDigest({
      tasks: [task(), moreUrgent],
      at: DURING_THE_WINDOW,
      timeZone: ZONE,
    });
    expect(digest.title).toBe('Cover the basil');
  });

  it('counts nothing below the digest urgency floor as work', () => {
    // One below the floor, which is where a greenhouse condition statement sits.
    const quiet = task({ urgency: 2 });
    expect(NOTIFICATION_POLICY.minimumDigestUrgency).toBe(3);
    const digest = composeDigest({ tasks: [quiet], at: DURING_THE_WINDOW, timeZone: ZONE });
    expect(digest.channel).toBe('digest.quiet');
  });

  it('counts a job whose window has not opened yet as work still to come', () => {
    const digest = composeDigest({ tasks: [task()], at: BEFORE_THE_WINDOW, timeZone: ZONE });
    expect(digest.channel).toBe('digest.quiet');
    expect(digest.title).toBe('Nothing to do today');
    expect(digest.body).toBe('The next thing is on Tuesday.');
  });

  it('carries an overdue job in the same message rather than a nag of its own', () => {
    const afterTheWindow = new Date('2027-04-25T12:00:00Z');
    const digest = composeDigest({ tasks: [task()], at: afterTheWindow, timeZone: ZONE });
    expect(digest.channel).toBe('digest.active');
    expect(digest.title).toBe('Water the tomatoes');
  });

  it('still speaks on a morning with nothing at all', () => {
    const digest = composeDigest({ tasks: [], at: DURING_THE_WINDOW, timeZone: ZONE });
    expect(digest.channel).toBe('digest.quiet');
    expect(digest.title).toBe('Nothing to do today');
    expect(digest.body).toBeNull();
  });

  it('says nothing about a job further out than the week it is describing', () => {
    const farOff = task({
      window_start: new Date('2027-06-01T00:00:00Z'),
      window_end: new Date('2027-06-08T00:00:00Z'),
    });
    const digest = composeDigest({ tasks: [farOff], at: DURING_THE_WINDOW, timeZone: ZONE });
    expect(digest.body).toBeNull();
  });

  it('drops the reason rather than sending one that will be cut', () => {
    // Both halves survive truncation independently, so a card body that will not
    // fit beside its own headline goes rather than arriving without its tail.
    const wordy = task({
      card_body:
        'Nothing has fallen for four days and the top of the soil is dry, so water at the base until it is damp.',
    });
    const digest = composeDigest({ tasks: [wordy], at: DURING_THE_WINDOW, timeZone: ZONE });
    expect(digest.title).toBe('Water the tomatoes');
    expect(digest.body).toBeNull();
  });

  it('claims no task, so tomorrow can name the same one', () => {
    const digest = composeDigest({ tasks: [task()], at: DURING_THE_WINDOW, timeZone: ZONE });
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
    });
    const seoul = composeDigest({
      tasks: [opensLateOnMonday],
      at: BEFORE_THE_WINDOW,
      timeZone: 'Asia/Seoul',
    });
    expect(chicago.body).toBe('The next thing is on Monday.');
    expect(seoul.body).toBe('The next thing is on Tuesday.');
  });
});
