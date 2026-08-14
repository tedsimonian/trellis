/**
 * One picture a reviewer can settle an argument with.
 *
 * The prototype, the app and where the two differ, side by side at the phone's
 * own size, in that order and labelled. It is written for every pair that
 * drifted, and it is meant to be opened on its own as well as from the report,
 * which is why the words are in the picture rather than only around it.
 *
 * The difference panel is the app's own picture drained of its colour with the
 * disagreement painted back over it. Painting the difference alone would answer
 * "how much" and never "of what", and a reviewer needs to see which card moved.
 */

import { GLYPH_ADVANCE, GLYPH_HEIGHT, GLYPH_WIDTH, glyphPixel, textWidth } from './font.js';
import { oklabOfBytes } from './oklab.js';
import type { CellGrid } from './measure.js';
import { canvasOf, CHANNELS, draw, fill, type Canvas, type Raster } from './raster.js';
import { CELL, type Region } from './region.js';
import { CELL_FLOOR } from './thresholds.js';

/** The sheet's own background. Dark, so that both palettes sit on it evenly. */
const SHEET = [22, 22, 24] as const;

/** What the sheet writes its words in. */
const INK = [232, 230, 226] as const;

/** What a quieter word is written in, such as a panel's own label. */
const QUIET_INK = [150, 148, 144] as const;

/** What a disagreement is painted in. Warm, so it reads against a drained panel. */
const DRIFT = [226, 74, 46] as const;

/** What a region the register excluded is washed with. Cool, so it is not drift. */
const EXCLUDED = [58, 96, 132] as const;

/** How far apart two hatch lines are over an excluded region, in pixels. */
const HATCH_PITCH = 8;

/** The margin around everything, in pixels. */
const MARGIN = 16;

/** The gap between two panels, in pixels. */
const GUTTER = 12;

/** How many bitmap pixels one drawn pixel of the heading takes. */
const HEADING_SCALE = 2;

/** How many bitmap pixels one drawn pixel of a panel label takes. */
const LABEL_SCALE = 2;

/** The gap under a line of text, in pixels. */
const LINE_GAP = 8;

/** How much of the app's own lightness survives into the difference panel. */
const DRAINED_WEIGHT = 0.45;

/** What the drained panel is mixed towards, so the paint over it stays readable. */
const DRAINED_BASE = 255;

/** The three panels, in the order the sheet draws them. */
const PANEL_LABELS = ['PROTOTYPE', 'APP', 'DIFFERENCE (RED IS DRIFT)'] as const;

/** Everything a sheet needs to draw itself. */
export interface SheetSubject {
  /** The pair's name, which is the app surface's name. */
  readonly surface: string;
  /** The prototype surface it was judged against. */
  readonly counterpart: string;
  /** The palette both were drawn in. */
  readonly theme: string;
  /** The width both were captured at. */
  readonly width: number;
  /** The prototype's picture. */
  readonly proto: Raster;
  /** The app's picture. */
  readonly app: Raster;
  /** The cells, which is what the difference panel paints. */
  readonly cells: CellGrid;
  /** The regions the register took out of the judgement. */
  readonly excluded: readonly Region[];
  /** The heading's second line: the scores and the verdict. */
  readonly summary: string;
}

/**
 * Draws one line of text onto a canvas.
 *
 * @param canvas - What is drawn onto.
 * @param text - The line, which is upper cased on the way in.
 * @param left - Where its left edge goes.
 * @param top - Where its top edge goes.
 * @param scale - How many pixels one bitmap pixel takes.
 * @param colour - What to paint it in.
 */
function label(
  canvas: Canvas,
  text: string,
  left: number,
  top: number,
  scale: number,
  colour: readonly number[],
): void {
  const upper = text.toUpperCase();
  // Walked by code unit rather than by code point on purpose. The face is a
  // 5 by 7 bitmap of the ASCII a sheet's own words are written in, so anything
  // outside it has no glyph to draw either way, and a code point walk would
  // only make an unrenderable character take one cell instead of two.
  for (let index = 0; index < upper.length; index += 1) {
    const character = upper[index] ?? ' ';
    const originX = left + index * GLYPH_ADVANCE * scale;
    for (let y = 0; y < GLYPH_HEIGHT; y += 1) {
      for (let x = 0; x < GLYPH_WIDTH; x += 1) {
        if (!glyphPixel(character, x, y)) continue;
        fill(
          canvas,
          { x: originX + x * scale, y: top + y * scale, width: scale, height: scale },
          colour,
        );
      }
    }
  }
}

/**
 * The app's picture with its colour drained, as the difference panel's ground.
 *
 * @param app - The app's picture.
 * @returns A grey copy of it.
 */
function drained(app: Raster): Canvas {
  const canvas = canvasOf(app.width, app.height, SHEET);
  for (let pixel = 0; pixel < app.width * app.height; pixel += 1) {
    const at = pixel * CHANNELS;
    const [lightness] = oklabOfBytes(app.rgb[at] ?? 0, app.rgb[at + 1] ?? 0, app.rgb[at + 2] ?? 0);
    const value = Math.round(
      DRAINED_BASE * (1 - DRAINED_WEIGHT) + DRAINED_BASE * DRAINED_WEIGHT * lightness,
    );
    canvas.rgb.fill(value, at, at + CHANNELS);
  }
  return canvas;
}

