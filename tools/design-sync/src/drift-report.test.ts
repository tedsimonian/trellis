import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import { documentDifferences } from './document-diff.js';
import { explainDrift } from './drift-report.js';
import { SUNLIGHT_JSON_PATH, TOKENS_JSON_PATH } from './generate.js';

/** The committed token file, which is the side the fresh pull is compared against. */
const COMMITTED_TOKENS = path.join(REPO_ROOT, TOKENS_JSON_PATH);

/** The key the 2026-08-13 drift was found at, and the one the check has to name. */
const DRIFTED_KEY = 'type.scale.titleMedium.usage';

/**
 * The sentence the design system replaced on 2026-08-13.
 *
 * This is the real case, not an invented one: that day the committed copy and
 * the live design project both declared version 3.3.0 and differed at exactly
 * this key. The repository has since taken the design system's own wording, so
 * the disagreement is reproduced from the other side: the superseded sentence
 * now stands in for the pull, and the committed file holds the current one.
 * Which side is stale does not change what the report has to do, which is name
 * the key and quote the words that moved.
 */
const SUPERSEDED_USAGE =
  'A heading inside something else, and control labels: a task card in a list, a section within a card, a row name, a button.';

/**
 * The committed token file with that one `usage` sentence put back and nothing
 * else changed.
 *
 * A `usage` string decides which type step a heading takes, so a repository
 * reading a stale one is reading a stale rule.
 *
 * @returns The bytes a pull carrying the superseded sentence would produce.
 */
async function tokensWithMovedUsage(): Promise<string> {
  const raw = await readFile(COMMITTED_TOKENS, 'utf8');
  const document: Record<string, unknown> = JSON.parse(raw) as Record<string, unknown>;
  const scale = (document['type'] as { scale: Record<string, Record<string, unknown>> }).scale;
  const step = scale['titleMedium'] ?? {};
  step['usage'] = SUPERSEDED_USAGE;
  return JSON.stringify(document, null, 2);
}

/**
 * What version the committed token document declares.
 *
 * Read rather than typed, because the point of this case is that both copies
 * say the same thing: a version written into the test would have to be edited
 * every time the design system moves, and an edit like that is exactly the kind
 * the report exists to catch elsewhere.
 *
 * @returns The version string.
 */
async function committedVersion(): Promise<string> {
  const document = JSON.parse(await readFile(COMMITTED_TOKENS, 'utf8')) as { version: string };
  return document.version;
}

/** The artefacts a run produces, with the token document standing in for a fresh pull. */
async function freshTokenArtefacts(): Promise<
  readonly { readonly path: string; readonly contents: string }[]
> {
  return [
    { path: TOKENS_JSON_PATH, contents: await tokensWithMovedUsage() },
    {
      path: SUNLIGHT_JSON_PATH,
      contents: await readFile(path.join(REPO_ROOT, SUNLIGHT_JSON_PATH), 'utf8'),
    },
  ];
}

describe('comparing two design-system documents', () => {
  it('catches a usage string moving while the version stands still', () => {
    const committed = { version: '3.3.0', type: { scale: { titleMedium: { usage: 'before' } } } };
    const fresh = { version: '3.3.0', type: { scale: { titleMedium: { usage: 'after' } } } };

    expect(documentDifferences(committed, fresh)).toStrictEqual([
      { path: DRIFTED_KEY, kind: 'changed', committed: '"before"', fresh: '"after"' },
    ]);
  });

  it('stays quiet when the two agree, whatever the version says', () => {
    const document = { version: '3.3.0', space: { md: 16 }, motion: { easing: [0.2, 0, 0, 1] } };

    expect(documentDifferences(document, structuredClone(document))).toStrictEqual([]);
  });

  it('stays quiet on the committed token file compared with itself', async () => {
    const raw: unknown = JSON.parse(await readFile(COMMITTED_TOKENS, 'utf8'));

    expect(documentDifferences(raw, JSON.parse(JSON.stringify(raw)))).toStrictEqual([]);
  });

  it('names a key that arrived and a key that went', () => {
    const differences = documentDifferences({ space: { md: 16 } }, { space: { lg: 24 } });

    expect(differences).toStrictEqual([
      { path: 'space.md', kind: 'removed', committed: '16', fresh: undefined },
      { path: 'space.lg', kind: 'added', committed: undefined, fresh: '24' },
    ]);
  });

  it('reaches into an array, so a changed easing curve names the coefficient', () => {
    const differences = documentDifferences(
      { easing: [0.2, 0, 0, 1] },
      { easing: [0.2, 0, 0, 0.9] },
    );

    expect(differences.map((difference) => difference.path)).toStrictEqual(['easing.3']);
  });
});

describe('the drift report', () => {
  it('names the exact key, and says the version would not have caught it', async () => {
    const lines = await explainDrift(await freshTokenArtefacts(), [TOKENS_JSON_PATH]);

    expect(lines.join('\n')).toContain(`${TOKENS_JSON_PATH}, token document: 1 key differs.`);
    expect(lines.join('\n')).toContain(`${DRIFTED_KEY} changed`);
    expect(lines.join('\n')).toContain(
      `Both copies say version ${await committedVersion()}, so the version number would not have caught this.`,
    );
  });

  it('quotes the two sentences around the word that moved, not from the start', async () => {
    const lines = await explainDrift(await freshTokenArtefacts(), [TOKENS_JSON_PATH]);
    const quoted = lines.filter((line) => line.includes('committed') || line.includes('fresh  '));

    // Both sentences open with the same forty characters, so a quote from the
    // start would show the reader nothing but agreement.
    expect(quoted).toHaveLength(2);
    for (const line of quoted) expect(line).not.toContain('A heading inside something else');
    expect(quoted[0]).toContain("and the primary and choice controls' labels");
    expect(quoted[1]).toContain('and control labels');
  });

  it('says nothing about a document the check did not name', async () => {
    const lines = await explainDrift(await freshTokenArtefacts(), [SUNLIGHT_JSON_PATH]);

    expect(lines).toStrictEqual([]);
  });

  it('says nothing when the fresh document is the committed one', async () => {
    const artefacts = [
      { path: TOKENS_JSON_PATH, contents: await readFile(COMMITTED_TOKENS, 'utf8') },
    ];

    expect(await explainDrift(artefacts, [TOKENS_JSON_PATH])).toStrictEqual([]);
  });
});
