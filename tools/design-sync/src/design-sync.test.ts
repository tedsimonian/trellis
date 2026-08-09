import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { driftedArtefacts } from '@trellis/artefacts';
import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';

import {
  generateAll,
  tokenHash,
  SOURCE_JSON_PATH,
  SUNLIGHT_JSON_PATH,
  SUNLIGHT_TS_PATH,
  TOKENS_JSON_PATH,
  TOKENS_TS_PATH,
} from './generate.js';
import { loadSunlightSource, type SunlightSource } from './sunlight-results.js';
import { loadTokenSource, tokenDocumentSchema, DESIGN_PROJECT_ID } from './token-document.js';
import { sourcePathFrom, sunlightPathFrom } from './run.js';

/** The committed token file, which is both the package's input and its first artefact. */
const COMMITTED_TOKENS = path.join(REPO_ROOT, TOKENS_JSON_PATH);

/** The committed sunlight measurements, which are the second input. */
const COMMITTED_SUNLIGHT = path.join(REPO_ROOT, SUNLIGHT_JSON_PATH);

/** The measurements, read once, because every generation case needs them. */
async function committedSunlight(): Promise<SunlightSource> {
  return loadSunlightSource(COMMITTED_SUNLIGHT);
}

/** The smallest document that satisfies the schema, for the cases a real one cannot express. */
function minimalDocument(): Record<string, unknown> {
  return {
    name: 'test-tokens',
    version: '9.9.9',
    color: {
      light: { 'text.primary': '#191715' },
      dark: { 'text.primary': '#f1eadf' },
    },
    type: {
      scale: {
        bodyLarge: { family: 'text', size: 17, lineHeight: 25, weight: '400', letterSpacing: 0 },
      },
    },
    space: { md: 16 },
    layout: { screenGutter: 20 },
    touch: { min: 48 },
    radius: { md: 14 },
    border: { hairline: 1 },
    renderRule: { digestPerDay: 1 },
  };
}

describe('the token document', () => {
  it('accepts groups it has never seen, because the design system owns the document', () => {
    const document = { ...minimalDocument(), somethingNew: { drawn: 'later' } };
    expect(tokenDocumentSchema.parse(document)).toMatchObject({ somethingNew: { drawn: 'later' } });
  });

  it('refuses a document that drops a group the repository reads', () => {
    const withoutRenderRule = minimalDocument();
    delete withoutRenderRule['renderRule'];
    expect(() => tokenDocumentSchema.parse(withoutRenderRule)).toThrow();
  });

  it('refuses a size that stopped being a number', () => {
    const document = minimalDocument();
    document['space'] = { md: '16px' };
    expect(() => tokenDocumentSchema.parse(document)).toThrow();
  });

  it('reads the committed file', async () => {
    const source = await loadTokenSource(COMMITTED_TOKENS);
    expect(source.document.name).toBe('trellis-design-system');
    expect(source.document.color.light).toHaveProperty('text.primary');
  });
});

