import { describe, expect, it } from 'vitest';

import { noticeFor, type NoticeInput } from './notice';

/** A day where everything is as fresh as it should be. */
const FRESH: NoticeInput = {
  today: '2026-08-12',
  lastKnown: '2026-08-12',
  reachability: 'reachable',
  saveFailed: false,
  refusedJob: null,
  replan: null,
  away: null,
  offer: null,
  comingBack: null,
};

/** What the gardener had just added, which is the sentence's second slot. */
const ADDED_A_SPACE = { noun: 'space', count: 1 } as const;

/** A rebuild that moved two jobs the gardener had already seen, still unsaid. */
const REPLANNED_UNSAID = { saidOn: null, movedJobs: 2, added: ADDED_A_SPACE };

describe('what the app says when it could not check something', () => {
  it('says a refusal before anything else, because it is the only final one', () => {
    // A stale season, no signal and a failed save all change on their own. An
    // answer the lattice refused does not: the record says what it says, and
    // nothing the gardener can do here will move it.
    expect(
      noticeFor({
        ...FRESH,
        refusedJob: 'Water the tomato',
        saveFailed: true,
        reachability: 'unreachable',
      }),
    ).toEqual({ kind: 'refused', job: 'Water the tomato' });
  });

  it('says nothing at all when there is nothing to say', () => {
    expect(noticeFor(FRESH)).toBeNull();
  });

  it('puts the failed save first, because it is the only one that can be acted on', () => {
    expect(noticeFor({ ...FRESH, saveFailed: true, reachability: 'unreachable' })).toEqual({
      kind: 'failed',
    });
  });

  it('puts no signal above staleness, because it explains it', () => {
    expect(noticeFor({ ...FRESH, reachability: 'unreachable', lastKnown: '2026-08-10' })).toEqual({
      kind: 'offline',
      lastKnown: '2026-08-10',
    });
  });

  it('says staleness out loud rather than leaving it to be inferred', () => {
    expect(noticeFor({ ...FRESH, lastKnown: '2026-08-10' })).toEqual({
      kind: 'stale',
      lastKnown: '2026-08-10',
    });
  });

  it('says a garden it has never had weather for out loud, above both bands under it', () => {
    // A place the source publishes nothing for. Both bands under this one name
    // the day the app last knew something and there is no such day, so neither
    // can be said at all, which is why the design system gave the case a
    // sentence of its own on 30 August 2026 and why it is asked first here.
    expect(noticeFor({ ...FRESH, lastKnown: null })).toEqual({ kind: 'neverKnown' });
  });

  it('says it whether or not there is signal, because it is not about the network', () => {
    // No signal explains a stale forecast, and this garden has no forecast to be
    // stale. So the offline band still has no day to name and this one is drawn.
    expect(noticeFor({ ...FRESH, lastKnown: null, reachability: 'unreachable' })).toEqual({
      kind: 'neverKnown',
    });
  });

  it('says nothing while the network has not answered yet', () => {
    expect(noticeFor({ ...FRESH, reachability: 'unknown' })).toBeNull();
  });
});

describe('what the app says when a new space rebuilt the plan', () => {
  it('says what moved, on the first day it is seen', () => {
    expect(noticeFor({ ...FRESH, replan: REPLANNED_UNSAID })).toEqual({
      kind: 'replanned',
      movedJobs: 2,
      added: ADDED_A_SPACE,
    });
  });

  it('says it whichever day that is, because a rebuild is usually an evening', () => {
    // The gardener added a space at ten at night, went to bed without opening
    // the day again, and opened it at eight the next morning. Keying the line
    // to the day the rebuild happened lost it for exactly this gardener, which
    // is most of them.
    expect(
      noticeFor({
        ...FRESH,
        today: '2026-08-13',
        lastKnown: '2026-08-13',
        replan: REPLANNED_UNSAID,
      }),
    ).toEqual({ kind: 'replanned', movedJobs: 2, added: ADDED_A_SPACE });
  });

  it('goes on saying it for the rest of the day it was first said on', () => {
    expect(
      noticeFor({ ...FRESH, replan: { saidOn: FRESH.today, movedJobs: 2, added: ADDED_A_SPACE } }),
    ).toEqual({ kind: 'replanned', movedJobs: 2, added: ADDED_A_SPACE });
  });

  it('says nothing the morning after it was said, because by then the plan is the plan', () => {
    expect(
      noticeFor({ ...FRESH, replan: { saidOn: '2026-08-11', movedJobs: 2, added: ADDED_A_SPACE } }),
    ).toBeNull();
  });

  it('says nothing where a rebuild moved nothing', () => {
    // A plan rebuilt into exactly the shape it already had gives the gardener
    // nothing to be told, and saying so anyway would be the product narrating
    // its own arithmetic.
    expect(
      noticeFor({ ...FRESH, replan: { saidOn: null, movedJobs: 0, added: ADDED_A_SPACE } }),
    ).toBeNull();
  });

  it('is outranked by an answer the record refused and by a failed save', () => {
    expect(
      noticeFor({ ...FRESH, replan: REPLANNED_UNSAID, refusedJob: 'Water the tomato' }),
    ).toEqual({ kind: 'refused', job: 'Water the tomato' });
    expect(noticeFor({ ...FRESH, replan: REPLANNED_UNSAID, saveFailed: true })).toEqual({
      kind: 'failed',
    });
  });

  it('outranks no signal, because it is the one the gardener has never been told', () => {
    expect(noticeFor({ ...FRESH, replan: REPLANNED_UNSAID, reachability: 'unreachable' })).toEqual({
      kind: 'replanned',
      movedJobs: 2,
      added: ADDED_A_SPACE,
    });
  });
});

