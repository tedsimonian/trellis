import { describe, expect, it } from 'vitest';

import { notDrawnToday, whatTheGardenHadNothingFor } from './app-device.js';
import { MaestroFailure } from './maestro.js';
import { APP_SURFACES, type AppSurface } from './surfaces.js';

/**
 * How a run tells a quiet garden from a broken instrument, checked with no
 * phone in the room.
 *
 * The classification is the whole of finding 3 from the walkthrough of 17
 * August 2026: the captain's garden draws no job card, `tasks` is first in the
 * catalogue, and the no-flags command exited at it and photographed none of the
 * other seventeen surfaces. A skip has to be a skip and a failure has to stay a
 * failure, so both directions are held here.
 */

/**
 * One surface by name, refused loudly when the catalogue no longer has it.
 *
 * @param name - The surface's name.
 * @returns The surface.
 */
function surface(name: string): AppSurface {
  const found = APP_SURFACES.find((candidate) => candidate.name === name);
  if (found === undefined) throw new Error(`No surface called ${name}.`);
  return found;
}

/**
 * A Maestro run that stopped on one command, written the way Maestro writes it.
 *
 * Taken from the output quoted in the walkthrough report rather than invented:
 * Maestro prints its whole tree with the selector on each line and a mark
 * against it, and the mark is what this reads.
 *
 * @param completed - The commands that worked, as Maestro described them.
 * @param failed - The command it stopped on, as Maestro described it.
 * @returns The failure a capture would have caught.
 */
function stoppedOn(completed: readonly string[], failed: string): MaestroFailure {
  const lines = [
    ...completed.map((line) => `${line}... COMPLETED`),
    `${failed}... FAILED`,
    '',
    'Flow failed',
  ];
  return new MaestroFailure('The phone never reached the surface.', lines.join('\n'));
}

describe('a flow that stopped', () => {
  it('is a skip when the day never drew the words the surface is recognised by', () => {
    const failure = stoppedOn([], 'Assert that "(?i).*Not today.*" is visible');
    expect(notDrawnToday(surface('tasks'), failure)).toBe('nothing on the phone drew "Not today"');
  });

  it('is a skip when a control a step presses is not on the screen', () => {
    const failure = stoppedOn([], 'Assert that "(?i).*The whole season.*" is visible');
    expect(notDrawnToday(surface('season-sheet'), failure)).toBe(
      'nothing on the phone drew "The whole season"',
    );
  });

  it('is a failure when the run arrived somewhere else', () => {
    // The chrome check names a destination rather than anything the garden
    // decides, so a run that got the words right and the screen wrong still
    // ends the run. This is the shape finding 2 was.
    const failure = stoppedOn(
      ['Assert that "(?i).*Signed in as.*" is visible'],
      'Assert that "(?i)^(Tasks|Garden|Diary|You)$", selected is not visible',
    );
    expect(notDrawnToday(surface('account'), failure)).toBeNull();
  });

  it('is a failure when it stopped somewhere the garden has no say over', () => {
    const failure = stoppedOn([], 'Assert that "(?i).*Theme, Dark.*" is visible');
    expect(notDrawnToday(surface('tasks'), failure)).toBeNull();
  });

  it('is a failure when it was never Maestro that failed', () => {
    // A picture that could not be written reaches this as an ordinary error, and
    // that is one of the two cases the run still exits non-zero for.
    expect(notDrawnToday(surface('tasks'), new Error('EACCES: permission denied'))).toBeNull();
  });

  it('reads the mark and not the mere mention of a selector', () => {
    const failure = stoppedOn(
      ['Assert that "(?i).*Not today.*" is visible'],
      'Assert that "(?i)^(Tasks|Garden|Diary|You)$", selected is not visible',
    );
    expect(notDrawnToday(surface('tasks'), failure)).toBeNull();
  });
});

describe('what a run says it had nothing to photograph', () => {
  it('says nothing at all when every picture was taken', () => {
    expect(whatTheGardenHadNothingFor([])).toBeNull();
  });

  it('counts them and names each one, the way a refusal is named', () => {
    const said = whatTheGardenHadNothingFor([
      {
        surface: 'tasks',
        theme: 'light',
        side: 'device-369dp',
        why: 'nothing on the phone drew "Not today"',
      },
      {
        surface: 'tasks',
        theme: 'dark',
        side: 'device-369dp',
        why: 'nothing on the phone drew "Not today"',
      },
    ]);
    expect(said).toContain('2 of the pictures were not taken');
    expect(said).toContain('  tasks.light.device-369dp: nothing on the phone drew "Not today".');
    expect(said).toContain('  tasks.dark.device-369dp: nothing on the phone drew "Not today".');
    expect(said).toContain('the run carried on');
  });
});
