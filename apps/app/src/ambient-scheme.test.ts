import { tokens } from '@trellis/design-tokens';
import { sunlightCeiling } from '@trellis/design-tokens/sunlight';
import { describe, expect, it } from 'vitest';

import {
  allowedOverride,
  ambientFromBrightness,
  nextOverride,
  resolveScheme,
  DARK_BELOW_LUX,
  LIGHT_ABOVE_LUX,
  type AmbientOverride,
  type AmbientReading,
} from './ambient-scheme';
import { BRIGHT_LIGHT_VALUES } from './bright-light';
import { THEME_CHOICE_VALUES } from './theme-choice';

/** A lux reading, which is what Android's light sensor produces. */
function lux(value: number): AmbientReading {
  return { kind: 'illuminance', lux: value };
}

/** Every reading through the rule in order, starting from nothing known. */
function overrideAfter(readings: readonly AmbientReading[]): AmbientOverride {
  return readings.reduce<AmbientOverride>(
    (override, reading) => nextOverride(override, reading),
    null,
  );
}

describe('the threshold the app switches at', () => {
  it('sits at or below the illuminance the dark palette was measured to give out at', () => {
    expect(LIGHT_ABOVE_LUX).toBeLessThanOrEqual(sunlightCeiling.dark.lux);
  });

  it('is the design system own threshold, because that already sits under the measurement', () => {
    expect(tokens.theme.autoLightAboveLux).toBeLessThanOrEqual(sunlightCeiling.dark.lux);
    expect(LIGHT_ABOVE_LUX).toBe(tokens.theme.autoLightAboveLux);
  });

  it('leaves a gap before the app comes back to dark', () => {
    expect(DARK_BELOW_LUX).toBeLessThan(LIGHT_ABOVE_LUX);
  });
});

describe('dark above its ceiling', () => {
  // The definition of the ceiling is that the palette stops meeting its floors
  // above it, so drawing dark there is drawing something that cannot be read.
  it('is never drawn, whatever the gardener chose and whatever the phone says', () => {
    const above = [
      sunlightCeiling.dark.lux + 1,
      sunlightCeiling.dark.lux * 2,
      tokens.sunlight.cases[3].lux,
    ];

    for (const reading of above) {
      for (const choice of THEME_CHOICE_VALUES) {
        for (const systemScheme of ['light', 'dark'] as const) {
          const override = nextOverride('light', lux(reading));
          expect(resolveScheme(choice, systemScheme, override)).toBe('light');
        }
      }
    }
  });

  it('is not drawn on the way up either, whatever the app was showing before', () => {
    const climb = [lux(200), lux(2_000), lux(9_000), lux(sunlightCeiling.dark.lux + 1)];
    expect(resolveScheme('dark', 'dark', overrideAfter(climb))).toBe('light');
  });
});

describe('the gap between the two thresholds', () => {
  it('holds the app light on the way down until the reading is properly dim', () => {
    const stepUnderATree = [lux(20_000), lux(6_000)];
    expect(overrideAfter(stepUnderATree)).toBe('light');
    expect(resolveScheme('dark', 'dark', overrideAfter(stepUnderATree))).toBe('light');
  });

  it('returns to the setting once the reading falls below the lower threshold', () => {
    const backIndoors = [lux(20_000), lux(6_000), lux(DARK_BELOW_LUX - 1)];
    expect(overrideAfter(backIndoors)).toBeNull();
    expect(resolveScheme('dark', 'light', overrideAfter(backIndoors))).toBe('dark');
  });

  it('never forces dark on a dim reading, because a dim room is not an argument', () => {
    expect(overrideAfter([lux(0)])).toBeNull();
    expect(resolveScheme('light', 'dark', overrideAfter([lux(0)]))).toBe('light');
  });
});

describe('the iOS proxy', () => {
  // iOS publishes no ambient light sensor and no way to ask whether the phone is
  // adjusting its own brightness, so this is what every read on that platform
  // comes back as today.
  it('makes no reading when the phone cannot say it is adjusting its own brightness', () => {
    expect(ambientFromBrightness(false, 0.99)).toStrictEqual({ kind: 'unavailable' });
  });

  it('makes no reading when the brightness itself could not be read', () => {
    expect(ambientFromBrightness(true, null)).toStrictEqual({ kind: 'unavailable' });
  });

  it('reads a bright panel under auto-brightness as the phone fighting the sun', () => {
    const reading = ambientFromBrightness(true, tokens.theme.autoLightAboveBrightness + 0.05);
    expect(nextOverride(null, reading)).toBe('light');
  });

  it('reads a dim panel under auto-brightness as no reason to override anything', () => {
    const reading = ambientFromBrightness(true, tokens.theme.autoLightAboveBrightness - 0.05);
    expect(nextOverride('light', reading)).toBeNull();
  });
});