/**
 * Mixes one colour into a pixel.
 *
 * @param canvas - What is drawn onto.
 * @param at - The first byte of the pixel.
 * @param colour - The colour to mix in.
 * @param weight - How much of it, which is held to between 0 and 1.
 *
 * The weight is clamped rather than trusted. Structural similarity runs from
 * minus one to one, not from zero, so a cell the two sides disagree about
 * outright produces a weight above one; before it was clamped that overshot
 * every channel past 255 and the byte array wrapped it round, which painted
 * bright magenta specks through the worst part of every sheet.
 */
function tint(canvas: Canvas, at: number, colour: readonly number[], weight: number): void {
  const mix = Math.min(1, Math.max(0, weight));
  for (let channel = 0; channel < CHANNELS; channel += 1) {
    const was = canvas.rgb[at + channel] ?? 0;
    canvas.rgb[at + channel] = Math.round(was * (1 - mix) + (colour[channel] ?? 0) * mix);
  }
}

/**
 * Paints every cell that fell through the cell floor.
 *
 * The further a cell fell, the heavier the paint, so a card that moved reads
 * louder than one word that changed.
 *
 * @param canvas - The drained panel.
 * @param cells - The cells.
 */
function paintDrift(canvas: Canvas, cells: CellGrid): void {
  for (let y = 0; y < canvas.height; y += 1) {
    for (let x = 0; x < canvas.width; x += 1) {
      const cell = Math.floor(y / CELL) * cells.columns + Math.floor(x / CELL);
      const score = cells.score[cell] ?? Number.NaN;
      if (Number.isNaN(score) || score >= CELL_FLOOR) continue;
      tint(canvas, (y * canvas.width + x) * CHANNELS, DRIFT, (CELL_FLOOR - score) / CELL_FLOOR);
    }
  }
}

/** How much of the wash colour an excluded region takes. */
const EXCLUDED_WEIGHT = 0.22;

/** How much of the wash colour one hatch line takes. */
const HATCH_WEIGHT = 0.5;

/**
 * Washes and hatches the regions the register took out.
 *
 * Hatched rather than blanked, because a reader has to be able to see both that
 * the region was not judged and what was in it.
 *
 * @param canvas - The drained panel.
 * @param excluded - The regions.
 */
function paintExcluded(canvas: Canvas, excluded: readonly Region[]): void {
  for (const region of excluded) {
    for (
      let y = Math.max(0, region.y);
      y < Math.min(canvas.height, region.y + region.height);
      y += 1
    ) {
      for (
        let x = Math.max(0, region.x);
        x < Math.min(canvas.width, region.x + region.width);
        x += 1
      ) {
        const hatched = (x + y) % HATCH_PITCH === 0;
        tint(
          canvas,
          (y * canvas.width + x) * CHANNELS,
          EXCLUDED,
          hatched ? HATCH_WEIGHT : EXCLUDED_WEIGHT,
        );
      }
    }
  }
}

/**
 * The difference panel: what the app drew, drained, with the disagreement on it.
 *
 * @param subject - The pair.
 * @returns The panel.
 */
function differencePanel(subject: SheetSubject): Canvas {
  const canvas = drained(subject.app);
  paintDrift(canvas, subject.cells);
  paintExcluded(canvas, subject.excluded);
  return canvas;
}

/** How tall the heading block is, worked out from the two lines in it. */
const HEADING_HEIGHT = GLYPH_HEIGHT * HEADING_SCALE + LINE_GAP + GLYPH_HEIGHT * LABEL_SCALE;

/** How tall a panel's own label strip is. */
const LABEL_HEIGHT = GLYPH_HEIGHT * LABEL_SCALE + LINE_GAP;

/**
 * Draws the whole sheet.
 *
 * @param subject - The pair, its cells and its exclusions.
 * @returns The sheet, ready to be written.
 */
export function contactSheet(subject: SheetSubject): Canvas {
  const panels = [subject.proto, subject.app, differencePanel(subject)];
  const panelWidth = subject.proto.width;
  const width = MARGIN * 2 + panelWidth * panels.length + GUTTER * (panels.length - 1);
  const height = MARGIN * 2 + HEADING_HEIGHT + LINE_GAP + LABEL_HEIGHT + subject.proto.height;
  const canvas = canvasOf(width, height, SHEET);

  const title = `${subject.surface} ${subject.theme} ${subject.width} against ${subject.counterpart}`;
  label(canvas, title, MARGIN, MARGIN, HEADING_SCALE, INK);
  label(
    canvas,
    subject.summary,
    MARGIN,
    MARGIN + GLYPH_HEIGHT * HEADING_SCALE + LINE_GAP,
    LABEL_SCALE,
    QUIET_INK,
  );

  const labelTop = MARGIN + HEADING_HEIGHT + LINE_GAP;
  for (const [index, panel] of panels.entries()) {
    const left = MARGIN + index * (panelWidth + GUTTER);
    label(canvas, PANEL_LABELS[index] ?? '', left, labelTop, LABEL_SCALE, QUIET_INK);
    draw(canvas, panel, left, labelTop + LABEL_HEIGHT);
  }
  return canvas;
}

/**
 * How wide the widest of the three panel labels is, for the test that proves
 * a label fits the panel it sits over.
 *
 * @returns The width in pixels.
 */
export function widestPanelLabel(): number {
  return Math.max(...PANEL_LABELS.map((text) => textWidth(text) * LABEL_SCALE));
}
