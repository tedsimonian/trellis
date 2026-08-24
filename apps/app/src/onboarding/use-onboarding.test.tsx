import { defaultUnitPreferences } from '@trellis/domain';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { SeededSeasonProvider } from '../use-season.test-helper';
import { Pressable } from '../ui/pressable';
import { useOnboarding } from './use-onboarding';

/**
 * That a tick past what the plan holds actually does nothing.
 *
 * The rule itself is `refusesPick` in `entitlement/caps.ts` and it is proved
 * there. What no pure module can prove is that the handle is wired to it: a
 * rule defined and not called is a tick box that still ticks, and the gardener
 * would build a garden their plan cannot hold. This is the wiring, pressed.
 *
 * It is one drawn test and it earns its place on that ground alone. Everything
 * else about the flow is a pure module with a pure test.
 */

/**
 * The one call setting up makes to the database, stood down.
 *
 * `post-garden.ts` holds the Supabase client, which reads its address out of
 * the build's own manifest and cannot be loaded without one. Nothing here
 * presses the control that ends the flow, so the module is stood down rather
 * than stood in for. `onboarding/finish.test.tsx` is the test that does press
 * it, and it stands in for this same call.
 */
vi.mock('./post-garden', () => ({ postGarden: () => Promise.resolve({ error: null }) }));

/**
 * The device's own location, replaced with nothing.
 *
 * `expo-location` is the flow's one native import and loading it for real drags
 * in Expo's whole runtime, which needs a device. Nothing here presses the
 * control that reads a fix, so the module is stood down rather than stood in
 * for: the two functions the flow names exist and are never called.
 */
vi.mock('expo-location', () => ({
  Accuracy: { Low: 1 },
  getCurrentPositionAsync: () => Promise.reject(new Error('no device here')),
  requestForegroundPermissionsAsync: () => Promise.resolve({ granted: false }),
  reverseGeocodeAsync: () => Promise.resolve([]),
}));

/**
 * The theme, fixed rather than resolved.
 *
 * The probe's control is the app's own `Pressable`, which reads the palette to
 * draw its focus ring. Resolving the theme for real would drag device storage
 * and the ambient light sensor into a test about a tick box.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** What the probe renders the ticked crops under. */
const PICKS = 'picks';

/** How many plantings the plan is told it has room for, in this test alone. */
const ROOM_FOR = 2;

/** Three crops, so the third press is the one the plan has no room for. */
const CROPS = ['radish', 'lettuce', 'basil'] as const;

/** A screen with one control per crop, and the ticks written out. */
function Probe(): React.JSX.Element {
  const flow = useOnboarding({
    units: defaultUnitPreferences('US'),
    kind: 'first-garden',
    carried: null,
    gardenCell: null,
    room: { containers: 3, plantings: ROOM_FOR },
  });
  return (
    <>
      <Text testID={PICKS}>{flow.state.answers.picks.join(' ')}</Text>
      {CROPS.map((slug) => (
        <Pressable
          key={slug}
          testID={slug}
          onPress={() => {
            flow.toggle(slug);
          }}
        />
      ))}
    </>
  );
}

async function drawProbe(): Promise<void> {
  await render(
    <ThemeProvider>
      <SeededSeasonProvider>
        <Probe />
      </SeededSeasonProvider>
    </ThemeProvider>,
  );
}

describe('ticking a crop the plan has no room for', () => {
  it('does nothing at all, and leaves what was already ticked alone', async () => {
    await drawProbe();
    await fireEvent.press(screen.getByTestId('radish'));
    await fireEvent.press(screen.getByTestId('lettuce'));
    expect(screen.getByTestId(PICKS)).toHaveTextContent('radish lettuce');

    await fireEvent.press(screen.getByTestId('basil'));

    expect(screen.getByTestId(PICKS)).toHaveTextContent('radish lettuce');
  });

  it('still unticks, so the gardener can swap one for another', async () => {
    await drawProbe();
    await fireEvent.press(screen.getByTestId('radish'));
    await fireEvent.press(screen.getByTestId('lettuce'));

    await fireEvent.press(screen.getByTestId('radish'));
    await fireEvent.press(screen.getByTestId('basil'));

    expect(screen.getByTestId(PICKS)).toHaveTextContent('lettuce basil');
  });
});
