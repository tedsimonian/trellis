import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ANSWER_LOG_KEY } from '../device-keys';
import { ThemeProvider } from '../theme';
import { Pressable } from '../ui/pressable';
import { type AnswerDraft, type AnswerLog } from './answers';
import { RecordProvider, useRecord } from './provider';

/**
 * What happens when two jobs are answered before either render lands, and what
 * happens when the write fails.
 *
 * Finding 9 of the code-practices audit of 2026-08-10, at the place it costs the
 * most. `append` used to fold the new answer into the log the screen was drawn
 * from, so two answers in one tick both started from the log before either, and
 * the second erased the first. It went to device storage that way, which is the
 * gardener's own answer being written over.
 *
 * The failure path is here too, because the change that fixed the fold also
 * moved the write. The failed state and the retry it offers are drawn by the
 * design system, so they have to keep behaving exactly as they did.
 */

/** How the probe drives the store, and what the assertions read back. */
const BOTH = 'both';
const RETRY = 'retry';
const COUNT = 'count';
const FAILED = 'failed';

/** The day these answers were given, which every draft carries. */
const TODAY = '2026-08-10';

/** Two jobs from the same stack, answered one after the other in one handler. */
const FIRST: AnswerDraft = { answer: 'not-today', taskId: 'task-one', answeredOn: TODAY };
const SECOND: AnswerDraft = { answer: 'not-today', taskId: 'task-two', answeredOn: TODAY };

/**
 * The theme, fixed rather than resolved.
 *
 * The probe's control is the app's own `Pressable`, which reads the palette so
 * that it can draw its focus ring, so this file needs a theme to render at all.
 * `use-theme` is the platform half, device storage and the light sensor, and
 * both are proved elsewhere; replacing it keeps this file about the store.
 */
vi.mock('../use-theme', () => ({
  useTheme: () => ({
    choice: 'system',
    scheme: 'light',
    ready: true,
    setChoice: () => undefined,
  }),
}));

/** Device storage, replaced per test so one test cannot see another's writes. */
const storage = {
  getItem: vi.fn<(key: string) => Promise<string | null>>(),
  setItem: vi.fn<(key: string, value: string) => Promise<void>>(),
};

vi.mock('@react-native-async-storage/async-storage', () => ({
  default: {
    getItem: (key: string) => storage.getItem(key),
    setItem: (key: string, value: string) => storage.setItem(key, value),
  },
}));

/** A screen that answers two jobs in one press, and states what the store holds. */
function Probe(): React.JSX.Element {
  const record = useRecord();
  return (
    <>
      <Text testID={COUNT}>{record.log === null ? 'reading' : String(record.log.length)}</Text>
      <Text testID={FAILED}>{record.saveFailed ? 'failed' : 'saved'}</Text>
      <Pressable
        testID={BOTH}
        onPress={() => {
          record.append(FIRST);
          record.append(SECOND);
        }}
      />
      <Pressable
        testID={RETRY}
        onPress={() => {
          record.retry();
        }}
      />
    </>
  );
}

/** Renders the probe under the real provider and waits for the stored log to be read. */
async function openTheStore(): Promise<void> {
  await render(
    <ThemeProvider>
      <RecordProvider>
        <Probe />
      </RecordProvider>
    </ThemeProvider>,
  );
  await waitFor(() => {
    expect(screen.getByTestId(COUNT)).toHaveTextContent('0');
  });
}

/**
 * The task ids in the log of the most recent write.
 *
 * The key is asserted here rather than in each test, because every write in this
 * file is the same store and a write under another key would be a different
 * defect entirely.
 *
 * @returns Every id written, in the order the log holds them.
 */
function lastWrittenTaskIds(): readonly string[] {
  const call = storage.setItem.mock.calls.at(-1);
  expect(call?.[0]).toBe(ANSWER_LOG_KEY);
  const log = JSON.parse(String(call?.[1])) as AnswerLog;
  return log.map((record) => record.taskId);
}

beforeEach(() => {
  storage.getItem.mockReset();
  storage.setItem.mockReset();
  storage.getItem.mockResolvedValue(JSON.stringify([]));
  storage.setItem.mockResolvedValue(undefined);
});

describe('the gardener answering two jobs in one tick', () => {
  it('keeps both, on screen and on the device', async () => {
    await openTheStore();

    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(COUNT)).toHaveTextContent('2');
    });
    await waitFor(() => {
      expect(lastWrittenTaskIds()).toStrictEqual(['task-one', 'task-two']);
    });
  });

  it('writes nothing until there is an answer to write', async () => {
    await openTheStore();

    // The empty log just read is what the device already holds.
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});

describe('the store failing to write', () => {
  it('says so, and sends the same log again when the gardener retries', async () => {
    await openTheStore();
    storage.setItem.mockRejectedValueOnce(new Error('the device refused'));

    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('failed');
    });
    // The answers stay on screen. Nothing has been lost, which is what the
    // failed state says.
    expect(screen.getByTestId(COUNT)).toHaveTextContent('2');
    expect(storage.setItem).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId(RETRY));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('saved');
    });
    expect(storage.setItem).toHaveBeenCalledTimes(2);
    expect(lastWrittenTaskIds()).toStrictEqual(['task-one', 'task-two']);
  });

  it('tries once per answer rather than looping on a device that keeps refusing', async () => {
    await openTheStore();
    storage.setItem.mockRejectedValue(new Error('the device refused'));

    await fireEvent.press(screen.getByTestId(BOTH));

    await waitFor(() => {
      expect(screen.getByTestId(FAILED)).toHaveTextContent('failed');
    });
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });
});
