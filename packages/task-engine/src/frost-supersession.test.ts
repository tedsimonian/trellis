import type { Task, TaskCandidate } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { supersededFrostTasks, supersessionsHonoured } from './frost-supersession.js';

/**
 * When a fresh frost candidate retires the card the gardener is already
 * holding, which is the one place a still-proposed job is replaced rather than
 * repeated.
 */

/** The night both fixtures name until a test moves one of them. */
const FRIDAY_NIGHT_ENDS = new Date('2027-04-17T00:00:00.000Z');

/** One night nearer, which is what a sharper forecast hands over. */
const THURSDAY_NIGHT_ENDS = new Date('2027-04-16T00:00:00.000Z');

/** The open frost card, at the elevated band's own urgency. */
function openFrost(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-frost',
    garden_space_id: 'space-1',
    planting_id: 'planting-1',
    subject_task_id: null,
    candidate_id: 'candidate-1',
    template_id: 'frost.protect.cover',
    slot_values: {},
    crop_version: 1,
    headline: 'Cover the basil on Friday night',
    card_body: 'Frost is likely, at about 45 percent, with a low around -1°C.',
    instructions: 'Cover the plants before dark and take it off in the morning.',
    diary_headline: 'Covered the basil',
    diary_note: 'Frost was forecast, so the plants were covered before dark.',
    success_criterion: 'The cover is over the plants and weighted at the edges.',
    urgency: 4,
    weather_dependent: true,
    window_start: new Date('2027-04-14T11:00:00.000Z'),
    window_end: FRIDAY_NIGHT_ENDS,
    status: 'released',
    created_at: new Date('2027-04-14T11:00:00.000Z'),
    ...overrides,
  };
}

/** Today's proposal for the same plant and the same template. */
function freshFrost(overrides: Partial<TaskCandidate> = {}): TaskCandidate {
  return {
    id: 'candidate-2',
    garden_space_id: 'space-1',
    planting_id: 'planting-1',
    subject_task_id: null,
    family: 'frost.protect',
    rule_id: 'frost.protect.cover',
    template_id: 'frost.protect.cover',
    slot_values: {},
    urgency: 4,
    weather_dependent: true,
    window_start: new Date('2027-04-15T11:00:00.000Z'),
    window_end: FRIDAY_NIGHT_ENDS,
    justification: {
      crop_fields: [],
      crop_version: 1,
      weather_rows: [],
      observations: [],
      precondition: 'frost probability on 2027-04-16 stays at or above the elevated band',
    },
    ...overrides,
  };
}

describe('supersededFrostTasks', () => {
  it('leaves a card that still names the same night at the same band', () => {
    expect(supersededFrostTasks([openFrost()], [freshFrost()])).toEqual([]);
  });

  it('retires a card whose night moved nearer', () => {
    // A frost entering the forecast under an open card for a later one was
    // swallowed, so the card named Friday on the night the plants were killed.
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    expect(supersededFrostTasks([openFrost()], [nearer])).toHaveLength(1);
  });

  it('retires a card whose band hardened under it', () => {
    // The band is the one thing that decides whether the interrupt breaks
    // through, and urgency is its faithful image.
    const harder = freshFrost({ urgency: 5 });
    expect(supersededFrostTasks([openFrost()], [harder])).toHaveLength(1);
  });

  it('leaves a card today proposes nothing at all for', () => {
    // That one has lost its weather, which is revalidation's own judgement and
    // files a different reason.
    expect(supersededFrostTasks([openFrost()], [])).toEqual([]);
  });

  it('never supersedes a job of any other family', () => {
    const watering = openFrost({
      template_id: 'water.outdoor.dry_spell',
      urgency: 3,
    });
    const proposal = freshFrost({
      family: 'water.outdoor',
      template_id: 'water.outdoor.dry_spell',
      urgency: 3,
      window_end: THURSDAY_NIGHT_ENDS,
    });
    expect(supersededFrostTasks([watering], [proposal])).toEqual([]);
  });

  it('matches on the planting as well as on the template', () => {
    const elsewhere = freshFrost({ planting_id: 'planting-2', window_end: THURSDAY_NIGHT_ENDS });
    expect(supersededFrostTasks([openFrost()], [elsewhere])).toEqual([]);
  });
});

describe('supersessionsHonoured', () => {
  it('keeps a retirement whose replacement really came out', () => {
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededFrostTasks([openFrost()], [nearer]);

    expect(supersessionsHonoured(proposed, [nearer])).toEqual(proposed);
  });

  it('drops a retirement whose replacement never landed', () => {
    // The gardener must never hold two cards about one night, and never fewer
    // than one. A replacement the validator refused or a promotion lost leaves
    // the stale card standing, because a card naming the wrong night is worth
    // more than no card at all on the night the plants die.
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededFrostTasks([openFrost()], [nearer]);

    expect(proposed).toHaveLength(1);
    expect(supersessionsHonoured(proposed, [])).toEqual([]);
  });

  it("reads the plant and the template, so another plant's card does not answer", () => {
    const nearer = freshFrost({ window_end: THURSDAY_NIGHT_ENDS });
    const proposed = supersededFrostTasks([openFrost()], [nearer]);
    const elsewhere = freshFrost({ planting_id: 'planting-2', window_end: THURSDAY_NIGHT_ENDS });

    expect(supersessionsHonoured(proposed, [elsewhere])).toEqual([]);
  });
});
