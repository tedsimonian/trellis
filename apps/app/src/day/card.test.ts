import { describe, expect, it } from 'vitest';

import { headlineStep, statusRole, weatherTag } from './card';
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

describe('how large the headline is set', () => {
  it('takes the large step at urgency five, which is loss inside a day', () => {
    const task = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', urgency: 5 });

    expect(headlineStep(task)).toBe('actionTitle');
  });

  it('takes the ordinary card step at every other urgency', () => {
    for (const urgency of [1, 2, 3, 4] as const) {
      const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16', urgency });

      expect(headlineStep(task)).toBe('titleLarge');
    }
  });
});

describe('the word naming the weather', () => {
  it('names the family the engine already decided on', () => {
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true });

    expect(weatherTag(heat)).toBe('Heat');
  });

  it('says nothing on a job no weather is closing', () => {
    const task = taskOf({ id: 'job-week', from: '2026-08-09', to: '2026-08-16' });

    expect(weatherTag(task)).toBeNull();
  });
});