describe('a failed ambient read', () => {
  // The captain's decision, recorded 2026-08-09: on iOS the manual theme setting
  // stays authoritative when the ambient-light proxy fails. No guessing, and no
  // silent switch.
  it('leaves an explicit choice of dark exactly where the gardener put it', () => {
    const failed = ambientFromBrightness(false, null);
    expect(resolveScheme('dark', 'light', nextOverride(null, failed))).toBe('dark');
  });

  it('leaves an explicit choice of light alone too, against a dark phone', () => {
    const failed = ambientFromBrightness(false, null);
    expect(resolveScheme('light', 'dark', nextOverride(null, failed))).toBe('light');
  });

  it('does not fall back to the phone appearance when the gardener chose for themselves', () => {
    for (const systemScheme of ['light', 'dark'] as const) {
      expect(resolveScheme('dark', systemScheme, nextOverride(null, { kind: 'unavailable' }))).toBe(
        'dark',
      );
      expect(
        resolveScheme('light', systemScheme, nextOverride(null, { kind: 'unavailable' })),
      ).toBe('light');
    }
  });

  it('drops an override the app was already holding, rather than keeping a stale one', () => {
    const outThenBlind = [lux(20_000), { kind: 'unavailable' } as const];
    expect(overrideAfter(outThenBlind)).toBeNull();
    expect(resolveScheme('dark', 'light', overrideAfter(outThenBlind))).toBe('dark');
  });

  it('still follows the phone for a gardener who chose to follow the phone', () => {
    const failed: AmbientReading = { kind: 'unavailable' };
    expect(resolveScheme('system', 'dark', nextOverride(null, failed))).toBe('dark');
    expect(resolveScheme('system', 'light', nextOverride(null, failed))).toBe('light');
  });
});

describe('the gardener who said no to being overruled', () => {
  /**
   * `foundations-dark-theme.html` gives the bright-light row two answers and
   * argues out loud for the second: "a rule nobody can turn off is a product
   * deciding it knows better than the person holding the phone". Everything
   * behind the rule is a model of a panel rather than a measurement of one
   * gardener's eyes, and the same card says plainly that saying no is allowed to
   * be the wrong answer.
   */
  it('draws the palette they asked for, in light the rule would have overruled them in', () => {
    const inTheSun = overrideAfter([lux(LIGHT_ABOVE_LUX + 1)]);

    expect(inTheSun).toBe('light');
    expect(resolveScheme('dark', 'light', allowedOverride('keeps_your_theme', inTheSun))).toBe(
      'dark',
    );
    expect(resolveScheme('dark', 'light', allowedOverride('switches_to_light', inTheSun))).toBe(
      'light',
    );
  });

  it('changes nothing whatever for a gardener the light was not overruling', () => {
    // The card: "Bright light on a gardener who is already in light overrules
    // nobody." There is nothing to gate, so both answers draw the same palette.
    for (const answer of BRIGHT_LIGHT_VALUES) {
      expect(
        resolveScheme('light', 'dark', allowedOverride(answer, overrideAfter([lux(60_000)]))),
      ).toBe('light');
      expect(resolveScheme('system', 'dark', allowedOverride(answer, null))).toBe('dark');
    }
  });

  it('lets the light decide again the moment they say yes, rather than a stale reading', () => {
    // What the answer gates is whether the override decides anything, and never
    // whether the sensor is listened to: the reading keeps following the light
    // either way, so moving the row back is settled by the light the gardener is
    // standing in now.
    const indoors = overrideAfter([lux(LIGHT_ABOVE_LUX + 1), lux(DARK_BELOW_LUX - 1)]);
    const outdoors = overrideAfter([lux(DARK_BELOW_LUX - 1), lux(LIGHT_ABOVE_LUX + 1)]);

    expect(resolveScheme('dark', 'light', allowedOverride('switches_to_light', indoors))).toBe(
      'dark',
    );
    expect(resolveScheme('dark', 'light', allowedOverride('switches_to_light', outdoors))).toBe(
      'light',
    );
  });
});
