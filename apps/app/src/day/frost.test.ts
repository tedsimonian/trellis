import type { Task } from '@trellis/domain';
import { TEMPLATES } from '@trellis/task-engine';
import { describe, expect, it } from 'vitest';

import { freezingFigures, markFreezing } from './frost';
import { IMPERIAL, METRIC, taskOf } from './season.test-helper';

/**
 * The frost mark, proved to survive a change of scale.
 *
 * The failure this file exists to prevent is a quiet one. Minus two degrees
 * reads `-2°C` to one gardener and `28°F` to another, and every bit of the alarm
 * a beginner takes from that figure is in the minus sign. So the product must
 * decide what is below freezing from the number it stored, never from the string
 * it printed, and the same night has to be marked in both settings.
 */

/** A forecast low that is below freezing on both scales. */
const FREEZING_LOW_C = -2;

/** A forecast low that is above freezing, and still cold enough to look like one. */
const MILD_LOW_C = 4;

/** The one day the window of every job below opens on. */
const FROM = '2027-04-15';

/** The day it closes. */
const TO = '2027-04-16';

/** A frost job with a given forecast low, written in the given settings. */
function frostTask(lowC: number, units: typeof METRIC): Task {
  return taskOf({ id: 'job-frost', from: FROM, to: TO, frostLowC: lowC }, units);
}

describe('the figures a task states below freezing', () => {
  it('finds the same night in both unit settings', () => {
    expect(freezingFigures(frostTask(FREEZING_LOW_C, METRIC), METRIC)).toEqual(['-2°C']);
    expect(freezingFigures(frostTask(FREEZING_LOW_C, IMPERIAL), IMPERIAL)).toEqual(['28°F']);
  });

  it('finds nothing on a cold night that never reaches freezing, in either setting', () => {
    expect(freezingFigures(frostTask(MILD_LOW_C, METRIC), METRIC)).toEqual([]);
    expect(freezingFigures(frostTask(MILD_LOW_C, IMPERIAL), IMPERIAL)).toEqual([]);
  });

  it('says nothing about a job carrying no measurement at all', () => {
    expect(freezingFigures(taskOf({ id: 'job-stake', from: FROM, to: TO }), METRIC)).toEqual([]);
  });

  it('refuses a template it cannot find rather than marking nothing', () => {
    const task = { ...taskOf({ id: 'job-stake', from: FROM, to: TO }), template_id: 'no.such.job' };

    expect(() => freezingFigures(task, METRIC)).toThrow('not in the catalogue');
  });
});

describe('the figures marked inside a sentence', () => {
  it('marks the same reading in both unit settings, and only the figure', () => {
    for (const units of [METRIC, IMPERIAL]) {
      const task = frostTask(FREEZING_LOW_C, units);
      const runs = markFreezing(task.card_body, freezingFigures(task, units));
      const marked = runs.filter((run) => run.freezing);

      expect(marked).toHaveLength(1);
      expect(runs.map((run) => run.text).join('')).toBe(task.card_body);
      expect(task.card_body).toContain(marked[0]?.text);
    }
  });

  it('marks the same reading in the diary note as on the card', () => {
    const task = frostTask(FREEZING_LOW_C, IMPERIAL);
    const figures = freezingFigures(task, IMPERIAL);
    // Every frost template carries a diary pair; only `observe.confirm` does not.
    const runs = markFreezing(task.diary_note ?? '', figures);

    expect(runs.filter((run) => run.freezing).map((run) => run.text)).toEqual(['28°F']);
  });

  it('leaves a sentence with nothing freezing in it as one unmarked run', () => {
    expect(markFreezing('Cover the tomato tonight.', [])).toEqual([
      { text: 'Cover the tomato tonight.', freezing: false },
    ]);
  });

  it('never marks a freezing figure that is only part of a warmer one', () => {
    const runs = markFreezing('It runs 30°C by day and 0°C by night.', ['0°C']);

    expect(runs.filter((run) => run.freezing)).toHaveLength(1);
    expect(runs.map((run) => run.text).join('')).toBe('It runs 30°C by day and 0°C by night.');
  });

  it('marks a measurement written into curated prose, not only a template slot', () => {
    expect(markFreezing('Hardy to -5°C.', ['-5°C']).filter((run) => run.freezing)).toEqual([
      { text: '-5°C', freezing: true },
    ]);
  });
});

describe('where a task may state a figure', () => {
  /**
   * The card marks its body and never its headline, which holds because no
   * template puts a measurement in a headline. That is a catalogue rule rather
   * than an accident, so it is asserted here: a headline that started carrying
   * one would leave a figure below freezing unmarked and nothing else would say
   * so.
   */
  it('keeps every measurement out of every headline', () => {
    for (const template of TEMPLATES) {
      for (const slot of Object.keys(template.measurement_slots)) {
        expect(template.headline).not.toContain(`{${slot}}`);
        expect(template.diary_headline).not.toContain(`{${slot}}`);
      }
    }
  });
});
