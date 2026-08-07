import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { CROP_DIR } from '@trellis/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

import { startCurator, type CuratorServer } from './server.js';

/**
 * Port zero, so the operating system picks a free one.
 *
 * A fixed port would make the suite fail whenever the tool itself is running,
 * which is exactly when someone is most likely to run the tests.
 */
const EPHEMERAL_PORT = 0;

let server: CuratorServer;

async function get(pathname: string): Promise<{ status: number; body: string }> {
  const response = await fetch(`${server.url}${pathname}`);
  return { status: response.status, body: await response.text() };
}

async function post(pathname: string, body: unknown): Promise<{ status: number; json: unknown }> {
  const response = await fetch(`${server.url}${pathname}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, json: await response.json() };
}

beforeAll(async () => {
  server = await startCurator(EPHEMERAL_PORT);
});

afterAll(async () => {
  await server.close();
});

describe('the curator server', () => {
  it('lists every curated record on the index', async () => {
    const { status, body } = await get('/');

    expect(status).toBe(200);
    expect(body).toContain('/crop/radish');
    expect(body).toContain('/crop/cherry-tomato');
    expect(body).toContain('The consistency linter found nothing.');
  });

  it('opens an editor for a record that exists', async () => {
    const { status, body } = await get('/crop/basil');

    expect(status).toBe(200);
    expect(body).toContain('<form id="record">');
    expect(body).toContain('value="Ocimum basilicum"');
  });

  it('opens a blank editor for a record that does not exist yet', async () => {
    const { status, body } = await get('/crop/new');

    expect(status).toBe(200);
    expect(body).toContain('New crop record');
  });

  it('offers a proposal form showing what the catalogue already has', async () => {
    const { status, body } = await get('/propose/frost_tolerance');

    expect(status).toBe(200);
    expect(body).toContain('very_tender');
    expect(body).toContain('data-name="why_not"');
  });

  it('answers 404 for anything else', async () => {
    expect((await get('/nope')).status).toBe(404);
  });

  it('refuses to save a record with too few citations, and says which group', async () => {
    const raw = await readFile(path.join(CROP_DIR, 'radish.yaml'), 'utf8');
    const record = parseYaml(raw) as { sowing: { sources: unknown[] } };
    record.sowing.sources = record.sowing.sources.slice(0, 1);

    const { json } = await post('/api/crop', record);

    expect(json).toMatchObject({ ok: false });
    const { issues } = json as { issues: string[] };
    expect(issues.join('\n')).toContain('3 independent references');
  });

  it('refuses to save a record the consistency linter rejects', async () => {
    const raw = await readFile(path.join(CROP_DIR, 'radish.yaml'), 'utf8');
    const record = parseYaml(raw) as { suitability: { sun_hours_min: number } };
    record.suitability.sun_hours_min = 1;

    const { json } = await post('/api/crop', record);

    expect(json).toMatchObject({ ok: false });
    const { issues } = json as { issues: string[] };
    expect(issues.join('\n')).toContain('sun-band-agreement');
  });

  it('refuses a proposal with no tier 1 source behind it', async () => {
    const { json } = await post('/api/propose/frost_tolerance', {
      value: 'somewhat_hardy',
      rationale: 'A band between hardy and half hardy that a real crop needs.',
      considered_instead: 'half_hardy',
      why_not: 'Half hardy is said to be too warm for the crop in question here.',
      proposed_by: 'test',
      proposed_on: '2026-08-07',
      sources: [
        {
          tier: 3,
          publisher: 'Some Almanac',
          title: 'A general gardening book',
          url: 'https://example.com/almanac',
          read_on: '2026-08-07',
          curator: 'test',
          locator: 'page 4',
        },
      ],
    });

    expect(json).toMatchObject({ ok: false });
    const { issues } = json as { issues: string[] };
    expect(issues.join('\n')).toContain('tier 1 source');
  });

  it('refuses a proposal for a value the catalogue already has', async () => {
    const { json } = await post('/api/propose/frost_tolerance', {
      value: 'hardy',
      rationale: 'A value that is already declared, proposed again by mistake.',
      considered_instead: 'half_hardy',
      why_not: 'This proposal exists only to prove the duplicate check refuses it.',
      proposed_by: 'test',
      proposed_on: '2026-08-07',
      sources: [
        {
          tier: 1,
          publisher: 'Utah State University Extension',
          title: 'Radish in the garden',
          url: 'https://extension.usu.edu/yardandgarden/research/radish-in-the-garden',
          read_on: '2026-08-07',
          curator: 'test',
          locator: 'Planting',
        },
      ],
    });

    expect(json).toMatchObject({ ok: false });
    const { issues } = json as { issues: string[] };
    expect(issues.join('\n')).toContain('already has');
  });
});
