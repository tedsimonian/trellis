import { render, screen } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { containersNamed } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import { indexSummary, spaceMeta } from '../../garden/copy';
import type { GardenIndex } from '../../garden/rows';
import { ThemeProvider } from '../../theme';
import { AppBar, UpPill } from '../app-bar';
import { BackIcon } from '../icons';
import { SpaceIndex } from './space-index';

/**
 * The two lines the Garden tab writes above and below its rows.
 *
 * Both were wrong against the design system until 2026-08-18 and neither was
 * held by anything drawn. The meta line spelled the sun out where
 * `garden-plot.html` writes `6 h sun`, which on a four segment line wrapped the
 * app bar onto a second row; the sentence under the index rows opened on a
 * lowercase count where `garden-scale.html` writes `Three spaces want something
 * this week.`
 *
 * Shortening the sun was not enough and the bar still wrapped, so on 20 August
 * 2026 the line dropped to the three facts the drawing carries. That is the
 * other thing this file holds: the words that left this bar, and the one control
 * whose width is the reason they had to.
 *
 * `garden/copy.test.ts` pins what the two functions return. This file mounts the
 * two surfaces that draw them and reads the words back off the rendered tree,
 * because a right table can still be ignored by the component that reads it, and
 * because the summary's own defect is one no picture could catch: it sits below
 * the fold on an eight space garden, so a test is the only thing that can hold
 * it.
 */

/** The palette the bar is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/**
 * The theme, fixed rather than resolved.
 *
 * `use-theme` is the platform half, device storage and the light sensor, and
 * both are proved elsewhere. Neither has anything to say about the words on a
 * line, and replacing it is what keeps this file to the one thing it is for.
 */
vi.mock('../../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Both palettes, because a line that wraps wraps in both. */
const SCHEMES: readonly ColorScheme[] = ['light', 'dark'];

/** How many spaces are asking, and how many are not, on the garden the summary counts. */
const ASKING = 4;
const QUIET = 4;

/** The index, with the sentence under it written by the function that writes it. */
const INDEX: GardenIndex = {
  asking: [],
  quiet: [],
  resting: [],
  summary: indexSummary(ASKING, QUIET),
  spaces: ASKING + QUIET,
};

/** How much sun the space in the bar below is reckoned to get. */
const SUN_HOURS = 6;

/** What is in that space, named by the function that names it everywhere else. */
const CONTAINERS = containersNamed('raised_bed', 2);

/** The line the bar draws under the space's name, written by the module that writes it. */
const META = spaceMeta('Outdoors', 'south', SUN_HOURS);

/** The word beside the glyph in the pill, which is the control this bar shares its width with. */
const UP_TO_GARDEN = 'Garden';

/**
 * The bar over a space, drawn with the control that takes 98dp out of it.
 *
 * The pill is what made four facts wrap, so a test of this line that left it out
 * would be a test of a bar the product never draws.
 *
 * @param scheme - The palette to draw it in.
 */
async function drawTheBar(scheme: ColorScheme): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <AppBar
        leading={<UpPill glyph={BackIcon} label={UP_TO_GARDEN} onPress={() => undefined} />}
        meta={META}
        title="Back beds"
        titleControl={null}
        trailing={null}
      />
    </ThemeProvider>,
  );
}

describe.each(SCHEMES)('the space bar in %s', (scheme) => {
  it('states the sun the short way the card does, on one line', async () => {
    await drawTheBar(scheme);

    expect(screen.getByText(META)).toBeTruthy();
    expect(screen.queryByText(/hours of sun/u)).toBeNull();
  });

  it('carries three facts beside the control, and never what is in the space', async () => {
    // Finding 12 of the fifth walkthrough and finding 7 of the fourth: four
    // facts beside this pill wrapped onto a second row and took the scene, its
    // captions, the day's card and the chips under it down with them. The card's
    // own four segment specimen draws no pill at all; the prototype's drawing of
    // the screen a gardener opens draws this one and three facts.
    await drawTheBar(scheme);

    expect(screen.getByText(META)).toBeTruthy();
    expect(screen.getByText(UP_TO_GARDEN)).toBeTruthy();
    expect(META).not.toContain(CONTAINERS);
    expect(screen.queryByText(new RegExp(CONTAINERS, 'u'))).toBeNull();
  });
});

describe('the sentence under the index rows', () => {
  it('opens on a capitalised count', async () => {
    await render(
      <ThemeProvider>
        <SpaceIndex
          index={INDEX}
          onAdd={() => undefined}
          onFind={() => undefined}
          onOpen={() => undefined}
          plantings={0}
          search={null}
        />
      </ThemeProvider>,
    );
    expect(screen.getByText(/^Four spaces want something this week\./u)).toBeTruthy();
  });
});
