import { describe, expect, it } from 'vitest';

import { loadSeason } from '../day/season';

import {
  measuredCellFor,
  measuredCellsFrom,
  withMeasuredCell,
  NO_MEASURED_CELLS,
} from './measured-cells';

/**
 * The measurements this handset kept, which is the one thing a garden that
 * never reached the account cannot be handed over without.
 */

/** A real derived cell, taken off the seeded season rather than invented. */
const CELL = loadSeason().climate;

describe('the measured cells a handset keeps', () => {
  it('answers with what was written down for a key', () => {
    const held = withMeasuredCell(NO_MEASURED_CELLS, CELL);
    expect(measuredCellFor(held, CELL.cell_key)).toStrictEqual(CELL);
  });

  it('answers with nothing for a place it never measured', () => {
    expect(measuredCellFor(withMeasuredCell(NO_MEASURED_CELLS, CELL), '0.0_0.0')).toBeNull();
  });

  it('keeps the newest reading of one place, because that is what the plan stands on', () => {
    const later = { ...CELL, computed_at: '2027-01-02T00:00:00.000Z' };
    const held = withMeasuredCell(withMeasuredCell(NO_MEASURED_CELLS, CELL), later);
    expect(measuredCellFor(held, CELL.cell_key)?.computed_at).toBe(later.computed_at);
  });

  it('keeps two places apart', () => {
    const elsewhere = { ...CELL, cell_key: '37.4_-5.9' };
    const held = withMeasuredCell(withMeasuredCell(NO_MEASURED_CELLS, CELL), elsewhere);
    expect(Object.keys(held).sort()).toStrictEqual([CELL.cell_key, elsewhere.cell_key].sort());
  });

  it('discards a stored value it cannot read rather than repairing it', () => {
    expect(measuredCellsFrom({ [CELL.cell_key]: { hardiness_zone: '5a' } })).toStrictEqual(
      NO_MEASURED_CELLS,
    );
    expect(measuredCellsFrom('not a record at all')).toStrictEqual(NO_MEASURED_CELLS);
  });

  it('reads back what it wrote', () => {
    const held = withMeasuredCell(NO_MEASURED_CELLS, CELL);
    expect(measuredCellsFrom(JSON.parse(JSON.stringify(held)))).toStrictEqual(held);
  });
});
