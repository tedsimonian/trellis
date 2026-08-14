/**
 * The measure itself: what "does this look like the same screen" is turned into
 * a number by.
 *
 * Two numbers rather than one, because the two ways a screen goes wrong are not
 * the same question and answering them with one figure loses both.
 *
 * **Structure** is structural similarity over Oklab lightness. It reads the
 * local mean, the local contrast and the correlation between the two pictures
 * rather than the difference between their pixels, so it is about where the
 * edges, the blocks and the type are rather than about which word is in them.
 * That is the half a raw per-pixel count gets wrong: the prototype is fixed at
 * Monday 13 April and the app reads the real clock, so the two will never carry
 * the same words and a measure that reported that as a failure would be switched
 * off inside a week.
 *
 * **Colour** is how far apart the two pictures are across Oklab's two colour
 * axes, pooled through the same window. Structure cannot see a colour swapped
 * for another of the same lightness, and the design system publishes a pair
 * exactly like that; `thresholds.ts` names it.
 *
 * What this is blind to is stated in `README.md` under "What the score is blind
 * to", and reading that before trusting a green run is the point of it.
 */

import { oklabPlanes } from './oklab.js';
import { add, at } from './plane.js';
import type { Raster } from './raster.js';
import { boundingBox, CELL, cellsAcross, contains, describeRegion, type Region } from './region.js';
import { ssimMap, windowed } from './ssim.js';
import {
  CELL_FLOOR,
  CHROMA_LIMIT,
  COLOUR_FLOOR,
  COLOUR_SAMPLE_SHARE,
  STRUCTURE_AGREES,
  STRUCTURE_FLOOR,
} from './thresholds.js';

/** The two agreements, at every pixel of a pair. */
export interface PairMaps {
  /** How wide both pictures are. */
  readonly width: number;
  /** How tall both are. */
  readonly height: number;
  /** Structural similarity at every pixel, 1 where the two agree. */
  readonly structure: Float64Array;
  /** How far apart the colours are at every pixel, in Oklab, 0 where they agree. */
  readonly colour: Float64Array;
}

/** What a run of the measure says about one part of a pair. */
export interface Score {
  /** The mean structural similarity over the pixels judged. */
  readonly structure: number;
  /**
   * How well the colours agree, over the pixels where the structure already
   * agrees, or null where too few of those were left to measure.
   */
  readonly colour: number | null;
  /** How many pixels were judged. */
  readonly judged: number;
  /** How many of those the colour was measured over. */
  readonly colourJudged: number;
}

/**
 * Compares two pictures, pixel by pixel, before anything is excluded.
 *
 * @param proto - The prototype's picture.
 * @param app - The app's picture.
 * @returns The two agreements at every pixel.
 * @throws {Error} When the two pictures are not the same rectangle.
 */
export function comparePair(proto: Raster, app: Raster): PairMaps {
  if (proto.width !== app.width || proto.height !== app.height) {
    throw new Error(
      `The prototype is ${proto.width} by ${proto.height} and the app is ${app.width} by ${app.height}. Both sides capture at the phone's own size and no scaling is allowed here, so one of the two pictures was taken at the wrong size.`,
    );
  }
  const { width, height } = proto;
  const first = oklabPlanes(proto);
  const second = oklabPlanes(app);
  return {
    width,
    height,
    structure: ssimMap(first.lightness, second.lightness, width, height),
    colour: colourDifference(first, second, width, height),
  };
}

/**
 * Turns a mean colour difference into an agreement between 0 and 1.
 *
 * The mean is taken first and the ramp applied to it, which is the way round
 * that matters. Ramping every pixel and then averaging makes the term saturate
 * on ordinary text: the cream the whole product is drawn on carries more chroma
 * than the limit itself, so one word moving over it would read as a colour that
 * had been changed outright. Averaging first asks the question the threshold is
 * about, which is how far apart the two pictures are on the whole.
 *
 * @param difference - The mean Oklab colour distance.
 * @returns 1 where the colours agree and 0 where they are a different colour.
 */
export function colourAgreementOf(difference: number): number {
  return Math.max(0, 1 - difference / CHROMA_LIMIT);
}

/**
 * How far apart two pictures are in colour, at every pixel.
 *
 * Pooled through the same window structural similarity uses, so that the
 * antialiasing along one glyph edge cannot carry a whole cell. Left as a
 * distance rather than turned into an agreement here, because the ramp belongs
 * after the average and not before it; `colourAgreementOf` says why.
 *
 * @param first - The prototype's planes.
 * @param second - The app's planes.
 * @param width - How wide both are.
 * @param height - How tall both are.
 * @returns The Oklab colour distance at every pixel, 0 where they match.
 */
