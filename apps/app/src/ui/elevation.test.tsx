import { render, screen } from '@testing-library/react-native';
import { tokens, type ColorScheme } from '@trellis/design-tokens';
import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import type { JsonNode } from 'test-renderer';
import { describe, expect, it, vi } from 'vitest';

import type { CompletionPicker } from '../day/completion';
import { METRIC, taskOf } from '../day/season.test-helper';
import { ThemeProvider } from '../theme';
import { DayPickerSheet } from './day-picker';
import { elevationOn, type ElevationToken } from './elevation';
import { TaskCard } from './task-card';

/**
 * The two surfaces in this app that float, proved to carry one half of their
 * shadow token and not both.
 *
 * Drift D21 of the conformance audit: the task card and the day picker's sheet
 * each set the Android half and the iOS half unconditionally. It cost nothing on
 * either platform, because each one silently drops the other's half, and that is
 * exactly why it would have gone on being wrong: the first person to tune an
 * offset would have tuned it in the half their phone throws away.
 *
 * So both halves are proved by name, and then the surfaces are drawn and read.
 * This suite runs as Android, per `vitest.config.ts`, which is the platform the
 * app builds for; the iOS half is proved from the token document rather than
 * from a render, because there is no iOS build to render it on yet.
 */

/** The palette the surfaces are drawn in. Neither shadow half depends on it. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, stated rather than resolved. `theme.test.tsx` proves the theme itself. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The four steps the system defines, checked against the token document below. */
const STEPS: readonly ElevationToken[] = ['flat', 'raised', 'sheet', 'moment'];

/** No shadow in this product is cast sideways, so the offset is vertical only. */
const NO_SIDEWAYS_OFFSET = 0;

/** A job whose window is open on the day it is drawn, which is the plain case. */
const TASK = taskOf({ id: 'stake.the.tomato', from: '2027-06-01', to: '2027-06-08' });

/** The instant that card is drawn at, inside its own window. */
const AT = new Date('2027-06-03T09:00:00.000Z');

/** One day to choose from, which is all the sheet needs to draw itself. */
const PICKER: CompletionPicker = {
  question: 'Which day did you put the support in?',
  rows: [{ date: '2027-06-02', label: 'Yesterday', detail: 'Wednesday 2 June' }],
  boundary: 'The list stops there.',
};

/**
 * Every style in a drawn tree, flattened the way React Native resolves one.
 *
 * @param node - A node of the rendered tree, or the text inside it.
 * @returns One entry per element that carried a style.
 */
function stylesDrawn(node: JsonNode | null): ViewStyle[] {
  if (node === null || typeof node === 'string') return [];
  const inside = node.children.flatMap((child) => stylesDrawn(child));
  const own: unknown = node.props['style'];
  if (own === undefined || own === null) return inside;
  return [StyleSheet.flatten<ViewStyle>(own), ...inside];
}

/**
 * The style of the one element in a drawn tree that carries a shadow.
 *
 * @returns That style.
 * @throws {Error} When the tree carries no shadow, or more than one, either of
 *   which makes the assertions below meaningless rather than failing.
 */
function shadowDrawn(): ViewStyle {
  const shadows = stylesDrawn(screen.toJSON()).filter(
    (style) => style.elevation !== undefined || style.shadowColor !== undefined,
  );
  const [only] = shadows;
  if (shadows.length !== 1 || only === undefined) {
    throw new Error(`Expected exactly one shadow in the drawn tree; found ${shadows.length}.`);
  }
  return only;
}

describe('a shadow token', () => {
  it('has a step for each of the four the system defines', () => {
    expect(STEPS).toEqual(Object.keys(tokens.elevation));
  });

  it.each(STEPS)('gives Android its elevation number and nothing else: %s', (step) => {
    expect(elevationOn(step, 'android')).toEqual({ elevation: tokens.elevation[step].elevation });
  });

  it.each(STEPS)('gives iOS the four values Android cannot read: %s', (step) => {
    const half = tokens.elevation[step];

    expect(elevationOn(step, 'ios')).toEqual({
      shadowColor: half.color,
      shadowOffset: { height: half.offsetY, width: NO_SIDEWAYS_OFFSET },
      shadowOpacity: half.opacity,
      shadowRadius: half.radius,
    });
  });

  it.each(STEPS)('shares nothing between its two halves: %s', (step) => {
    expect(Object.keys(elevationOn(step, 'android'))).not.toEqual(
      Object.keys(elevationOn(step, 'ios')),
    );
  });
});

describe('the surfaces that carry one', () => {
  it('is being drawn as the platform this app builds for', () => {
    expect(Platform.OS).toBe('android');
  });

  it('draws a task card with the Android half of the raised step alone', async () => {
    await render(
      <ThemeProvider>
        <TaskCard at={AT} task={TASK} units={METRIC} />
      </ThemeProvider>,
    );
    const style = shadowDrawn();

    expect(style.elevation).toBe(tokens.elevation.raised.elevation);
    expect(style.shadowColor).toBeUndefined();
    expect(style.shadowOffset).toBeUndefined();
    expect(style.shadowOpacity).toBeUndefined();
    expect(style.shadowRadius).toBeUndefined();
  });

  it('draws the day picker sheet with the Android half of the sheet step alone', async () => {
    await render(
      <ThemeProvider>
        <DayPickerSheet onDismiss={() => undefined} onPick={() => undefined} picker={PICKER} />
      </ThemeProvider>,
    );
    const style = shadowDrawn();

    expect(style.elevation).toBe(tokens.elevation.sheet.elevation);
    expect(style.shadowColor).toBeUndefined();
    expect(style.shadowOffset).toBeUndefined();
    expect(style.shadowOpacity).toBeUndefined();
    expect(style.shadowRadius).toBeUndefined();
  });
});
