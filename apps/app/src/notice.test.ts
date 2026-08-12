import { describe, expect, it } from 'vitest';

import { noticeFor, type NoticeInput } from './notice';

/** A day where everything is as fresh as it should be. */
const FRESH: NoticeInput = {
  today: '2026-08-12',
  lastKnown: '2026-08-12',
  reachability: 'reachable',
  saveFailed: false,
  refusedJob: null,
};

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

  it('says nothing while the network has not answered yet', () => {
    expect(noticeFor({ ...FRESH, reachability: 'unknown' })).toBeNull();
  });
});
