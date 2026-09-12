import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

/**
 * The convention `docs/design-requests/README.md` states, held up as a sweep.
 *
 * A design request is written in the present tense, because on the day it was
 * written that tense was true, and it is never corrected afterwards, because the
 * body is the ask as it was made. So every one of them needs a block at the top
 * saying what it is, or a reader lands on a sentence about August and takes it
 * for a sentence about today. On 12 September 2026 an automated fix did exactly
 * that and wrote a wording the design system had already corrected back into
 * `apps/app/src/day/card.ts`.
 *
 * The list of files is derived from the directory rather than written down here,
 * so the block cannot be missing from the next request anybody adds. That is the
 * same reason the lint chunks are derived: a hand-kept list is a silent hole the
 * day somebody adds a file to it.
 */

/** Where a design request lives, relative to the repository root. */
const DIRECTORY = 'docs/design-requests';

/** The one file in that directory that is the convention rather than a request. */
const THE_CONVENTION = 'README.md';

/** The months, in the form this repository writes a date in prose. */
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

/** A request's filename: the day it was raised, then what it is about. */
const FILENAME = /^(\d{4})-(\d{2})-(\d{2})-[a-z0-9-]+\.md$/;

/**
 * The date a filename opens with, written the way the prose writes one.
 *
 * @param filename - The request's own filename.
 * @returns The date, as `22 August 2026`.
 */
function spokenDate(filename: string): string {
  const match = FILENAME.exec(filename);
  if (match === null) throw new Error(`${filename} is not named for the day it was raised`);
  const [, year, month, day] = match;
  return `${String(Number(day))} ${MONTHS[Number(month) - 1]} ${year}`;
}

/**
 * The four lines a request opens with, under its title.
 *
 * @param date - The day the request was raised.
 * @returns The header block, as its own lines.
 */
function headerBlock(date: string): readonly string[] {
  return [
    `**A record of what was asked on ${date}, and not a statement of how the product behaves now.**`,
    'Nothing below is corrected as the product moves, so read a present-tense sentence as the present tense of that day.',
    'Where this file and the design system or the code disagree, they are right, because they are what is maintained.',
    '`docs/design-requests/README.md` is the convention, and a closing line at the foot, where there is one, says what has landed since.',
  ];
}

/** Every request in the directory, with its lines, read once. */
async function everyRequest(): Promise<ReadonlyMap<string, readonly string[]>> {
  const names = (await readdir(path.join(REPO_ROOT, DIRECTORY)))
    .filter((name) => name.endsWith('.md') && name !== THE_CONVENTION)
    .sort();
  const requests = new Map<string, readonly string[]>();
  for (const name of names) {
    const body = await readFile(path.join(REPO_ROOT, DIRECTORY, name), 'utf8');
    requests.set(name, body.split('\n'));
  }
  return requests;
}

describe('the design requests', () => {
  it('are all named for the day they were raised', async () => {
    const requests = await everyRequest();
    expect(requests.size).toBeGreaterThan(0);
    expect([...requests.keys()].filter((name) => !FILENAME.test(name))).toEqual([]);
  });

  it('each open with the header block, naming their own date', async () => {
    const requests = await everyRequest();
    const wrong: string[] = [];
    for (const [name, lines] of requests) {
      const expected = ['# ', '', ...headerBlock(spokenDate(name)), ''];
      const opening = lines.slice(0, expected.length);
      if (opening[0]?.startsWith('# ') !== true) {
        wrong.push(`${name}: does not open with a title`);
        continue;
      }
      for (const [at, line] of expected.entries()) {
        if (at === 0) continue;
        if (opening[at] !== line) {
          wrong.push(`${name}: line ${String(at + 1)} reads ${String(opening[at])}`);
          break;
        }
      }
    }
    expect(wrong).toEqual([]);
  });

  it('point at a convention that is there', async () => {
    const convention = await readFile(path.join(REPO_ROOT, DIRECTORY, THE_CONVENTION), 'utf8');
    expect(convention).toContain(
      'A design request is a dated record of what was asked on one day.',
    );
  });
});
