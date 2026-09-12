import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';

import { wants, type Reach } from './reach';
import { useReach } from './use-reach';

/**
 * The store behind the daily message, which is an account setting with no copy
 * on the device at all.
 *
 * It had no drawn test until the writes were given one boundary, and the thing
 * that needed one is a tick: the screen carries two rows, so a gardener who
 * switches the message off and then moves its hour makes two presses inside one
 * round trip. Each press used to start a write of its own, and two requests in
 * the air can be applied in either order, so the account settled on whichever
 * the server took last rather than on the answer the gardener chose last. Every
 * landing after the first was disarmed by the later press as well, so a refusal
 * could be swallowed whole and the screen would go on showing an answer nothing
 * had stored.
 *
 * `account-writes.ts` is what closes it, and this is the half no pure module can
 * hold. The boundary's own rules are in `account-writes.test.ts`, and what the
 * screen says about a refusal is in `copy.test.ts`.
 */

/** What the probe draws, and the controls a test presses. */
const ENABLED = 'enabled';
const HOUR = 'hour';
const FAILED = 'failed';
const READY = 'ready';
const TURN_OFF = 'turn off';
const TURN_ON = 'turn on';
const MOVE_HOUR = 'move hour';

/**
 * The theme, fixed rather than resolved.
 *
 * The probe's control is the app's own `Pressable`, which reads the palette so
 * that it can draw its focus ring. `use-theme` is the platform half, device
 * storage and the light sensor, and both are proved elsewhere.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/**
 * The account, replaced per test.
 *
 * The two calls and nothing else. `reach-account.ts` is the wiring around a
 * Supabase client, so standing one up here would need a project to talk to; what
 * it makes of a real reply is a question about that file.
 */
const account = {
  read: vi.fn<() => Promise<Reach>>(),
  write: vi.fn<(reach: Reach) => Promise<void>>(),
};

vi.mock('./reach-account', () => ({
  readReach: () => account.read(),
  writeReach: (reach: Reach) => account.write(reach),
}));

/** What the account holds when a test says nothing else. */
const STORED: Reach = { hourLocal: 7, answers: { daily_message: true } };

/** The hour the one hour control moves to, which is neither the stored one nor a default. */
const MOVED_HOUR = 19;

/** A screen holding the answer, with one control per row. */
function Probe(): React.JSX.Element {
  const reach = useReach();
  return (
    <>
      <Text testID={ENABLED}>{wants(reach.reach, 'daily_message') ? 'on' : 'off'}</Text>
      <Text testID={HOUR}>{String(reach.reach.hourLocal)}</Text>
      <Text testID={FAILED}>{reach.saveFailed ? 'yes' : 'no'}</Text>
      <Text testID={READY}>{reach.ready ? 'yes' : 'no'}</Text>
      <Pressable
        testID={TURN_OFF}
        onPress={() => {
          reach.setNotification('daily_message', false);
        }}
      />
      <Pressable
        testID={TURN_ON}
        onPress={() => {
          reach.setNotification('daily_message', true);
        }}
      />
      <Pressable
        testID={MOVE_HOUR}
        onPress={() => {
          reach.setHour(MOVED_HOUR);
        }}
      />
    </>
  );
}

/** One write nobody has answered yet, and the two ways to answer it. */
interface Pending {
  readonly reach: Reach;
  readonly land: () => void;
  readonly refuse: () => void;
}

/** The writes the store has started, answered one at a time by the test. */
let sent: Pending[];

beforeEach(() => {
  account.read.mockReset();
  account.write.mockReset();
  sent = [];
  account.read.mockResolvedValue(STORED);
  account.write.mockImplementation(
    (reach) =>
      new Promise<void>((resolve, reject) => {
        sent.push({
          reach,
          land: () => {
            resolve();
          },
          refuse: () => {
            reject(new Error('refused'));
          },
        });
      }),
  );
});

/** Draws the probe and waits for the account's answer to land. */
async function open(): Promise<void> {
  await render(
    <ThemeProvider>
      <Probe />
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByTestId(READY)).toHaveTextContent('yes');
  });
}

/** Lets every already-settled promise run its handlers, inside React's own batching. */
async function tick(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
  });
}

