import { describe, expect, it } from 'vitest';

import { taskOf } from './season.test-helper';
import { overdueLine, overdueSentence, spentShare, windowBar, windowFill } from './window';

/** The instant a `YYYY-MM-DD` day starts at, on the engine's own boundary. */
function at(date: string, hour = 0): Date {
  return new Date(`${date}T${String(hour).padStart(2, '0')}:00:00.000Z`);
}

/** A week-long routine window, which is the shape most jobs carry. */
const WEEK = { id: 'job-week', from: '2026-08-09', to: '2026-08-16' } as const;

describe('how much of a window is spent', () => {
  it('is nothing at the moment it opens and everything at the moment it closes', () => {
    const task = taskOf(WEEK);

    expect(spentShare(task, at('2026-08-09'))).toBe(0);
    expect(spentShare(task, at('2026-08-16'))).toBe(1);
  });

  it('is the share of the window behind the gardener in between', () => {
    expect(spentShare(taskOf(WEEK), at('2026-08-12', 12))).toBeCloseTo(0.5, 6);
  });

  it('never runs off either end of the track', () => {
    const task = taskOf(WEEK);

    expect(spentShare(task, at('2026-08-01'))).toBe(0);
    expect(spentShare(task, at('2026-09-01'))).toBe(1);
  });
});

describe('which hue fills the bar', () => {
  it('is green while a routine window is still open', () => {
    expect(windowFill(taskOf(WEEK), 0.74)).toBe('growth');
  });

  it('turns ochre past three quarters spent, which is the one automatic change', () => {
    expect(windowFill(taskOf(WEEK), 0.75)).toBe('due');
    expect(windowFill(taskOf(WEEK), 1)).toBe('due');
  });

  it('is blue for weather, whatever share is spent', () => {
    const weather = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true });

    expect(windowFill(weather, 0)).toBe('cold');
    expect(windowFill(weather, 1)).toBe('cold');
  });
});

describe('the bar itself', () => {
  it('labels each end with the day, and names the last usable day rather than the expiry', () => {
    // The window closes at midnight on the sixteenth, which leaves the whole of
    // the fifteenth and none of the sixteenth.
    const bar = windowBar(taskOf(WEEK), at('2026-08-09'));

    expect(bar?.startLabel).toBe('Sun 9');
    expect(bar?.endLabel).toBe('Sat 15');
  });

  it('counts the slack in days from the day being shown', () => {
    expect(windowBar(taskOf(WEEK), at('2026-08-09'))?.sentence).toBe('6 days left');
    expect(windowBar(taskOf(WEEK), at('2026-08-14'))?.sentence).toBe('Tomorrow is the last day');
    expect(windowBar(taskOf(WEEK), at('2026-08-15'))?.sentence).toBe('Today is the last day');
  });

  it('hatches the weather event where it falls, and only for weather', () => {
    const oneDay = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true });
    const threeDays = taskOf({
      id: 'job-run',
      from: '2026-08-09',
      to: '2026-08-12',
      weather: true,
    });

    expect(oneDay.weather_dependent).toBe(true);
    expect(windowBar(oneDay, at('2026-08-09'))?.closingHatch).toBe(1);
    expect(windowBar(threeDays, at('2026-08-09'))?.closingHatch).toBeCloseTo(1 / 3, 6);
    expect(windowBar(taskOf(WEEK), at('2026-08-09'))?.closingHatch).toBeNull();
  });

  it('names the window off the family the engine decided, for both ends of the legend', () => {
    const heat = taskOf({ id: 'job-heat', from: '2026-08-09', to: '2026-08-10', weather: true });
    const frost = taskOf({ id: 'job-frost', from: '2026-08-09', to: '2026-08-10', frostLowC: -2 });

    // The routine helper builds a `support.stake` job, so its window is the one
    // the gardener has to get the cane in during.
    expect(windowBar(taskOf(WEEK), at('2026-08-09'))?.name).toBe('Support window');
    expect(windowBar(heat, at('2026-08-09'))?.name).toBe('Heat');
    expect(windowBar(frost, at('2026-08-09'))?.name).toBe('Frost');
  });

  it('has no bar at all once the window has closed', () => {
    expect(windowBar(taskOf(WEEK), at('2026-08-17'))).toBeNull();
  });
});

describe('a late job', () => {
  it('says it is still open, with the number of days', () => {
    const task = taskOf({ id: 'job-late', from: '2026-08-09', to: '2026-08-10' });

    expect(overdueSentence(task, at('2026-08-12'))).toBe('Still open, 3 days past');
    expect(overdueSentence(task, at('2026-08-10', 1))).toBe('Still open, 1 day past');
  });

  it('names the day rather than a count on the day its own window closed', () => {
    // The only shape the day itself can reach, because `coversDay` keeps a card
    // only while its window still touches the day being drawn. This window shuts
    // at six in the evening and the sentence said "1 day past" from a minute
    // later until 22 August 2026.
    const task = taskOf({ id: 'job-dusk', from: '2026-08-09', to: '2026-08-10T18:00:00.000Z' });

    expect(overdueSentence(task, at('2026-08-10', 19))).toBe('Still open, closed today');
  });
});

describe('what a card with no bar says instead of one', () => {
  it('says the sentence once the window really has closed', () => {
    const task = taskOf({ id: 'job-late', from: '2026-08-09', to: '2026-08-10' });

    expect(overdueLine(task, at('2026-08-12'))).toBe('Still open, 3 days past');
  });

  it('says nothing while the window is still open', () => {
    // The case a card with no bar could not reach until 31 August 2026, when the
    // two questions `isConfirmation` names, which are the `observe.confirm`
    // family and nothing else, stopped drawing one at any point in their
    // windows. The question about whether a crop is finished is a third question
    // the engine asks and is not one of them, and it keeps its bar. Reading the
    // absent bar as a closed window would have put "Still open, closed today"
    // over a question with four days left on it.
    const question = taskOf({
      id: 'question-shoots',
      from: '2026-08-09',
      to: '2026-08-16',
      asksAboutThePlant: 'germinated',
    });

    expect(overdueLine(question, at('2026-08-10'))).toBeNull();
  });
});
