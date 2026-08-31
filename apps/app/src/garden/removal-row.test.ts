import { describe, expect, it } from 'vitest';

import { DELETE_SPACE_ROW, LAST_SPACE_ROW } from '../removal/copy';
import { removalRow } from './removal-row';

/**
 * The last row of the block at the foot of a space.
 *
 * The rule the row exists to keep is the one every other row on this tab keeps:
 * the chevron, the press and the hint follow the destination, so a row that
 * leads nowhere is drawn as the statement it is rather than being taken off the
 * screen. A row that vanished would teach nothing, and a gardener who came
 * looking for it would find an empty place where it used to be.
 */

describe('the removing row at the foot of a space', () => {
  it('leads to the confirmation once the garden holds more than one space', () => {
    const row = removalRow(2);
    expect(row.label).toBe(DELETE_SPACE_ROW.label);
    expect(row.caption).toBe(DELETE_SPACE_ROW.under);
    expect(row.hint).not.toBeNull();
  });

  it('states the consequence rather than counting it', () => {
    // A row that counted would be a row whose words changed every time a plant
    // was sown. The counts belong on the screen it opens.
    expect(removalRow(4).caption).not.toMatch(/\d/u);
  });

  it('leads nowhere on the only space a gardener has, and says why', () => {
    const row = removalRow(1);
    expect(row.hint).toBeNull();
    expect(row.caption).toBe(LAST_SPACE_ROW.under);
    expect(row.caption).toContain('Add another');
  });

  it('keeps its place and its label on that space, rather than going', () => {
    expect(removalRow(1).label).toBe(removalRow(2).label);
  });
});