describe('the gardener answering both rows in one tick', () => {
  it('keeps both, and sends them as one write', async () => {
    await open();

    await fireEvent.press(screen.getByTestId(TURN_OFF));

    expect(screen.getByTestId(ENABLED)).toHaveTextContent('off');
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]?.reach).toEqual({
      hourLocal: STORED.hourLocal,
      answers: { daily_message: false },
    });
  });

  it('writes nothing at all until the gardener changes something', async () => {
    await open();

    expect(account.write).not.toHaveBeenCalled();
  });
});

describe('the gardener answering two rows inside one round trip', () => {
  it('sends one write at a time, in the order the two presses were made', async () => {
    await open();

    await fireEvent.press(screen.getByTestId(TURN_OFF));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });

    // The second press, on the other row, before the first write has landed.
    // Nothing goes out for it yet, which is the assertion the boundary exists
    // for: two requests in the air can be applied in either order, and the
    // account would then settle on whichever the server took last.
    await fireEvent.press(screen.getByTestId(MOVE_HOUR));
    await tick();
    expect(sent).toHaveLength(1);
    expect(screen.getByTestId(HOUR)).toHaveTextContent(String(MOVED_HOUR));

    // The first write lands, which records what the account holds, and that
    // recording is what lets the second answer through.
    await act(async () => {
      sent[0]?.land();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(sent).toHaveLength(2);
    });

    await act(async () => {
      sent[1]?.land();
      await Promise.resolve();
    });

    // Both answers reached the account, in the order the gardener gave them, and
    // it ends on the one they settled on rather than on the one they discarded.
    expect(sent.map((write) => write.reach)).toEqual([
      { hourLocal: STORED.hourLocal, answers: { daily_message: false } },
      { hourLocal: MOVED_HOUR, answers: { daily_message: false } },
    ]);
    expect(screen.getByTestId(ENABLED)).toHaveTextContent('off');
    expect(screen.getByTestId(HOUR)).toHaveTextContent(String(MOVED_HOUR));
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    // And the store stops rather than writing on.
    expect(account.write).toHaveBeenCalledTimes(2);
  });

  it('says a refused write did not land, rather than losing it behind a later press', async () => {
    // Before the boundary the second press started a write of its own, whose
    // effect disarmed the first write's handlers, so the refusal was swallowed
    // whole: no card, no roll-back, and the gardener left reading an answer
    // nothing had stored.
    await open();

    await fireEvent.press(screen.getByTestId(TURN_OFF));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    await fireEvent.press(screen.getByTestId(MOVE_HOUR));
    await tick();

    await act(async () => {
      sent[0]?.refuse();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    // Both rows go back to what the account holds rather than to what the screen
    // assumed, which still had the hour the second press moved.
    expect(screen.getByTestId(ENABLED)).toHaveTextContent('on');
    expect(screen.getByTestId(HOUR)).toHaveTextContent(String(STORED.hourLocal));
    // One attempt per answer, so the discarded press starts nothing of its own.
    expect(account.write).toHaveBeenCalledTimes(1);
  });
});

describe('the gardener answering one row twice inside one round trip', () => {
  it('leaves the account holding what they settled on, not what they discarded', async () => {
    await open();

    await fireEvent.press(screen.getByTestId(TURN_OFF));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });

    await fireEvent.press(screen.getByTestId(TURN_ON));
    await tick();
    expect(sent).toHaveLength(1);

    await act(async () => {
      sent[0]?.land();
      await Promise.resolve();
    });

    // The account said off while the screen said on, so the store owes it the
    // answer that stands.
    await waitFor(() => {
      expect(sent).toHaveLength(2);
    });
    expect(sent[1]?.reach).toEqual(STORED);

    await act(async () => {
      sent[1]?.land();
      await Promise.resolve();
    });

    expect(screen.getByTestId(ENABLED)).toHaveTextContent('on');
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    expect(account.write).toHaveBeenCalledTimes(2);
  });
});

describe('an account that could not be read', () => {
  it('leaves the row off the screen rather than stating a default nobody gave', async () => {
    account.read.mockRejectedValue(new Error('no signal'));

    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    await tick();

    expect(screen.getByTestId(READY)).toHaveTextContent('no');
    expect(account.write).not.toHaveBeenCalled();
  });
});
