import type { Task } from '@trellis/domain';
import { describe, expect, it } from 'vitest';

import { cardStatus, statusKicker, statusRole } from './card';
import { weatherTag } from './weather';
import { taskOf } from './season.test-helper';

/** The instant a `YYYY-MM-DD` day starts at, on the engine's own boundary. */
function at(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

describe('which hue the status rule carries', () => {
  it('is green for routine work with the window still ahead of it', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(statusRole(task, at('2026-08-10'))).toBe('growth');
  });

  it('is ochre once the window is three quarters gone', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(statusRole(task, at('2026-08-15'))).toBe('due');
  });

  it('is blue for weather, whichever way the weather goes', () => {
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true });

    expect(statusRole(heat, at('2026-08-09'))).toBe('cold');
  });

  it('is not blue on a job that merely reads the forecast', () => {
    // Watering is read off the rain and hardening off is read off the
    // temperature, and neither is closed by an event. The design system's cold
    // hue is "closed by a frost" and "closed by a run of hot days", and it says
    // the six statuses are everything the generator can put on a card, so a
    // watering job is one of the other four.
    const routine = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });
    const forecastRead = { ...routine, weather_dependent: true };

    expect(statusRole(forecastRead, at('2026-08-10'))).toBe('growth');
  });

  it('is rust once the window has closed, which outranks everything else', () => {
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true });

    expect(statusRole(heat, at('2026-08-12'))).toBe('late');
  });
});

describe('the word naming the weather', () => {
  it('names the family the engine already decided on', () => {
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true });

    expect(weatherTag(heat)?.word).toBe('Heat');
  });

  it('claims the frost glyph for frost alone, because the icon set names one glyph', () => {
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true });

    expect(weatherTag(heat)?.frost).toBe(false);
  });

  it('says nothing on a job no weather is closing', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(weatherTag(task)).toBeNull();
  });
});

/**
 * One task in each of the six statuses, with the day it is read on.
 *
 * In the order the design system's own table lists them, so a reader can hold
 * the two side by side. Every one is built the way the engine builds it rather
 * than asserted into place: the frost and the heat jobs take their real
 * templates, and the closing one is the routine job read three quarters of the
 * way through its own window.
 */
const A_ROUTINE_JOB = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

