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

  it('says nothing where no forecast has ever reached the phone, and that is open', () => {
    // A place the source publishes nothing for. Both weather bands name the day
    // the app last knew something and there is no such day, so the design system
    // has no sentence for this and none is invented here. Held as a test rather
    // than left implicit, so that the day it is answered this fails and is
    // rewritten instead of being missed.
    expect(noticeFor({ ...FRESH, lastKnown: null })).toBeNull();
    expect(noticeFor({ ...FRESH, lastKnown: null, reachability: 'unreachable' })).toBeNull();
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