describe('generation', () => {
  it('produces exactly the five artefacts committed to the repository', async () => {
    const artefacts = await generateAll(
      await loadTokenSource(COMMITTED_TOKENS),
      await committedSunlight(),
    );

    expect(artefacts.map((artefact) => artefact.path)).toStrictEqual([
      TOKENS_JSON_PATH,
      TOKENS_TS_PATH,
      SUNLIGHT_JSON_PATH,
      SUNLIGHT_TS_PATH,
      SOURCE_JSON_PATH,
    ]);
  });

  it('writes both design system files back byte for byte', async () => {
    const source = await loadTokenSource(COMMITTED_TOKENS);
    const sunlight = await committedSunlight();
    const artefacts = await generateAll(source, sunlight);
    const tokenJson = artefacts.find((artefact) => artefact.path === TOKENS_JSON_PATH);
    expect(tokenJson?.contents).toBe(source.raw);
    expect(tokenJson?.verbatim).toBe(true);

    const sunlightJson = artefacts.find((artefact) => artefact.path === SUNLIGHT_JSON_PATH);
    expect(sunlightJson?.contents).toBe(sunlight.raw);
    expect(sunlightJson?.verbatim).toBe(true);
  });

  it('records the project, the version and the hash of both files', async () => {
    const source = await loadTokenSource(COMMITTED_TOKENS);
    const sunlight = await committedSunlight();
    const artefacts = await generateAll(source, sunlight);
    const record: unknown = JSON.parse(
      artefacts.find((artefact) => artefact.path === SOURCE_JSON_PATH)?.contents ?? '{}',
    );
    expect(record).toMatchObject({
      project: DESIGN_PROJECT_ID,
      version: source.document.version,
      tokensSha256: tokenHash(source.raw),
      sunlightSha256: tokenHash(sunlight.raw),
    });
  });

  it('carries the do-not-edit banner into the typed module', async () => {
    const source = await loadTokenSource(COMMITTED_TOKENS);
    const artefacts = await generateAll(source, await committedSunlight());
    const module = artefacts.find((artefact) => artefact.path === TOKENS_TS_PATH);
    expect(module?.contents).toContain('GENERATED FILE. DO NOT EDIT.');
    expect(module?.contents).toContain('pnpm design:pull');
    expect(module?.contents).toContain('as const;');
  });

  it('carries every colour the document states, and no other', async () => {
    const source = await loadTokenSource(COMMITTED_TOKENS);
    const artefacts = await generateAll(source, await committedSunlight());
    const module = artefacts.find((artefact) => artefact.path === TOKENS_TS_PATH)?.contents ?? '';

    // A generated file that adds a colour is the same defect as a screen that
    // types one in, so the two sets have to be the same set.
    const hexes = (text: string): ReadonlySet<string> =>
      new Set((text.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).map((value) => value.toLowerCase()));

    expect(hexes(module)).toStrictEqual(hexes(source.raw));
  });

  it('refuses palettes that do not describe the same roles', async () => {
    const document = minimalDocument();
    document['color'] = { light: { 'text.primary': '#191715', 'text.muted': '#686259' }, dark: {} };
    const directory = await mkdtemp(path.join(tmpdir(), 'trellis-design-sync-'));
    const file = path.join(directory, 'tokens.json');
    await writeFile(file, JSON.stringify(document, null, 2), 'utf8');

    await expect(loadTokenSource(file)).rejects.toThrow('Missing from dark');
  });
});

describe('the drift check', () => {
  it('passes on what is committed, which is what CI asserts', async () => {
    const source = await loadTokenSource(COMMITTED_TOKENS);
    expect(await driftedArtefacts(await generateAll(source, await committedSunlight()))).toEqual(
      [],
    );
  });

  it('catches a hand edit to any one of the five artefacts', async () => {
    const source = await loadTokenSource(COMMITTED_TOKENS);
    const artefacts = await generateAll(source, await committedSunlight());
    const tampered = artefacts.map((artefact) => ({
      ...artefact,
      contents: `${artefact.contents} `,
    }));
    expect(await driftedArtefacts(tampered)).toEqual([
      TOKENS_JSON_PATH,
      TOKENS_TS_PATH,
      SUNLIGHT_JSON_PATH,
      SUNLIGHT_TS_PATH,
      SOURCE_JSON_PATH,
    ]);
  });

  it('would notice a token file whose recorded hash no longer describes it', async () => {
    const raw = await readFile(COMMITTED_TOKENS, 'utf8');
    expect(tokenHash(raw)).not.toBe(tokenHash(`${raw}\n`));
  });
});

describe('the command line', () => {
  it('reads the committed files unless a fresh pull names another', () => {
    expect(sourcePathFrom(['node', 'cli', 'check'])).toBe(COMMITTED_TOKENS);
    expect(sourcePathFrom(['node', 'cli', 'pull', '--from', '/tmp/tokens.json'])).toBe(
      '/tmp/tokens.json',
    );
    expect(sunlightPathFrom(['node', 'cli', 'check'])).toBe(COMMITTED_SUNLIGHT);
    expect(sunlightPathFrom(['node', 'cli', 'pull', '--sunlight', '/tmp/sunlight.json'])).toBe(
      '/tmp/sunlight.json',
    );
  });
});
