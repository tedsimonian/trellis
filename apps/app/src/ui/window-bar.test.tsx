import { render, screen } from '@testing-library/react-native';
import { color, type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { STATUS_INK_ROLE } from '../day/card';
import { taskOf } from '../day/season.test-helper';
import { windowBar, type WindowBar as WindowBarModel } from '../day/window';
import { ThemeProvider } from '../theme';
import { drawn, styleOf, type Drawn } from './drawn.test-helper';
import { WindowBar } from './window-bar';

/**
 * The window bar, proved to draw its own hatching when it is not the only bar
 * on the screen, and to draw both ends of its legend.
 *
 * An SVG identifier is document wide and `url(#name)` resolves to the first
 * element in the document carrying it, so two bars sharing one identifier have
 * the second pointing into the first one's SVG fragment, which paints nothing.
 * Two bars at once is the ordinary case: the day stays mounted under the task
 * detail view pushed over it, and a space in the Garden tab lists several cards.
 *
 * The legend earns a drawn test for the reason the container spec card's
 * have-or-need mark does: `day/window.ts` can name the window correctly while
 * the component draws only one end of the row, which is what it did until
 * 2026-08-15. Reading the rendered tree is the only way to hold both ends and
 * their ink in place.
 */

/** The palette every case below is drawn in. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved. See `controls.test.tsx`. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The instant the bars are drawn at, which is inside both windows below. */
const AT = new Date('2026-08-10T09:00:00.000Z');

/** A weather-forced job, which is the one kind of bar that draws both hatches. */
const FORCED = taskOf({ id: 'job-forced', from: '2026-08-09', to: '2026-08-13', weather: true });

/** The bar behind it, which every case below draws. */
function barOf(): WindowBarModel {
  const bar = windowBar(FORCED, AT);
  if (bar === null) throw new Error('The forced job has no window bar at this instant.');
  return bar;
}

/** What every hatch pattern's own identifier begins with. */
const PATTERN_ID_PREFIX = 'window-';

/**
 * Every hatch pattern identifier in the drawn tree, in document order.
 *
 * Walked rather than queried, because a pattern is a definition rather than
 * something a person can see and no accessibility query reaches one. It is the
 * definition that has to be unique, so it is the definition the test reads.
 */
function patternIds(node: Drawn | string): readonly string[] {
  if (typeof node === 'string') return [];
  const own: unknown = node.props['id'];
  const here = typeof own === 'string' && own.startsWith(PATTERN_ID_PREFIX) ? [own] : [];
  return [...here, ...node.children.flatMap((child) => patternIds(child))];
}

describe('two window bars on one screen', () => {
  it('give their patterns different identifiers', async () => {
    await render(
      <ThemeProvider>
        <WindowBar bar={barOf()} />
        <WindowBar bar={barOf()} />
      </ThemeProvider>,
    );

    const ids = patternIds(drawn(screen.root, 'drawn tree'));

    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

/** The colour a piece of drawn text is written in, off the rendered tree. */
function inkOf(text: string): unknown {
  return styleOf(screen.getByText(text))['color'];
}

describe('the legend under the track', () => {
  it('says how long is left at its leading end and names the window at its trailing end', async () => {
    const bar = barOf();
    await render(
      <ThemeProvider>
        <WindowBar bar={bar} />
      </ThemeProvider>,
    );

    expect(screen.getByText(bar.sentence)).toBeTruthy();
    expect(screen.getByText(bar.name)).toBeTruthy();
  });

  it('writes both ends in the status ink the bar fills with, not in a reading grey', async () => {
    const bar = barOf();
    await render(
      <ThemeProvider>
        <WindowBar bar={bar} />
      </ThemeProvider>,
    );

    const ink = color(STATUS_INK_ROLE[bar.fill], palette.scheme);

    expect(inkOf(bar.sentence)).toBe(ink);
    expect(inkOf(bar.name)).toBe(ink);
  });

  it('keeps the window name where a line above the bar already said how long is left', async () => {
    const bar = barOf();
    await render(
      <ThemeProvider>
        <WindowBar bar={bar} statedAbove />
      </ThemeProvider>,
    );

    expect(screen.queryByText(bar.sentence)).toBeNull();
    expect(screen.getByText(bar.name)).toBeTruthy();
  });
});