describe('what the app says about the gardener having been away', () => {
  /** An absence of eleven days with nothing to report about it. */
  const ELEVEN_DAYS = {
    kind: 'nothing_ended',
    place: { kind: 'garden' },
    days: 11,
  } as const;

  it('says it on the morning back', () => {
    expect(noticeFor({ ...FRESH, away: ELEVEN_DAYS })).toStrictEqual({
      kind: 'away',
      away: ELEVEN_DAYS,
    });
  });

  it('outranks the plan-moved line and both freshness bands', () => {
    // A gardener who has been away for a fortnight always has a stale forecast,
    // so ranking the absence under it would mean it was never drawn on the one
    // morning it exists for.
    const stale = { ...FRESH, lastKnown: '2026-07-30', away: ELEVEN_DAYS };
    expect(noticeFor(stale)?.kind).toBe('away');
    expect(noticeFor({ ...stale, reachability: 'unreachable' })?.kind).toBe('away');
    expect(noticeFor({ ...stale, replan: REPLANNED_UNSAID })?.kind).toBe('away');
  });

  it('is outranked by an answer the record refused and by a failed save', () => {
    // Both of those are about something the gardener has just done, and this is
    // about the fortnight before it.
    expect(noticeFor({ ...FRESH, away: ELEVEN_DAYS, refusedJob: 'Water the tomato' })).toEqual({
      kind: 'refused',
      job: 'Water the tomato',
    });
    expect(noticeFor({ ...FRESH, away: ELEVEN_DAYS, saveFailed: true })).toEqual({
      kind: 'failed',
    });
  });
});

describe('what the app says when it is offering to rest a bed', () => {
  /** A bed handed eleven jobs since the second of May and answered about none. */
  const BACK_BEDS = {
    spaceId: 'space-back',
    spaceName: 'Back beds',
    jobs: 11,
    since: '2026-05-02',
  } as const;

  it('says it on the morning it is owed', () => {
    expect(noticeFor({ ...FRESH, offer: BACK_BEDS })).toStrictEqual({
      kind: 'offer',
      offer: BACK_BEDS,
    });
  });

  it('outranks the plan-moved line and both freshness bands', () => {
    // The same argument the away band rests on, one rung further down: this is
    // said on one morning and then not again for another four whole weeks, so a
    // band that is said again tomorrow must not be able to take it.
    const stale = { ...FRESH, lastKnown: '2026-07-30', offer: BACK_BEDS };
    expect(noticeFor(stale)?.kind).toBe('offer');
    expect(noticeFor({ ...stale, reachability: 'unreachable' })?.kind).toBe('offer');
    expect(noticeFor({ ...stale, replan: REPLANNED_UNSAID })?.kind).toBe('offer');
  });

  it('is outranked by the morning back, by a refusal and by a failed save', () => {
    // A gardener who has been away for a fortnight has beds that have gone
    // quiet by arithmetic, so the welcome is the thing that morning is for.
    const away = { kind: 'nothing_ended', place: { kind: 'garden' }, days: 11 } as const;
    expect(noticeFor({ ...FRESH, offer: BACK_BEDS, away })?.kind).toBe('away');
    expect(noticeFor({ ...FRESH, offer: BACK_BEDS, refusedJob: 'Water the tomato' })?.kind).toBe(
      'refused',
    );
    expect(noticeFor({ ...FRESH, offer: BACK_BEDS, saveFailed: true })?.kind).toBe('failed');
  });
});

describe('what the app says about a bed it rested while the gardener was away', () => {
  /** The bed the product put down on the morning the gardener came back. */
  const BACK_BEDS = {
    spaceId: 'space-back',
    spaceName: 'Back beds',
    since: '2026-08-12',
  } as const;

  /** The offer, which sits one rung under this question. */
  const OFFERED = {
    spaceId: 'space-porch',
    spaceName: 'Porch pots',
    jobs: 11,
    since: '2026-05-02',
  } as const;

  it('asks it as soon as there is a bed to ask about', () => {
    expect(noticeFor({ ...FRESH, comingBack: BACK_BEDS })).toStrictEqual({
      kind: 'comingBack',
      comingBack: BACK_BEDS,
    });
  });

  it('outranks the offer, the plan-moved line and both freshness bands', () => {
    // This one stands until it is answered rather than expiring, so it can
    // afford to give up a morning to the welcome above it. Every band under it
    // is said on one morning and then spent, so none of them may take it.
    const stale = { ...FRESH, lastKnown: '2026-07-30', comingBack: BACK_BEDS };
    expect(noticeFor({ ...stale, offer: OFFERED })?.kind).toBe('comingBack');
    expect(noticeFor({ ...stale, reachability: 'unreachable' })?.kind).toBe('comingBack');
    expect(noticeFor({ ...stale, replan: REPLANNED_UNSAID })?.kind).toBe('comingBack');
  });

  it('is outranked by the morning back, by a refusal and by a failed save', () => {
    // The welcome is what that one morning is for, and it is gone by tomorrow;
    // this question is still there when it goes.
    const away = { kind: 'nothing_ended', place: { kind: 'garden' }, days: 11 } as const;
    expect(noticeFor({ ...FRESH, comingBack: BACK_BEDS, away })?.kind).toBe('away');
    expect(
      noticeFor({ ...FRESH, comingBack: BACK_BEDS, refusedJob: 'Water the tomato' })?.kind,
    ).toBe('refused');
    expect(noticeFor({ ...FRESH, comingBack: BACK_BEDS, saveFailed: true })?.kind).toBe('failed');
  });
});
