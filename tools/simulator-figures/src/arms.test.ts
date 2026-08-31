import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { QUOTED_ARMS, type Citation } from './arms.js';
import { SIMULATOR_FIGURES } from './generated/simulator-figures.js';

/**
 * The half `pnpm figures:check` cannot hold: that every citation still points at
 * a sentence.
 *
 * The check compares numbers, and a number that has not moved says nothing about
 * whether the sentence quoting it is still there. A citation that has rotted is
 * worse than none at all, because the drift report would send a reader to a
 * paragraph that has been rewritten and they would have no way to tell that from
 * a paragraph they simply could not find.
 *
 * It is a test rather than a step of the generator on purpose. A prose
 * correction and a moved figure usually land in the same change, and a generator
 * that threw on the anchor would refuse to print the drift report naming the
 * figure that moved, which is the one thing the person making that change needs.
 */

/** Every distinct file a citation names, read once. */
async function citedFiles(): Promise<ReadonlyMap<string, string>> {
  const names = new Set<string>();
  for (const arm of QUOTED_ARMS) {
    for (const citation of arm.describedBy) names.add(citation.file);
    for (const quoted of arm.figures) for (const c of quoted.quotedBy) names.add(c.file);
  }
  const files = new Map<string, string>();
  for (const name of [...names].sort()) {
    files.set(name, await readFile(path.join(REPO_ROOT, name), 'utf8'));
  }
  return files;
}

/** How many times an anchor appears in a body of prose. */
function occurrences(body: string, anchor: string): number {
  let count = 0;
  for (let at = body.indexOf(anchor); at !== -1; at = body.indexOf(anchor, at + 1)) count += 1;
  return count;
}

/** Every citation in the declaration, with the arm and figure it belongs to. */
function everyCitation(): readonly { readonly where: string; readonly citation: Citation }[] {
  return QUOTED_ARMS.flatMap((arm) => [
    ...arm.describedBy.map((citation) => ({ where: `${arm.id} (the run itself)`, citation })),
    ...arm.figures.flatMap((quoted) =>
      quoted.quotedBy.map((citation) => ({ where: `${arm.id} ${quoted.figure}`, citation })),
    ),
  ]);
}

describe('the citations behind the quoted figures', () => {
  it('each name a sentence that is still there, exactly once', async () => {
    const files = await citedFiles();
    const rotted = everyCitation()
      .filter(({ citation }) => occurrences(files.get(citation.file) ?? '', citation.anchor) !== 1)
      .map(({ where, citation }) => `${where} -> ${citation.file}: "${citation.anchor}"`);
    expect(rotted).toStrictEqual([]);
  });
});

describe('the golden file', () => {
  it('holds every declared arm and nothing else', () => {
    expect(SIMULATOR_FIGURES.map((run) => run.id)).toStrictEqual(QUOTED_ARMS.map((arm) => arm.id));
  });

  it('records a reading for every figure the prose quotes', () => {
    const missing = QUOTED_ARMS.flatMap((arm) => {
      const recorded = SIMULATOR_FIGURES.find((run) => run.id === arm.id);
      return arm.figures
        .filter((quoted) => !(quoted.figure in (recorded?.ledger ?? {})))
        .map((quoted) => `${arm.id} ${quoted.figure}`);
    });
    expect(missing).toStrictEqual([]);
  });

  it('states the command that reproduces each run', () => {
    for (const run of SIMULATOR_FIGURES) {
      expect(run.command).toContain('pnpm simulate:season');
      expect(run.command).toContain('--recording');
    }
  });
});
