import { describe, expect, it } from 'vitest';

import { contactSheet, widestPanelLabel } from './contact-sheet.js';
import { DEVICE_HEIGHT, DEVICE_WIDTH } from './device.js';
import { cellGrid, comparePair, judgedMask } from './measure.js';
import { canvasOf, fill } from './raster.js';

/**
 * The sheet is what a person opens when they want to settle an argument, so the
 * two ways it can fail them are worth a test each.
 *
 * A label wider than the panel it sits over runs into the next panel and the
 * reader cannot tell which picture is which, which is the one thing the sheet
 * exists to make obvious. And every byte of it has to be a real byte: the drift
 * paint is mixed in by weight, and structural similarity runs from minus one, so
 * an unclamped weight overflowed the channel and wrapped round modulo 256. That
 * painted magenta specks through the worst part of every sheet on 2026-08-12,
 * which is exactly the part a reader is looking at.
 */
describe('the contact sheet', () => {
  /** The three pictures, made to disagree over the bottom half. */
  const proto = canvasOf(DEVICE_WIDTH, DEVICE_HEIGHT, [244, 240, 232]);
  const app = canvasOf(DEVICE_WIDTH, DEVICE_HEIGHT, [244, 240, 232]);
  fill(app, { x: 0, y: 380, width: DEVICE_WIDTH, height: 380 }, [10, 10, 12]);
  const maps = comparePair(proto, app);
  const cells = cellGrid(maps, judgedMask(maps.width, maps.height, []));

  /** One sheet of that pair, with a region taken out so the wash is drawn too. */
  const sheet = contactSheet({
    surface: 'tasks',
    counterpart: 'tasks',
    theme: 'light',
    width: DEVICE_WIDTH,
    proto,
    app,
    cells,
    excluded: [{ x: 0, y: 0, width: DEVICE_WIDTH, height: 120 }],
    summary: 'shape 0.500 colour 0.900 drifted',
  });

  it('gives each of the three panels room for its own label', () => {
    expect(widestPanelLabel()).toBeLessThanOrEqual(DEVICE_WIDTH);
  });

  it('is three panels wide and one panel tall', () => {
    expect(sheet.width).toBeGreaterThan(DEVICE_WIDTH * 3);
    expect(sheet.height).toBeGreaterThan(DEVICE_HEIGHT);
  });

  it('paints no colour that is not a real byte, so nothing wraps round', () => {
    const outside = [...sheet.rgb].filter(
      (value) => !Number.isInteger(value) || value < 0 || value > 255,
    );
    expect(outside).toEqual([]);
  });

  it('paints the drift, so the panel is not the app picture over again', () => {
    expect([...sheet.rgb].some((value) => value > 200)).toBe(true);
    expect(sheet.rgb).not.toEqual(app.rgb);
  });
});
