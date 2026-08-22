import { climateCellSchema, type ClimateCell } from '@trellis/domain';
import { z } from 'zod';

/**
 * The climate cells this phone measured, kept because nothing else can state
 * them again.
 *
 * A cell is thirty years of daily temperatures fetched from the ERA5-Land
 * archive and reduced to frost percentiles, a hardiness figure and a soil gate.
 * Setting up derives one for the coordinate the gardener named, plans their
 * whole season against it, and hands it to `create_garden` so the account holds
 * the same measurement the plan was built from.
 *
 * **The season keeps the guarded reading, and the guarded reading is not a
 * measurement.** `plannedSeason` runs the terrain guard before it replays, and
 * what it stores is the cell it planned against: in mountain terrain that cell's
 * planting window has already been pulled in at both ends. `climate_cells`
 * records what the archive said, because the guard runs where a cell is read,
 * so writing the season's own cell there would run the guard twice on it. That
 * is why the measurement is kept here rather than read back off the season.
 *
 * **Re-deriving it later is not the same measurement.** `climateNormalWindow`
 * takes its thirty years from the year it is called in, so an archive read on
 * either side of a new year covers two different sets of years and answers with
 * two different sets of frost dates. A garden whose account row disagreed with
 * the plan on the phone would have its work moved the moment the engine took
 * over, with nothing the gardener could see to explain it, and the captain's
 * decision of 12 August 2026 is that a plan is never quietly rewritten. So the
 * measurement is carried rather than taken again. See `garden/catch-up.ts`,
 * which is the one thing waiting on it.
 *
 * Keyed on the cell key, because that is what a cell is a measurement of: a
 * coordinate rounded to a tenth of a degree, shared by every space of a garden
 * and by every garden near it. A gardener has one place, so this holds one
 * entry, and a gardener who sets up somewhere else adds a second.
 */

const measuredCellsSchema = z.record(z.string().min(1), climateCellSchema);

/** Every cell this phone has measured, by the key it measured for. */
export type MeasuredCells = z.infer<typeof measuredCellsSchema>;

/** Nothing measured, which is what a fresh install holds. */
export const NO_MEASURED_CELLS: MeasuredCells = {};

/**
 * What the log calls a place this handset kept no measurement for.
 *
 * A fixed phrase rather than a sentence, because it is what a maintainer greps
 * for, and one phrase rather than two because both writes that hand a garden to
 * the account refuse on the same fact. It is never drawn: no card in the design
 * system states this, which is what
 * `docs/design-requests/2026-08-18-a-garden-that-did-not-reach-the-account.md`
 * asks about.
 */
export const NO_MEASUREMENT = 'this handset holds no measured climate cell for that place';

/**
 * What the device holds, or nothing.
 *
 * A malformed value is discarded rather than repaired, which is the rule every
 * store in this app keeps. It costs the catch-up write for a garden that has
 * not reached the account, and costs a garden that already has nothing at all.
 *
 * @param stored - Whatever came off the device.
 * @returns The measurements.
 */
export function measuredCellsFrom(stored: unknown): MeasuredCells {
  const parsed = measuredCellsSchema.safeParse(stored);
  return parsed.success ? parsed.data : NO_MEASURED_CELLS;
}

/**
 * The measurements with this one in them.
 *
 * The newest reading of a key replaces the one before it. Two readings of one
 * coordinate are two runs of the same derivation over two archive windows, and
 * the newer one is the one the season standing on this phone was planned
 * against.
 *
 * @param current - The measurements as they stand.
 * @param cell - The cell as the phone derived it, before the terrain guard.
 * @returns The measurements to store.
 */
export function withMeasuredCell(current: MeasuredCells, cell: ClimateCell): MeasuredCells {
  return { ...current, [cell.cell_key]: cell };
}

/**
 * What this phone measured for one cell key, or null where it never did.
 *
 * @param measured - The measurements.
 * @param cellKey - The cell key the garden's place sits in.
 * @returns The measured cell, or null.
 */
export function measuredCellFor(measured: MeasuredCells, cellKey: string): ClimateCell | null {
  return measured[cellKey] ?? null;
}