const ONE_OF_EACH: readonly (readonly [Task, string])[] = [
  [taskOf({ id: 'job-past', from: '2026-08-01', to: '2026-08-08' }), '2026-08-12'],
  [
    taskOf({
      id: 'job-frost',
      from: '2026-08-09',
      to: '2026-08-11',
      weather: true,
      frostLowC: -1,
    }),
    '2026-08-09',
  ],
  [taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-11', weather: true }), '2026-08-09'],
  [A_ROUTINE_JOB, '2026-08-15'],
  [A_ROUTINE_JOB, '2026-08-09'],
  [
    taskOf({ id: 'job-question', from: '2026-08-09', to: '2026-08-12', asksAbout: 'job-week' }),
    '2026-08-10',
  ],
];

describe('the status kicker over the headline', () => {
  it('names the weather that closes the window, and the day', () => {
    // Frost and heat share one hue, so a bare "Before Wednesday" left the glyph
    // carrying the whole difference between a night that kills and a run that
    // bolts. The word is what the icon set says has to be there.
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-13', weather: true });

    expect(statusKicker(heat, at('2026-08-09')).phrase).toBe('Heat, up to Wednesday');
  });

  it('gives a routine job the whole of its window rather than a deadline', () => {
    // A job with a fortnight on it is not urgent, and a kicker reading "Before
    // Sunday" on one would be the app inventing pressure the window does not
    // carry.
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(statusKicker(task, at('2026-08-09')).phrase).toBe('Any day up to Saturday');
  });

  it('counts a long window in weeks, because nobody plans to a Tuesday three weeks out', () => {
    // Rounded down rather than to the nearest, which is the only direction that
    // cannot promise a gardener a week the window does not hold.
    const task = taskOf({ id: 'job-long', from: '2026-08-09', to: '2026-08-30' });

    expect(statusKicker(task, at('2026-08-09')).phrase).toBe('Any time within two weeks');
  });

  it('drops the weekday inside a day of the deadline, and says which day it is', () => {
    // "Before Wednesday" read on the Wednesday is the app disagreeing with
    // itself, so the last day of every window is named rather than dated.
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-13' });

    expect(statusKicker(task, at('2026-08-11')).phrase).toBe('Tomorrow is the last day');
    expect(statusKicker(task, at('2026-08-12')).phrase).toBe('Today is the last day');
  });

  it('keeps the weather word on the last day, where a weekday would go', () => {
    // The last-day shapes above carry no weather at all, so a weather card that
    // took one left the glyph carrying the whole difference between frost and
    // heat. A weather job holds its word to the end and the weekday goes.
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-13', weather: true });

    expect(statusKicker(heat, at('2026-08-11')).phrase).toBe('Heat, up to Wednesday');
    expect(statusKicker(heat, at('2026-08-12')).phrase).toBe('Heat, last day for it');
  });

  it('says how late a job is once its window has closed', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-01', to: '2026-08-08' });

    expect(statusKicker(task, at('2026-08-12')).mark).toBe('alert');
    expect(statusKicker(task, at('2026-08-12')).role).toBe('late');
  });

  it('tells the two weathers apart by their glyphs, because they share one hue', () => {
    const frost = taskOf({
      id: 'job-frost',
      from: '2026-08-09',
      to: '2026-08-11',
      weather: true,
      frostLowC: -1,
    });
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-11', weather: true });

    expect(statusKicker(frost, at('2026-08-09')).mark).toBe('frost');
    expect(statusKicker(heat, at('2026-08-09')).mark).toBe('heat');
    expect(statusKicker(frost, at('2026-08-09')).role).toBe(
      statusKicker(heat, at('2026-08-09')).role,
    );
  });

  it('marks routine work with the leaf, which is the one glyph that is not a warning', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(statusKicker(task, at('2026-08-09')).mark).toBe('leaf');
  });

  it('marks a closing window with the clock, which used to draw the leaf', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(statusKicker(task, at('2026-08-15')).mark).toBe('clock');
  });

  it('marks a gap in the record with the question', () => {
    const asked = taskOf({
      id: 'job-question',
      from: '2026-08-09',
      to: '2026-08-12',
      asksAbout: 'job-week',
    });

    expect(statusKicker(asked, at('2026-08-10')).mark).toBe('question');
    expect(statusKicker(asked, at('2026-08-10')).phrase).toBe('Nothing written down');
  });

  it('draws a glyph on every status, and never the same one twice', () => {
    // The rule the whole set exists for: one status, one glyph, and no second
    // opinion. A shape standing for two states leaves the six unreadable at a
    // glance, and a status with no shape is the failure the heat flame was
    // drawn to prevent.
    const drawn = ONE_OF_EACH.map(([task, when]) => statusKicker(task, at(when)));

    expect(drawn.map((kicker) => kicker.mark)).toEqual([
      'alert',
      'frost',
      'heat',
      'clock',
      'leaf',
      'question',
    ]);
    expect(ONE_OF_EACH.map(([task, when]) => cardStatus(task, at(when)))).toEqual([
      'late',
      'frost',
      'heat',
      'closing',
      'routine',
      'unconfirmed',
    ]);
  });

  it('carries the same hue the status rule on the card carries', () => {
    // One answer about how urgent a job is, drawn twice. The rule down the left
    // edge and the words above the headline cannot disagree.
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(statusKicker(task, at('2026-08-15')).role).toBe(statusRole(task, at('2026-08-15')));
  });
});

describe('the question about what a plant looks like', () => {
  /** The question, on a window the engine gives it a week of. */
  const LOOK = {
    id: 'question-shoots',
    from: '2026-08-09',
    to: '2026-08-16',
    asksAboutThePlant: 'germinated',
  } as const;

  it('takes the ordinary ladder rather than the gap in the record', () => {
    // Reading the family alone drew it as a confirmation until 31 August 2026.
    // Going out and looking at a plant is work with a real window that a
    // gardener can be late for, so it walks the same rungs every other job
    // walks.
    expect(cardStatus(taskOf(LOOK), at('2026-08-10'))).toBe('routine');
    expect(cardStatus(taskOf(LOOK), at('2026-08-15'))).toBe('closing');
    expect(cardStatus(taskOf(LOOK), at('2026-08-17'))).toBe('late');
  });

  it('says the last day it can be answered rather than that nothing is written down', () => {
    // `Nothing written down` was false about it: the record holds everything it
    // is going to hold until somebody goes and looks.
    const kicker = statusKicker(taskOf(LOOK), at('2026-08-10'));

    expect(kicker.phrase).toBe('Any day up to Saturday');
    expect(kicker.mark).toBe('leaf');
  });

  it('leaves the question about a job exactly where it was', () => {
    const asked = taskOf({
      id: 'question-water',
      from: '2026-08-09',
      to: '2026-08-12',
      asksAbout: 'job-week',
    });

    expect(cardStatus(asked, at('2026-08-12'))).toBe('unconfirmed');
    expect(statusRole(asked, at('2026-08-12'))).toBe('rest');
    expect(statusKicker(asked, at('2026-08-12')).phrase).toBe('Nothing written down');
  });
});
