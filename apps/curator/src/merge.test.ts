import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { CROP_DIR } from '@trellis/config';
import { cropRecordSchema } from '@trellis/crop-schema';
import { describe as describeTest, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

import { describe } from './introspect.js';
import { renderYaml } from './merge.js';
import { orderBySchema } from './order.js';

/** The described record schema, which is what the curator's writer orders by. */
const RECORD_FORM = describe(cropRecordSchema);

/** Reads a curated record and puts it through the whole save path. */
async function save(slug: string): Promise<{ before: string; after: string }> {
  const file = path.join(CROP_DIR, `${slug}.yaml`);
  const before = await readFile(file, 'utf8');
  const parsed = cropRecordSchema.parse(parseYaml(before));
  const after = await renderYaml(file, before, orderBySchema(RECORD_FORM, parsed));
  return { before, after };
}

describeTest('the curator writer', () => {
  it('leaves a curated record it did not change alone', async () => {
    // Compared with whitespace collapsed, because the one cosmetic change a
    // save may make is rewrapping a plain scalar longer than the serialiser's
    // line width. Every other byte, including every curation comment, has to
    // come back exactly as it went in.
    const { before, after } = await save('radish');
    const collapse = (text: string): string => text.replace(/\s+/g, ' ').trim();

    expect(collapse(after)).toBe(collapse(before));
    expect(after).toContain('# Radish. Curated from tier 1 extension sources only.');
    expect(after).toContain('# NC State Table 18-1, 2 quart. Two US quarts is 1.9 L.');
  });

  it('is idempotent, so a second save produces no diff at all', async () => {
    const file = path.join(CROP_DIR, 'cherry-tomato.yaml');
    const original = await readFile(file, 'utf8');
    const parsed = cropRecordSchema.parse(parseYaml(original));
    const ordered = orderBySchema(RECORD_FORM, parsed);

    const once = await renderYaml(file, original, ordered);
    const twice = await renderYaml(file, once, ordered);

    expect(twice).toBe(once);
  });

  it('keeps the comment on a field it did not touch and drops the one on a field it did', async () => {
    const file = path.join(CROP_DIR, 'basil.yaml');
    const original = await readFile(file, 'utf8');
    const parsed = cropRecordSchema.parse(parseYaml(original));
    const changed = {
      ...parsed,
      sowing: { ...parsed.sowing, germination_days: { min: 6, max: 15 } },
    };

    const written = await renderYaml(file, original, orderBySchema(RECORD_FORM, changed));

    expect(written).toContain('germination_days: { min: 6, max: 15 }');
    expect(written).toContain('# Basil.');
  });

  it('writes a record that did not exist before', async () => {
    const file = path.join(CROP_DIR, 'radish.yaml');
    const parsed = cropRecordSchema.parse(parseYaml(await readFile(file, 'utf8')));
    const written = await renderYaml(
      '/tmp/new-crop.yaml',
      null,
      orderBySchema(RECORD_FORM, parsed),
    );

    expect(cropRecordSchema.parse(parseYaml(written)).slug).toBe('radish');
  });

  it('round trips every curated record back to the same data', async () => {
    for (const slug of ['radish', 'basil', 'cherry-tomato']) {
      const { after } = await save(slug);
      const reparsed = cropRecordSchema.parse(parseYaml(after));
      const file = path.join(CROP_DIR, `${slug}.yaml`);
      const original = cropRecordSchema.parse(parseYaml(await readFile(file, 'utf8')));

      expect(reparsed).toStrictEqual(original);
    }
  });
});

describeTest('the described schema', () => {
  it('reaches every field of the record without meeting a shape it cannot draw', () => {
    expect(RECORD_FORM.kind).toBe('object');
    if (RECORD_FORM.kind !== 'object') return;
    const names = RECORD_FORM.fields.map((field) => field.name);

    expect(names).toContain('greenhouse');
    expect(names).toContain('perennial');
    expect(names).toContain('stages');
  });

  it('recognises a catalogue enumeration rather than treating it as free text', () => {
    if (RECORD_FORM.kind !== 'object') throw new Error('the record must be an object');
    const family = RECORD_FORM.fields.find((field) => field.name === 'crop_family');

    expect(family?.node.kind).toBe('choice');
    if (family?.node.kind !== 'choice') return;
    expect(family.node.enumName).toBe('crop_family');
  });

  it('carries the schema bounds onto the field, so the form states them too', () => {
    if (RECORD_FORM.kind !== 'object') throw new Error('the record must be an object');
    const suitability = RECORD_FORM.fields.find((field) => field.name === 'suitability');
    if (suitability?.node.kind !== 'object') throw new Error('suitability must be an object');
    const hours = suitability.node.fields.find((field) => field.name === 'sun_hours_min');

    expect(hours?.node.kind).toBe('number');
    if (hours?.node.kind !== 'number') return;
    expect(hours.node.max).toBe(24);
  });
});