function colourDifference(
  first: ReturnType<typeof oklabPlanes>,
  second: ReturnType<typeof oklabPlanes>,
  width: number,
  height: number,
): Float64Array {
  const apart = new Float64Array(first.green.length);
  for (let at = 0; at < apart.length; at += 1) {
    apart[at] = Math.hypot(
      (first.green[at] ?? 0) - (second.green[at] ?? 0),
      (first.blue[at] ?? 0) - (second.blue[at] ?? 0),
    );
  }
  return windowed(apart, width, height);
}

/**
 * The pixels a run is allowed to judge.
 *
 * @param width - How wide the picture is.
 * @param height - How tall it is.
 * @param excluded - The regions the divergence register takes out.
 * @returns One byte a pixel, 1 where the pixel is judged.
 */
export function judgedMask(width: number, height: number, excluded: readonly Region[]): Uint8Array {
  const mask = new Uint8Array(width * height).fill(1);
  for (const region of excluded) {
    for (let y = Math.max(0, region.y); y < Math.min(height, region.y + region.height); y += 1) {
      mask.fill(
        0,
        y * width + Math.max(0, region.x),
        y * width + Math.min(width, region.x + region.width),
      );
    }
  }
  return mask;
}

/**
 * Averages both agreements over whichever pixels a mask allows.
 *
 * @param maps - The two agreements at every pixel.
 * @param mask - One byte a pixel, 1 where the pixel is judged.
 * @returns The two means and how many pixels went into them.
 */
function scoreOver(maps: PairMaps, mask: Uint8Array): Score {
  let structure = 0;
  let colour = 0;
  let judged = 0;
  let colourJudged = 0;
  for (let at = 0; at < mask.length; at += 1) {
    if (mask[at] !== 1) continue;
    const agreement = maps.structure[at] ?? 0;
    structure += agreement;
    judged += 1;
    if (agreement < STRUCTURE_AGREES) continue;
    colour += maps.colour[at] ?? 0;
    colourJudged += 1;
  }
  if (judged === 0) return { structure: 1, colour: null, judged: 0, colourJudged: 0 };
  return {
    structure: structure / judged,
    colour: measurableColour(colour, colourJudged, judged),
    judged,
    colourJudged,
  };
}

/**
 * The colour agreement, where enough of the picture agreed structurally to have
 * one.
 *
 * @param total - The colour distances summed over the agreeing pixels.
 * @param agreeing - How many pixels agreed structurally.
 * @param judged - How many pixels were judged at all.
 * @returns The agreement, or null when there is too little of the picture left.
 */
function measurableColour(total: number, agreeing: number, judged: number): number | null {
  if (agreeing < judged * COLOUR_SAMPLE_SHARE) return null;
  return colourAgreementOf(total / agreeing);
}

/**
 * Averages both agreements over one region and nothing else.
 *
 * This is how a register entry is checked for being stale: an entry that
 * excludes a region the two sides now agree about is excusing nothing, and a
 * stale exemption silently hides the next real defect in the same place.
 *
 * @param maps - The two agreements at every pixel.
 * @param region - The part of the screen to score, or null for the whole of it.
 * @returns The two means and how many pixels went into them.
 */
export function scoreInside(maps: PairMaps, region: Region | null): Score {
  const inside = new Uint8Array(maps.width * maps.height);
  for (let y = 0; y < maps.height; y += 1) {
    for (let x = 0; x < maps.width; x += 1) {
      if (region === null || contains(region, x, y)) inside[y * maps.width + x] = 1;
    }
  }
  return scoreOver(maps, inside);
}

/** The screen broken into the smallest boxes worth naming. */
export interface CellGrid {
  /** How many cells across. */
  readonly columns: number;
  /** How many cells down. */
  readonly rows: number;
  /** The worse of the two agreements in each cell, or NaN where none was judged. */
  readonly score: Float64Array;
}

/**
 * Folds the pixels into cells, so that a difference can be pointed at.
 *
 * A cell is scored the way a whole picture is: both means are taken over the
 * cell's own judged pixels, the colour mean goes through the same ramp, and the
 * lower of the two is the one that binds.
 *
 * @param maps - The two agreements at every pixel.
 * @param mask - One byte a pixel, 1 where the pixel is judged.
 * @returns One score a cell.
 */
export function cellGrid(maps: PairMaps, mask: Uint8Array): CellGrid {
  const columns = cellsAcross(maps.width);
  const rows = cellsAcross(maps.height);
  return { columns, rows, score: cellScores(cellSums(maps, mask, columns, rows), columns * rows) };
}

/** What one cell has taken in, before it is turned into a score. */
interface CellSums {
  /** The structural agreements added up, cell by cell. */
  readonly structure: Float64Array;
  /** The colour distances added up, cell by cell. */
  readonly colour: Float64Array;
  /** How many judged pixels went into each cell. */
  readonly counted: Float64Array;
}

/**
 * Adds every judged pixel into the cell it falls in.
 *
 * @param maps - The two agreements at every pixel.
 * @param mask - One byte a pixel, 1 where the pixel is judged.
 * @param columns - How many cells across the picture is.
 * @param rows - How many cells down it is.
 * @returns The three running totals.
 */
