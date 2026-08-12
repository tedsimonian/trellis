import { readFile } from 'node:fs/promises';
import path from 'node:path';

import { CROP_DIR } from '@trellis/config';
import { cropRecordSchema } from '@trellis/crop-schema';
import { describe as describeTest, expect, it } from 'vitest';
import { parse as parseYaml } from 'yaml';

import { describe } from './introspect.js';
import { renderRecord } from './render.js';

/** The described record schema, walked once. */
const RECORD_FORM = describe(cropRecordSchema);

/** Renders a real curated record, because a form built from an invented one proves nothing. */
async function renderCrop(slug: string): Promise<string> {
  const raw = await readFile(path.join(CROP_DIR, `${slug}.yaml`), 'utf8');
  return renderRecord(RECORD_FORM, parseYaml(raw));
}

describeTest('the curator form', () => {
  it('fills every scalar from the record on disk', async () => {
    const html = await renderCrop('radish');

    // Utah State's half inch, in the sowing group, as a number input.
    expect(html).toContain('value="12.7"');
    expect(html).toContain('value="Raphanus sativus"');
  });

  it('offers an enumerated field as a dropdown with the chosen value selected', async () => {
    const html = await renderCrop('radish');
    const start = html.indexOf('data-name="crop_family"');

    expect(start).toBeGreaterThan(-1);
    expect(html.slice(start, start + 1200)).toContain('<option value="brassica" selected');
  });

  it('carries the catalogue rationale onto each option, so two neighbours can be told apart', async () => {
    const html = await renderCrop('radish');

    expect(html).toContain('title="');
    expect(html).toContain('propose a value');
  });

  it('offers no free-text escape beside a dropdown', async () => {
    const html = await renderCrop('radish');
    const start = html.indexOf('data-name="frost_tolerance"');
    const field = html.slice(start, html.indexOf('</label>', start));

    expect(field).toContain('<select');
    expect(field).not.toContain('<input type="text"');
  });

  it('says what a field decides downstream', async () => {
    const html = await renderCrop('radish');

    expect(html).toContain('Decides the direct sowing window.');
    expect(html).toContain('Low blocks every task that cites this group.');
  });

  it('renders every stage of the spine, in the record order', async () => {
    const html = await renderCrop('radish');
    // Scoped to the stage list, because a stage key is not only drawn there:
    // the heat group names the stages a crop is at risk during, and those
    // dropdowns sit earlier in the form.
    const spine = html.indexOf('data-name="stages"');
    const sown = html.indexOf('<option value="sown" selected', spine);
    const harvest = html.indexOf('<option value="harvest" selected', spine);

    expect(spine).toBeGreaterThan(-1);
    expect(sown).toBeGreaterThan(-1);
    expect(harvest).toBeGreaterThan(sown);
  });

  it('gives every list an add button and a blank template to clone', async () => {
    const html = await renderCrop('radish');

    expect(html).toContain('data-item-template');
    expect(html).toContain('data-add');
  });

  it('draws a discriminated union as a chooser with one body per kind', async () => {
    const html = await renderCrop('radish');
    const start = html.indexOf('data-name="entry_condition"');

    // Ordering rather than a slice of a fixed length. The union's own bodies
    // hold every task family as an option, each carrying its rationale as a
    // tooltip, so a character budget here is a budget on how much prose the
    // enumeration catalogue is allowed to hold. Adding one family broke it once.
    expect(start).toBeGreaterThan(-1);
    expect(html.indexOf('data-variant-select')).toBeGreaterThan(start);
    expect(html.indexOf('data-variant-option="elapsed_days"')).toBeGreaterThan(start);
    expect(html.indexOf('data-variant-option="user_observation"')).toBeGreaterThan(start);
  });

  it('renders the greenhouse group a record fills in', async () => {
    const html = await renderCrop('cherry-tomato');

    expect(html).toContain('data-name="ventilation_trigger_temp_c"');
    expect(html).toContain('Quoted verbatim in the greenhouse task.');
  });

  it('renders a record with an empty greenhouse group without inventing rows', async () => {
    // The blank template is always present, because that is what "add" clones.
    // What must be empty is the rendered list: silence is safe, invention is not.
    const html = await renderCrop('basil');
    const targets = html.indexOf('data-name="targets"');
    const block = html.slice(targets, html.indexOf('data-item-template', targets));

    expect(block).toContain('<ol data-list></ol>');
  });

  it('escapes a value that would otherwise close an attribute', () => {
    const html = renderRecord(RECORD_FORM, { common_name: 'Rocket" onload="alert(1)' });

    expect(html).not.toContain('onload="alert(1)"');
    expect(html).toContain('&quot;');
  });
});
