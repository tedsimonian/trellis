import { describe, expect, it } from 'vitest';

import { SEEDED_SEASON, type WireReplanAdded } from '../generated/seeded-season';
import { storedSeasonFrom, withPlanMovedSaid } from './season';

/**
 * The one value behind the plan-moved line, and the one way it moves.
 *
 * `scenario-add-space.html` states the rule on 17 August 2026, taking it from
 * the band `foundations-dark-theme.html` already publishes: the line is drawn
 * while the stored date is today, the date is written the first time it is
 * drawn and is never rewritten, and a rebuild that has been reported cannot
 * report itself again.
 *
 * `notice.test.ts` holds the reading half of that, which is when the line is
 * drawn. This is the writing half: what goes down, when nothing does, and what
 * an account written before the value existed lifts to.
 */

/** What the gardener had just added, which is the sentence's second slot. */
const ADDED_A_SPACE: WireReplanAdded = { noun: 'space', count: 1 };

/** The evening the gardener added the bed, and the morning they next opened the day. */
const THE_EVENING = '2026-08-18';
const THE_MORNING = '2026-08-19';
const THE_MORNING_AFTER = '2026-08-20';

/** The season as the rebuild left it: three jobs moved and nobody told yet. */
const UNSAID = {
  ...SEEDED_SEASON,
  replan: { saidOn: null, movedJobs: 3, added: ADDED_A_SPACE },
};

describe('writing down that the plan-moved line has been said', () => {
  it('writes the day the line was drawn, which is not the day of the rebuild', () => {
    expect(withPlanMovedSaid(UNSAID, THE_MORNING).replan?.saidOn).toBe(THE_MORNING);
  });

  it('never rewrites it, so a rebuild reported once cannot report itself again', () => {
    const said = withPlanMovedSaid(UNSAID, THE_MORNING);

    // The same object and not an equal one. That is what stops the write that
    // follows a change from firing on a change that did not happen, and it is
    // the whole of "cannot report itself again": there is no clearing step and
    // nothing to clear.
    expect(withPlanMovedSaid(said, THE_MORNING_AFTER)).toBe(said);
  });

  it('hands back the very same season where no plan was ever rebuilt', () => {
    expect(withPlanMovedSaid(SEEDED_SEASON, THE_MORNING)).toBe(SEEDED_SEASON);
  });

  it('leaves everything else about the season alone', () => {
    const after = withPlanMovedSaid(UNSAID, THE_MORNING);

    expect(after.replan?.movedJobs).toBe(3);
    expect(after.replan?.added).toStrictEqual(ADDED_A_SPACE);
    expect(after.days).toBe(UNSAID.days);
    expect(after.spaces).toBe(UNSAID.spaces);
    expect(after.forecast).toBe(UNSAID.forecast);
  });
});

describe('a rebuild stored before the line had a life of its own', () => {
  it('reads as said on the day the rebuild happened', () => {
    // Under that build the line was drawn on that day and on no other, so this
    // is what the gardener could have seen rather than a default filling a gap.
    // Lifting to never said instead would have a rebuild from three weeks ago
    // announce itself the next morning.
    const lifted = storedSeasonFrom({
      ...SEEDED_SEASON,
      replan: { on: THE_EVENING, movedJobs: 3, added: ADDED_A_SPACE },
    });

    expect(lifted.replan?.saidOn).toBe(THE_EVENING);
    expect(lifted.replan?.movedJobs).toBe(3);
  });

  it('keeps the day already written where the account carries one', () => {
    const lifted = storedSeasonFrom(UNSAID);

    expect(lifted.replan?.saidOn).toBeNull();
  });

  it('carries no day the rebuild happened on afterwards, because nothing reads one', () => {
    const lifted = storedSeasonFrom({
      ...SEEDED_SEASON,
      replan: { on: THE_EVENING, movedJobs: 3, added: ADDED_A_SPACE },
    });

    // The lift rewrites the account rather than adding to it. A stored season is
    // written back whole, so a field left on it would outlive every reader it
    // ever had.
    expect(lifted.replan).toStrictEqual({
      saidOn: THE_EVENING,
      movedJobs: 3,
      added: ADDED_A_SPACE,
    });
  });
});
