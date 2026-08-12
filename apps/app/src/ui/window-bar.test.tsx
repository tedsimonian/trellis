import { render, screen } from '@testing-library/react-native';
import { type ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { taskOf } from '../day/season.test-helper';
import { windowBar, type WindowBar as WindowBarModel } from '../day/window';
import { ThemeProvider } from '../theme';
import { drawn, type Drawn } from './drawn.test-helper';
import { WindowBar } from './window-bar';

/**
 * The window bar, proved to draw its own hatching when it is not the only bar
 * on the screen.
 *
 * An SVG identifier is document wide and `url(#name)` resolves to the first
 * element in the document carrying it, so two bars sharing one identifier have
 * the second pointing into the first one's SVG fragment, which paints nothing.
 * Two bars at once is the ordinary case: the day stays mounted under the task
 * detail view pushed over it, and a space in the Garden tab lists several cards.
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
        <WindowBar bar={barOf()} tag={null} />
        <WindowBar bar={barOf()} tag={null} />
      </ThemeProvider>,
    );

    const ids = patternIds(drawn(screen.root, 'drawn tree'));

    expect(ids.length).toBeGreaterThan(1);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('the legend under the track', () => {
  it('says how long is left', async () => {
    const bar = barOf();
    await render(
      <ThemeProvider>
        <WindowBar bar={bar} tag={null} />
      </ThemeProvider>,
    );

    expect(screen.getByText(bar.sentence)).toBeTruthy();
  });

  it('says nothing where a line above the bar already said it', async () => {
    const bar = barOf();
    await render(
      <ThemeProvider>
        <WindowBar bar={bar} statedAbove tag={null} />
      </ThemeProvider>,
    );

    expect(screen.queryByText(bar.sentence)).toBeNull();
  });
});
