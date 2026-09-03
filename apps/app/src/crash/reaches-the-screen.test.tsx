import { render } from '@testing-library/react-native';
import { describe, expect, it, vi } from 'vitest';
import { Text } from 'react-native';

import { rootComponent } from '../boot';
import { type BuildIdentity } from '../build-identity';
import { CrashBoundary } from './boundary';
import { COULD_NOT_START_HEADING, WHAT_STOPPED_IT } from './copy';
import { CRASH_SCREEN_ID, CrashScreen } from './crash-screen';

/**
 * The two claims the whole guard rests on: a throw reaches the screen instead of
 * killing the app, whichever of the two roads it comes down.
 *
 * A throw while React is rendering is the boundary's, and a throw while the app
 * is being loaded is the entry's, and the entry's is the one no boundary can
 * reach because React is not running yet. `apps/app/entry-defers-the-app.test.ts`
 * is the third piece and proves the entry really defers the load; without it
 * this file would pass against an entry whose guard had a hole in it.
 *
 * React writes a throw it caught to `console.error` itself, which is noise
 * rather than a failure, so it is silenced per test rather than left to scroll
 * past the real output.
 */

/** What the message says, so the screen can be proved to be drawing this one. */
const WHAT_THREW = 'a native module that was not there';

/** A build that says nothing about itself, which is what a screen gets where the read failed. */
const NO_BUILD: BuildIdentity = { version: null, versionCode: null, commit: null };

/** A component that cannot be rendered, which is the render-time road. */
function NeverDraws(): React.JSX.Element {
  throw new Error(WHAT_THREW);
}

describe('a throw during the first render', () => {
  it('reaches the screen instead of taking the app down', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const drawn = await render(
      <CrashBoundary>
        <NeverDraws />
      </CrashBoundary>,
    );

    expect(drawn.getByTestId(CRASH_SCREEN_ID)).toBeTruthy();
    expect(drawn.getByText(COULD_NOT_START_HEADING)).toBeTruthy();
    expect(drawn.getByText(`Error: ${WHAT_THREW}`)).toBeTruthy();
  });

  it('draws the app while nothing has thrown', async () => {
    const drawn = await render(
      <CrashBoundary>
        <Text>the garden</Text>
      </CrashBoundary>,
    );

    expect(drawn.getByText('the garden')).toBeTruthy();
    expect(drawn.queryByTestId(CRASH_SCREEN_ID)).toBeNull();
  });
});

describe('a throw during the entry work, before React', () => {
  it('reaches the same screen', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const Root = rootComponent(() => {
      throw new Error(WHAT_THREW);
    });
    const drawn = await render(<Root />);

    expect(drawn.getByTestId(CRASH_SCREEN_ID)).toBeTruthy();
    expect(drawn.getByText(`Error: ${WHAT_THREW}`)).toBeTruthy();
  });

  it('registers the app itself where the load worked', async () => {
    const Root = rootComponent(
      () =>
        function TheApp() {
          return <Text>the garden</Text>;
        },
    );
    const drawn = await render(<Root />);

    expect(drawn.getByText('the garden')).toBeTruthy();
  });
});

describe('the screen', () => {
  it('says which build it was drawn by, and says so when it cannot', async () => {
    const drawn = await render(
      <CrashScreen
        build={{
          version: '0.1.0',
          versionCode: '48',
          commit: 'ae3255851d0f0e1f2a3b4c5d6e7f8091a2b3c4d5',
        }}
        crash={{ message: WHAT_THREW, stack: null }}
      />,
    );

    expect(drawn.getByText('Build 48')).toBeTruthy();
    expect(drawn.getByText('From commit ae32558')).toBeTruthy();

    const unknown = await render(
      <CrashScreen build={NO_BUILD} crash={{ message: WHAT_THREW, stack: null }} />,
    );

    expect(unknown.getByText('no build number on this copy')).toBeTruthy();
  });

  it('offers no control at all, because nothing about this leaves the handset', async () => {
    const drawn = await render(
      <CrashScreen build={NO_BUILD} crash={{ message: WHAT_THREW, stack: 'at somewhere' }} />,
    );

    expect(drawn.queryAllByRole('button')).toEqual([]);
    expect(drawn.getByText(WHAT_STOPPED_IT)).toBeTruthy();
    expect(drawn.getByText('at somewhere')).toBeTruthy();
  });
});