function cellSums(maps: PairMaps, mask: Uint8Array, columns: number, rows: number): CellSums {
  const sums: CellSums = {
    structure: new Float64Array(columns * rows),
    colour: new Float64Array(columns * rows),
    counted: new Float64Array(columns * rows),
  };
  for (let y = 0; y < maps.height; y += 1) {
    for (let x = 0; x < maps.width; x += 1) {
      const pixel = y * maps.width + x;
      if (mask[pixel] !== 1) continue;
      const cell = Math.floor(y / CELL) * columns + Math.floor(x / CELL);
      add(sums.structure, cell, at(maps.structure, pixel));
      add(sums.colour, cell, at(maps.colour, pixel));
      add(sums.counted, cell, 1);
    }
  }
  return sums;
}

/**
 * Turns each cell's totals into the one score it is judged on.
 *
 * A cell is worth the lower of its two means, because a cell that agrees about
 * shape and disagrees about colour has still drifted. A cell no judged pixel
 * fell in is not a number, which is what keeps an excused region out of the
 * account rather than counting it as a pass.
 *
 * @param sums - The running totals.
 * @param cells - How many cells there are.
 * @returns One score a cell.
 */
function cellScores(sums: CellSums, cells: number): Float64Array {
  const score = new Float64Array(cells);
  for (let cell = 0; cell < cells; cell += 1) {
    const inside = at(sums.counted, cell);
    score[cell] =
      inside === 0
        ? Number.NaN
        : Math.min(
            at(sums.structure, cell) / inside,
            colourAgreementOf(at(sums.colour, cell) / inside),
          );
  }
  return score;
}

/**
 * Which cells fell through the cell floor.
 *
 * @param grid - The cells.
 * @returns Their column and row indices, in reading order.
 */
function driftedCells(grid: CellGrid): readonly { column: number; row: number }[] {
  const drifted: { column: number; row: number }[] = [];
  for (let cell = 0; cell < grid.score.length; cell += 1) {
    if (at(grid.score, cell) < CELL_FLOOR) {
      drifted.push({ column: cell % grid.columns, row: Math.floor(cell / grid.columns) });
    }
  }
  return drifted;
}

/** What a pair is called once it has been measured. */
export type Verdict = 'matches' | 'drifted';

/**
 * Whether a score clears both floors.
 *
 * @param score - The two means.
 * @returns The verdict.
 */
export function verdictOf(score: Score): Verdict {
  const colourClears = score.colour === null || score.colour >= COLOUR_FLOOR;
  return score.structure >= STRUCTURE_FLOOR && colourClears ? 'matches' : 'drifted';
}

/** Everything one pair of pictures is judged to be. */
export interface PairMeasurement extends Score {
  /** How wide both pictures were. */
  readonly width: number;
  /** How tall both were. */
  readonly height: number;
  /** Whether the pair clears both floors. */
  readonly verdict: Verdict;
  /** The share of judged cells that fell through the cell floor. */
  readonly driftedShare: number;
  /** The smallest box holding every drifted cell, or null when none did. */
  readonly concentration: Region | null;
  /** Where the difference is, in a sentence. */
  readonly where: string;
  /** The cells, for the contact sheet to paint. */
  readonly cells: CellGrid;
}

/**
 * Counts the cells that hold a judged pixel.
 *
 * @param grid - The cells.
 * @returns How many were judged.
 */
function judgedCells(grid: CellGrid): number {
  let judged = 0;
  for (const score of grid.score) if (!Number.isNaN(score)) judged += 1;
  return judged;
}

/**
 * What share of a picture the register left for the run to judge.
 *
 * A pair excused in part still prints a score, and a score taken over a
 * fraction of a screen is a weaker claim than the same score over the whole of
 * one. So the share travels with the figures rather than being buried in the
 * account of the exclusions further down the report.
 *
 * @param measurement - The scores.
 * @returns The share, between 0 and 1.
 */
export function judgedShare(measurement: PairMeasurement): number {
  return measurement.judged / (measurement.width * measurement.height);
}

/**
 * Judges a whole pair, once the register has said what not to judge.
 *
 * @param maps - The two agreements at every pixel.
 * @param excluded - The regions the divergence register takes out.
 * @returns The scores, the verdict and where the difference is.
 */
export function measurePair(maps: PairMaps, excluded: readonly Region[]): PairMeasurement {
  const mask = judgedMask(maps.width, maps.height, excluded);
  const score = scoreOver(maps, mask);
  const cells = cellGrid(maps, mask);
  const drifted = driftedCells(cells);
  const judged = judgedCells(cells);
  const concentration = boundingBox(drifted);
  return {
    ...score,
    width: maps.width,
    height: maps.height,
    verdict: verdictOf(score),
    driftedShare: judged === 0 ? 0 : drifted.length / judged,
    concentration,
    where: describeRegion(concentration, maps.width, maps.height),
    cells,
  };
}
