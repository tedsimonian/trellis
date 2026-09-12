import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { TimeInvestment } from '@trellis/domain';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';

import { useTimeInvestment } from './use-time-investment';

/**
 * The store behind the time investment, which is the third account setting and
 * the one the captain asked for a view of its own for.
 *
 * It carried the smallest risk of the three while it was a band, because
 * reaching two writes at once meant pressing two bands inside one round trip
 * rather than answering two rows. The view moved that: a dial pressed four times
 * is four answers, and the unit and period stacks are two more ways to reach one
 * inside a round trip, so what the boundary does with a second answer is the
 * ordinary case here rather than the corner it was.
 *
 * The boundary's own rules are in `account-writes.test.ts` and what the screen
 * says about a refusal is in `copy.test.ts`. Held here is the half no pure
 * module can hold, which is what two presses inside one round trip do.
 */

/** What the probe draws, and the controls a test presses. */
const FAILED = 'failed';
const READY = 'ready';
const WEEK = 'week';
const TO_AN_HOUR_A_DAY = 'to an hour a day';
const TO_TEN_MINUTES_A_WEEK = 'to ten minutes a week';
const TO_THE_SAME_WEEK = 'to the same week';

/**
 * The theme, fixed rather than resolved, for the reason `use-reach.test.tsx`
 * gives: the probe's control is the app's own `Pressable`, which reads the
 * palette so that it can draw its focus ring.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** The account, replaced per test. The two calls and nothing else. */
const account = {
  read: vi.fn<() => Promise<TimeInvestment>>(),
  write: vi.fn<(investment: TimeInvestment) => Promise<void>>(),
};

vi.mock('./time-investment-account', () => ({
  readTimeInvestment: () => account.read(),
  writeTimeInvestment: (investment: TimeInvestment) => account.write(investment),
}));

/** What the account holds when a test says nothing else. */
const STORED: TimeInvestment = { amount: 30, unit: 'minute', period: 'week' };

/** An hour a day, which is the captain's own example of a week no band names. */
const AN_HOUR_A_DAY: TimeInvestment = { amount: 1, unit: 'hour', period: 'day' };

/** Ten minutes a week, which is the captain's other one. */
const TEN_MINUTES_A_WEEK: TimeInvestment = { amount: 10, unit: 'minute', period: 'week' };

/**
 * One week, said the way a failure names it.
 *
 * The three parts joined rather than the phrase `you/copy.ts` writes, because
 * what this file is about is which answer the store is holding rather than how
 * the product words one.
 *
 * @param investment - The week.
 * @returns The three parts, in order.
 */
function said(investment: TimeInvestment): string {
  return `${String(investment.amount)} ${investment.unit} ${investment.period}`;
}

/** A screen holding the week, with one control per answer a test presses. */
function Probe(): React.JSX.Element {
  const time = useTimeInvestment();
  return (
    <>
      <Text testID={WEEK}>{said(time.investment)}</Text>
      <Text testID={FAILED}>{time.saveFailed ? 'yes' : 'no'}</Text>
      <Text testID={READY}>{time.ready ? 'yes' : 'no'}</Text>
      <Pressable
        testID={TO_AN_HOUR_A_DAY}
        onPress={() => {
          time.setInvestment(AN_HOUR_A_DAY);
        }}
      />
      <Pressable
        testID={TO_TEN_MINUTES_A_WEEK}
        onPress={() => {
          time.setInvestment(TEN_MINUTES_A_WEEK);
        }}
      />
      <Pressable
        testID={TO_THE_SAME_WEEK}
        onPress={() => {
          time.setInvestment({ ...STORED });
        }}
      />
    </>
  );
}

/** One write nobody has answered yet, and the two ways to answer it. */
interface Pending {
  readonly investment: TimeInvestment;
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
    (investment) =>
      new Promise<void>((resolve, reject) => {
        sent.push({
          investment,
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

describe('the gardener answering twice inside one round trip', () => {
  it('sends one write at a time, and the account ends on the second answer', async () => {
    await open();

    await fireEvent.press(screen.getByTestId(TO_AN_HOUR_A_DAY));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    expect(sent[0]?.investment).toStrictEqual(AN_HOUR_A_DAY);

    // Nothing goes out for the second answer while the first write is in the air.
    await fireEvent.press(screen.getByTestId(TO_TEN_MINUTES_A_WEEK));
    await tick();
    expect(sent).toHaveLength(1);
    expect(screen.getByTestId(WEEK)).toHaveTextContent(said(TEN_MINUTES_A_WEEK));

    await act(async () => {
      sent[0]?.land();
      await Promise.resolve();
    });
    await waitFor(() => {
      expect(sent).toHaveLength(2);
    });
    expect(sent[1]?.investment).toStrictEqual(TEN_MINUTES_A_WEEK);

    await act(async () => {
      sent[1]?.land();
      await Promise.resolve();
    });

    expect(screen.getByTestId(WEEK)).toHaveTextContent(said(TEN_MINUTES_A_WEEK));
    expect(screen.getByTestId(FAILED)).toHaveTextContent('no');
    expect(account.write).toHaveBeenCalledTimes(2);
  });

  it('says a refused write did not land, rather than losing it behind a later answer', async () => {
    await open();

    await fireEvent.press(screen.getByTestId(TO_AN_HOUR_A_DAY));
    await waitFor(() => {
      expect(sent).toHaveLength(1);
    });
    await fireEvent.press(screen.getByTestId(TO_TEN_MINUTES_A_WEEK));
    await tick();

    await act(async () => {
      sent[0]?.refuse();
      await Promise.resolve();
    });

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('yes');
    });
    // The week goes back to what the account holds rather than to what the
    // screen assumed, which was the week the second press moved to.
    expect(screen.getByTestId(WEEK)).toHaveTextContent(said(STORED));
    expect(account.write).toHaveBeenCalledTimes(1);
  });
});

describe('an account nothing has changed', () => {
  it('is written to only once the gardener answers something', async () => {
    await open();

    expect(screen.getByTestId(WEEK)).toHaveTextContent(said(STORED));
    expect(account.write).not.toHaveBeenCalled();
  });

  it('is left alone by an answer that comes to the week it already holds', async () => {
    // The three controls hand this store a fresh object on every press, so a
    // gardener who walks the dial up and back down again arrives at the week the
    // account already has. `sameInvestment` is what sees that, part for part:
    // asking with `===` the way a band could would read it as a change and write
    // the account's own answer straight back to it.
    await open();

    await fireEvent.press(screen.getByTestId(TO_THE_SAME_WEEK));
    await tick();

    expect(screen.getByTestId(WEEK)).toHaveTextContent(said(STORED));
    expect(account.write).not.toHaveBeenCalled();
  });
});
