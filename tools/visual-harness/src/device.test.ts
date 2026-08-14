import { describe, expect, it } from 'vitest';

import { captureFileName, deviceSide, THEMES, type Side } from './device.js';

/**
 * The file-naming rule, which is what makes a comparison possible at all.
 *
 * Three kinds of side now, and the naming is the whole of the contract between
 * them: a reviewer puts two pictures side by side by swapping one word, and the
 * worker building the comparison finds them by that word too.
 *
 * The device side carries the width it is of rather than being one word,
 * because a phone has as many screens as it has, the captain's has two, and
 * they are 707dp and 369dp against the 412dp the design system draws. One
 * `device` label would have had the second screen quietly overwrite the first.
 */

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
