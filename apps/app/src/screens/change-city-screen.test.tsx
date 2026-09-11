import { render, screen, userEvent } from '@testing-library/react-native';
import type { ColorScheme } from '@trellis/design-tokens';
import { describe, expect, it, vi } from 'vitest';

import { loadSeason } from '../day/season';
import { CITY } from '../garden/copy';
import { ThemeProvider } from '../theme';
import { cityOf, type AccountCity } from '../you/city';
import { bedsKeepAndNewBedsUse, keepCity, takeCity, zoneLine } from '../you/copy';
import type { ChangeCityHandle } from '../you/use-change-city';
import { ChangeCityScreen } from './change-city-screen';

/**
 * The give-back the change-city flow ends on, held to `screens-your-city.html`.
 *
 * The card draws the city that was found, what its record says, the sentence
 * that states what taking it would reach, and two controls of different weight.
 * What this file is here for is the pair the card is emphatic about: only one of
 * the two is the change, the other leaves everything as it was, and there is no
 * confirmation after either. No pure module can hold that, because it is a claim
 * about which press does which.
 */

/** The palette the screen is drawn in, swapped per test. */
const palette = vi.hoisted<{ scheme: ColorScheme }>(() => ({ scheme: 'light' }));

/** The theme, fixed rather than resolved, for the reason the city screen's test gives. */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: palette.scheme,
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** How many beds the sentence counts. */
const BEDS = 3;

/** The city that stands, which is the one the garden is in. */
function standing(): AccountCity {
  return cityOf(loadSeason(), null);
}

/** The city the finder answered with, whose season is longer than the one that stands. */
function found(): AccountCity {
  const from = standing();
  return {
    location: { ...from.location, label: 'Portland, OR' },
    climate: {
      ...from.climate,
      hardiness_zone: '9a',
      growing_season_days: from.climate.growing_season_days + 40,
    },
    climateWarning: null,
  };
}

/**
 * The flow standing on the give-back, with every handler recorded.
 *
 * The flow itself is a reducer and is proved in `change-city.test.ts`. What is
 * replaced here is the finder behind it, which is the network.
 *
 * @param pressed - Every handler the screen calls, in order.
 * @returns The handle.
 */
function onTheGiveBack(pressed: string[]): ChangeCityHandle {
  return {
    state: { phase: { kind: 'asking' }, town: '', matches: [] },
    step: 'found',
    found: found(),
    useMyLocation: () => undefined,
    typeATown: () => undefined,
    setTown: () => undefined,
    findTown: () => undefined,
    takeMatch: () => undefined,
    back: () => pressed.push('back'),
    keep: () => pressed.push('keep'),
    take: () => pressed.push('take'),
  };
}

/**
 * Draws the give-back.
 *
 * @param scheme - The palette to draw it in.
 * @param pressed - Every handler the screen calls, in order.
 */
async function draw(scheme: ColorScheme, pressed: string[] = []): Promise<void> {
  palette.scheme = scheme;
  await render(
    <ThemeProvider>
      <ChangeCityScreen beds={BEDS} flow={onTheGiveBack(pressed)} standing={standing()} />
    </ThemeProvider>,
  );
}

describe.each(['light', 'dark'] as const)('the give-back, in %s', (scheme) => {
  it('names the city that was found, and what its record says', async () => {
    await draw(scheme);

    expect(screen.getByText(found().location.label)).toBeTruthy();
    expect(screen.getByText(zoneLine(found().climate.hardiness_zone))).toBeTruthy();
  });

  it('says which beds keep the city they have, and which will not', async () => {
    await draw(scheme);

    // The captain's decision of 24 August 2026, said before the press rather
    // than confirmed after it. It is the whole reason the screen needs no
    // confirmation at all.
    expect(
      screen.getByText(
        bedsKeepAndNewBedsUse(BEDS, standing().location.label, found().location.label),
      ),
    ).toBeTruthy();
  });
});

describe('the bar over it', () => {
  it('is titled with the word the row that opened it is named with', async () => {
    await draw('light');

    // The captain's playtest of 11 September 2026 asked for this header to read
    // `City`, and the way it is kept is that there is one word rather than two
    // agreeing: the title is `CITY` from `garden/copy.ts`, which is the same
    // constant the row on the You tab is named from, so renaming the row
    // renames the screen it opens.
    expect(screen.getByText(CITY)).toBeTruthy();
  });
});

describe('what the two controls do', () => {
  it('takes the new city from the filled control, and nothing else', async () => {
    const pressed: string[] = [];
    await draw('light', pressed);

    await userEvent.press(screen.getByRole('button', { name: takeCity(found().location.label) }));

    expect(pressed).toStrictEqual(['take']);
  });

  it('leaves everything exactly as it was from the quiet one', async () => {
    const pressed: string[] = [];
    await draw('light', pressed);

    await userEvent.press(
      screen.getByRole('button', { name: keepCity(standing().location.label) }),
    );

    expect(pressed).toStrictEqual(['keep']);
  });

  it('offers those two and no third, because nothing here is confirmed', async () => {
    await draw('light');

    // The back control in the bar, and the two on the give-back. A screen that
    // asked again after the press would be asking the gardener to answer the
    // sentence they have just read.
    expect(screen.getAllByRole('button')).toHaveLength(3);
  });
});
