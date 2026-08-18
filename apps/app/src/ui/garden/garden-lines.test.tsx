import { render, screen } from '@testing-library/react-native';
import { describe, expect, it, vi } from 'vitest';

import { indexSummary, spaceMeta } from '../../garden/copy';
import type { GardenIndex } from '../../garden/rows';
import { ThemeProvider } from '../../theme';
import { AppBar } from '../app-bar';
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
 * `garden/copy.test.ts` pins what the two functions return. This file mounts the
 * two surfaces that draw them and reads the words back off the rendered tree,
 * because a right table can still be ignored by the component that reads it, and
 * because the summary's own defect is one no picture could catch: it sits below
 * the fold on an eight space garden, so a test is the only thing that can hold
 * it.
 */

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
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** How many spaces are asking, and how many are not, on the garden the summary counts. */
const ASKING = 4;
const QUIET = 4;

/** The index, with the sentence under it written by the function that writes it. */
const INDEX: GardenIndex = {
  asking: [],
  quiet: [],
  summary: indexSummary(ASKING, QUIET),
};

/** How much sun the space in the bar below is reckoned to get. */
const SUN_HOURS = 6;

describe('the space bar', () => {
  it('states the sun the short way the card does, on one line', async () => {
    await render(
      <ThemeProvider>
        <AppBar
          leading={null}
          meta={spaceMeta('Outdoors', '2 raised beds', 'south', SUN_HOURS)}
          title="Back beds"
          trailing={null}
        />
      </ThemeProvider>,
    );
    expect(screen.getByText('Outdoors · 2 raised beds · south · 6 h sun')).toBeTruthy();
    expect(screen.queryByText(/hours of sun/u)).toBeNull();
  });
});

describe('the sentence under the index rows', () => {
  it('opens on a capitalised count', async () => {
    await render(
      <ThemeProvider>
        <SpaceIndex index={INDEX} onOpen={() => undefined} plantings={0} />
      </ThemeProvider>,
    );
    expect(screen.getByText(/^Four spaces want something this week\./u)).toBeTruthy();
  });
});
