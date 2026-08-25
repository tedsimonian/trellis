import type { Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { recordSupersessions, type Resolution } from './simulate.js';

/**
 * What the ledger says a card a fresher one replaced is.
 *
 * `supersededFrostTasks` in `packages/task-engine` is the judgement and this
 * proves none of it. What it proves is the half this tool owns: the run hears
 * the judgement, the retired card stops standing, and it is counted as neither
 * of the two outcomes it is not.
 *
 * It does not go through `simulateSeason`, and that is a property of a
 * recording rather than a gap. A supersession fires when the night or the band
 * a frost card names moves between two passes; a recording holds one fixed row
 * per date, and the night the generator picks is the earliest protective one in
 * the slice, which can only move forward as nights are used up, by which day
 * `frostNightHasGone` has already taken the card out of what may be replaced.
 * So the whole of it is unreachable from a walk over committed weather, which
 * is why every recording in this repository measures nought supersessions.
 * `tools/simulate-season/README.md` carries the reasoning in full.
 */

/** The day the pass ran, which is the day a retirement is dated. */
const TODAY = '2027-05-04';

/** The day the stale card went out, four days before the pass that replaced it. */
const RELEASED_ON = '2027-04-30';

/** A task carrying only what the ledger reads off one. */
function task(id: string): Task {
  return {
    id,
    garden_space_id: 'space',
    planting_id: 'planting',
    subject_task_id: null,
    candidate_id: id,
    template_id: 'frost.protect.cover',
    slot_values: {},
    crop_version: null,
    headline: 'headline',
    card_body: 'body',
    instructions: 'instructions',
    diary_headline: 'diary headline',
    diary_note: 'diary note',
    success_criterion: 'criterion',
    urgency: 5,
    weather_dependent: true,
    window_start: new Date(`${RELEASED_ON}T00:00:00Z`),
    window_end: new Date(`${TODAY}T00:00:00Z`),
    status: 'pending',
    created_at: new Date(`${RELEASED_ON}T00:00:00Z`),
  };
}

/** One ledger row, standing open unless the caller says otherwise. */
function resolution(id: string, outcome: Resolution['outcome'] = null): Resolution {
  return {
    task: task(id),
    family: 'frost.protect',
    ruleId: 'frost.protect.cover',
    releasedOn: RELEASED_ON,
    outcome,
    actor: outcome === null ? null : 'user',
    on: outcome === null ? null : RELEASED_ON,
  };
}

describe('the ledger, told that a card was replaced', () => {
  it('marks it superseded, by the engine, on the day the replacement landed', () => {
    const ledger = [resolution('stale')];

    recordSupersessions(ledger, [task('stale')], TODAY);

    expect(ledger[0]?.outcome).toBe('superseded');
    expect(ledger[0]?.actor).toBe('engine');
    expect(ledger[0]?.on).toBe(TODAY);
  });

  it('leaves every other row exactly as it was', () => {
    const ledger = [resolution('stale'), resolution('elsewhere')];

    recordSupersessions(ledger, [task('stale')], TODAY);

    expect(ledger[1]).toEqual(resolution('elsewhere'));
  });

  it('counts it as neither of the outcomes it is not', () => {
    const ledger = [resolution('stale')];

    recordSupersessions(ledger, [task('stale')], TODAY);

    // Not a completion, because nobody did the work and every answer-rate share
    // in the report is built on that count. Not an expiry either: an engine
    // expiry is the product talking to itself, which is the opposite of a pass
    // that spoke and replaced its own card.
    expect(ledger.filter((entry) => entry.outcome === 'completed')).toHaveLength(0);
    expect(ledger.filter((entry) => entry.outcome === 'expired')).toHaveLength(0);
  });

  it('keeps the row, because the card really was released', () => {
    const ledger = [resolution('stale')];

    recordSupersessions(ledger, [task('stale')], TODAY);

    // `tasks released`, the per-family counts and the trailing week are read off
    // the rows, and the card did go out and did spend that week. Dropping it,
    // which is what `replaySeason` does with a plan the phone draws, would take
    // it out of every figure this tool exists to produce.
    expect(ledger).toHaveLength(1);
  });

  it('never writes over an answer the gardener already gave', () => {
    const ledger = [resolution('answered', 'completed')];

    recordSupersessions(ledger, [task('answered')], TODAY);

    expect(ledger[0]?.outcome).toBe('completed');
    expect(ledger[0]?.actor).toBe('user');
  });
});
