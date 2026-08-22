import { describe, expect, it } from 'vitest';

import {
  captureFileName,
  DEVICE_HEIGHT,
  DEVICE_WIDTH,
  deviceSide,
  DRAWN_FRAME,
  frameFrom,
  readCaptureFileName,
  THEMES,
  type Side,
} from './device.js';

/**
 * A picture's file name is what carries both axes a run cannot be told about,
 * so it is the one thing that has to round trip.
 *
 * Three kinds of side now, and the naming is the whole of the contract between
 * them: a reviewer puts two pictures side by side by swapping one word, and the
 * worker building the comparison finds them by that word too.
 *
 * The device side carries the width it is of rather than being one word,
 * because a phone has as many screens as it has, the captain's has two, and
 * they are 707dp and 369dp against the 412dp the design system draws. One
 * `device` label would have had the second screen quietly overwrite the first.
 *
 * The two browser sides carry width the other way round, because both of them
 * are drawn at a width that was asked for rather than measured off a panel. The
 * drawn width is the bare name every existing picture already has, and any
 * other width is written after an `@`, so a run discovers which widths a
 * directory holds rather than being told.
 *
 * The tiers themselves are a design decision that has not been made, so nothing
 * here names one.
 */

/** A width that is not the drawn one: the captain's handset, unfolded. */
const UNFOLDED = 707;

/** Every kind of side a picture can come from, which is what the rule keeps apart. */
const SIDES: readonly Side[] = ['proto', 'app', deviceSide(707), deviceSide(369)];

describe('the name a capture is written under', () => {
  it.each(SIDES)('names the surface, the palette and the %s side', (side) => {
    expect(captureFileName('garden-foot', 'dark', side)).toBe(`garden-foot.dark.${side}.png`);
  });

  it('names a phone screen by the width it is of, measured rather than chosen', () => {
    expect(deviceSide(707)).toBe('device-707dp');
    expect(deviceSide(369)).toBe('device-369dp');
    expect(deviceSide(411.5)).toBe('device-412dp');
  });

  it('gives every side and palette of one surface a file of its own', () => {
    const names = SIDES.flatMap((side) =>
      THEMES.map((theme) => captureFileName('tasks', theme, side)),
    );
    expect(new Set(names).size).toBe(names.length);
  });

  it('differs by one word between two sides of the same picture', () => {
    expect(captureFileName('tasks', 'light', deviceSide(707)).replace('device-707dp', 'app')).toBe(
      captureFileName('tasks', 'light', 'app'),
    );
  });
});

describe('what a picture is called', () => {
  it('leaves the drawn width out, so every picture already taken keeps its name', () => {
    expect(captureFileName('tasks', 'light', 'app')).toBe('tasks.light.app.png');
    expect(captureFileName('tasks', 'light', 'app', DEVICE_WIDTH)).toBe('tasks.light.app.png');
  });

  it('writes any other width after an at sign', () => {
    expect(captureFileName('tasks', 'dark', 'proto', UNFOLDED)).toBe('tasks@707.dark.proto.png');
  });

  it('reads back everything it wrote', () => {
    for (const theme of THEMES) {
      for (const side of ['proto', 'app'] as const) {
        for (const width of [DEVICE_WIDTH, UNFOLDED]) {
          const file = captureFileName('garden-allotment-quiets', theme, side, width);
          expect(readCaptureFileName(file)).toEqual({
            surface: 'garden-allotment-quiets',
            theme,
            side,
            width,
          });
        }
      }
    }
  });

  it('reads a picture with no width as the drawn one', () => {
    expect(readCaptureFileName('you.dark.proto.png')?.width).toBe(DEVICE_WIDTH);
  });

  it('answers nothing for a file that is not one of ours', () => {
    expect(readCaptureFileName('index.html')).toBeNull();
    expect(readCaptureFileName('you.light.compare.png')).toBeNull();
    expect(readCaptureFileName('you.light.app.jpg')).toBeNull();
    expect(readCaptureFileName('you.purple.app.png')).toBeNull();
  });

  it('answers nothing for a phone picture, which no comparison reads', () => {
    expect(readCaptureFileName(captureFileName('tasks', 'light', deviceSide(707)))).toBeNull();
  });
});

describe('the drawn frame', () => {
  it('is the one the design system draws, and is never assumed of anything else', () => {
    expect([DEVICE_WIDTH, DEVICE_HEIGHT]).toEqual([412, 812]);
    expect(DRAWN_FRAME).toStrictEqual({ width: DEVICE_WIDTH, height: DEVICE_HEIGHT });
  });
});

describe('a frame asked for on the command line', () => {
  it('takes the drawn height where only a width was named', () => {
    expect(frameFrom('360')).toStrictEqual({ width: 360, height: DEVICE_HEIGHT });
  });

  it('takes both figures, because a panel laid down is a different height', () => {
    expect(frameFrom('823x707')).toStrictEqual({ width: 823, height: 707 });
  });

  it('reads a frame with space around it, which a comma separated list leaves', () => {
    expect(frameFrom(' 707 ')).toStrictEqual({ width: 707, height: DEVICE_HEIGHT });
  });

  it('refuses anything that is not a frame, rather than photographing a guess', () => {
    for (const asked of ['', 'wide', '412x', 'x812', '0', '412x0', '-412', '41.2']) {
      expect(() => frameFrom(asked)).toThrow('A capture frame is written');
    }
  });
});
