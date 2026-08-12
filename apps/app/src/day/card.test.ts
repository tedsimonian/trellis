import { describe, expect, it } from 'vitest';

import { statusKicker, statusRole, weatherTag } from './card';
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

describe('the status kicker over the headline', () => {
  it('names the day the window closes on, on a job the weather forces', () => {
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-13', weather: true });

    expect(statusKicker(heat, at('2026-08-09')).phrase).toBe('Before Wednesday');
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

    expect(statusKicker(task, at('2026-08-09')).phrase).toBe('Any time in the next two weeks');
  });

  it('drops the weekday inside a day of the deadline, and says which day it is', () => {
    // "Before Wednesday" read on the Wednesday is the app disagreeing with
    // itself, so the last two days of every window are named rather than dated.
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-13', weather: true });

    expect(statusKicker(heat, at('2026-08-11')).phrase).toBe('Tomorrow is the last day');
    expect(statusKicker(heat, at('2026-08-12')).phrase).toBe('Today is the last day');
  });

  it('says how late a job is once its window has closed', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-01', to: '2026-08-08' });

    expect(statusKicker(task, at('2026-08-12')).mark).toBe('alert');
    expect(statusKicker(task, at('2026-08-12')).role).toBe('late');
  });

  it('claims the frost glyph for frost alone', () => {
    const frost = taskOf({
      id: 'job-frost',
      from: '2026-08-09',
      to: '2026-08-11',
      weather: true,
      frostLowC: -1,
    });
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-11', weather: true });

    expect(statusKicker(frost, at('2026-08-09')).mark).toBe('frost');
    expect(statusKicker(heat, at('2026-08-09')).mark).toBeNull();
  });

  it('marks routine work with the leaf, which is the one glyph that is not a warning', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(statusKicker(task, at('2026-08-09')).mark).toBe('leaf');
  });

  it('carries the same hue the status rule on the card carries', () => {
    // One answer about how urgent a job is, drawn twice. The rule down the left
    // edge and the words above the headline cannot disagree.
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(statusKicker(task, at('2026-08-15')).role).toBe(statusRole(task, at('2026-08-15')));
  });
});
