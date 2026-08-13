import { render, screen } from '@testing-library/react-native';
import { color } from '@trellis/design-tokens';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { BUNDLED_FONT_WAIT_ID, BundledFontGate, GOOGLE_SANS_FAMILY } from './bundled-fonts';
import { DISPLAY_FONT_FAMILY, textStyle, ThemeProvider } from './theme';
import { styleOf } from './ui/drawn.test-helper';

/**
 * The gate that stops a narrative surface being drawn in a substituted serif.
 *
 * This is the failure the whole change exists to prevent, and it is the one
 * failure a screenshot of one phone cannot show: a family React Native cannot
 * find is not an error, it is a substitution, and iOS substitutes Georgia while
 * Android substitutes its own sans. So the assertions here are about what is
 * drawn *before* the face is registered, and about the face being registered
 * under the name the scale actually asks for.
 *
 * `expo-font` is stated rather than run. Its own job, reading a bundled file and
 * handing the typeface to the platform, is not this app's code and needs a
 * device; what is this app's code is what it does with each of the three answers.
 */

/**
 * What `expo-font` is currently answering.
 *
 * Hoisted because `vi.mock` is, and mutable because the three answers are the
 * three states this gate has to draw.
 */
const font = vi.hoisted<{
  loaded: boolean;
  error: Error | null;
  registered: Record<string, unknown>[];
}>(() => ({ loaded: false, error: null, registered: [] }));

vi.mock('expo-font', () => ({
  useFonts: (map: Record<string, unknown>): readonly [boolean, Error | null] => {
    font.registered.push(map);
    return [font.loaded, font.error];
  },
}));

/**
 * The theme, stated rather than resolved, for the same reason `theme.test.tsx`
 * states it: the gate draws the canvas of whichever palette the app is in, and
 * device storage and the light sensor have nothing to say about that.
 */
vi.mock('./use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** What the app under the gate is drawn as. */
const APP_ID = 'app-under-the-gate';

/** The sentence a narrative surface would draw, which is the thing at risk. */
const NARRATIVE_LINE = 'Saturday 15 April';

beforeEach(() => {
  font.loaded = false;
  font.error = null;
  font.registered = [];
});

/** The gate with one narrative surface under it. */
function tree(): React.JSX.Element {
  return (
    <ThemeProvider>
      <BundledFontGate>
        <Text style={textStyle('displaySmall')} testID={APP_ID}>
          {NARRATIVE_LINE}
        </Text>
      </BundledFontGate>
    </ThemeProvider>
  );
}

describe('the app, before the face is registered', () => {
  it('draws no narrative text at all, rather than text in whatever the platform has', async () => {
    await render(tree());

    expect(screen.queryByTestId(APP_ID)).toBeNull();
  });

  it('draws the canvas, so the first paint is already the right colour', async () => {
    await render(tree());

    const waiting = screen.getByTestId(BUNDLED_FONT_WAIT_ID);
    expect(styleOf(waiting)['backgroundColor']).toBe(color('bg.canvas', 'light'));
  });
});

describe('the app, once the face is registered', () => {
  it('draws what is under the gate', async () => {
    font.loaded = true;

    await render(tree());

    expect(screen.getByTestId(APP_ID)).toBeTruthy();
    expect(screen.queryByTestId(BUNDLED_FONT_WAIT_ID)).toBeNull();
  });
});

describe('what the gate registers', () => {
  it('registers both faces, under the names the things that draw them ask for', async () => {
    await render(tree());

    expect(font.registered[0]).not.toBeUndefined();
    expect(Object.keys(font.registered[0] ?? {})).toStrictEqual([
      DISPLAY_FONT_FAMILY,
      GOOGLE_SANS_FAMILY,
    ]);
  });

  it('asks for exactly the name a display step carries, so the two cannot drift', async () => {
    await render(tree());

    expect(Object.keys(font.registered[0] ?? {})).toContain(textStyle('displaySmall').fontFamily);
  });

  it('registers a bundled file for each rather than a path or nothing', async () => {
    await render(tree());

    expect(Object.values(font.registered[0] ?? {})).toHaveLength(2);
    expect(font.registered[0]?.[DISPLAY_FONT_FAMILY]).toBeTruthy();
    expect(font.registered[0]?.[GOOGLE_SANS_FAMILY]).toBeTruthy();
  });
});

describe('a face that cannot be registered', () => {
  it('fails loudly rather than drawing the sentence in a system serif', async () => {
    font.error = new Error('asset 42 is not a font');

    await expect(render(tree())).rejects.toThrow(DISPLAY_FONT_FAMILY);
  });
});
