import { describe, expect, it } from 'vitest';

import { DAILY_PASS_LOCAL_HOUR, spacesDueAt, type DueSpace } from './due.js';

/**
 * The timezone bucket, which is what turns one hourly cron into one pass per
 * garden per day.
 */

const MINNEAPOLIS: DueSpace = { id: 'space-mn', timeZone: 'America/Chicago' };
const SEOUL: DueSpace = { id: 'space-kr', timeZone: 'Asia/Seoul' };
const LONDON: DueSpace = { id: 'space-uk', timeZone: 'Europe/London' };

const GARDENS = [MINNEAPOLIS, SEOUL, LONDON];

describe('spacesDueAt', () => {
  it('picks the gardens whose own morning it is', () => {
    // Ten in the morning UTC is five in the morning in Minneapolis on daylight time.
    const due = spacesDueAt(GARDENS, new Date('2027-04-15T10:00:00Z'), DAILY_PASS_LOCAL_HOUR);
    expect(due.map((space) => space.id)).toEqual(['space-mn']);
  });

  it('picks a different bucket an hour later', () => {
    // Five in the morning UTC is five in the morning in London on summer time,
    // minus one: British Summer Time makes it six, so four UTC is the hour.
    const due = spacesDueAt(GARDENS, new Date('2027-04-15T04:00:00Z'), DAILY_PASS_LOCAL_HOUR);
    expect(due.map((space) => space.id)).toEqual(['space-uk']);
  });

  it('picks the far side of the date line on its own morning', () => {
    // Five in the morning in Seoul is eight in the evening UTC the day before.
    const due = spacesDueAt(GARDENS, new Date('2027-04-14T20:00:00Z'), DAILY_PASS_LOCAL_HOUR);
    expect(due.map((space) => space.id)).toEqual(['space-kr']);
  });

  it('picks nothing at an hour that is nobody morning', () => {
    expect(spacesDueAt(GARDENS, new Date('2027-04-15T12:00:00Z'), DAILY_PASS_LOCAL_HOUR)).toEqual(
      [],
    );
  });

  it('gives every garden exactly one pass over a whole day', () => {
    const passes = new Map(GARDENS.map((space) => [space.id, 0]));
    for (let hour = 0; hour < 24; hour += 1) {
      const at = new Date(Date.UTC(2027, 3, 15, hour));
      for (const space of spacesDueAt(GARDENS, at, DAILY_PASS_LOCAL_HOUR)) {
        passes.set(space.id, (passes.get(space.id) ?? 0) + 1);
      }
    }
    expect([...passes.values()]).toEqual([1, 1, 1]);
  });
});
