import { NOTIFICATION_CHANNELS } from '@trellis/domain';
import { describe, expect, it, vi } from 'vitest';

import type { PermissionState } from './asking';
import { CHANNEL_COPY } from './copy';
import { channelsToCreate, registerThisPhone, type RegistrationCalls } from './register';

/**
 * Getting this phone an address, in the order the platform requires and with
 * every way it can fail ending quietly.
 *
 * The three calls are given rather than reached for, which is what makes the
 * order and the failure handling testable without Play Services. See
 * `register.ts`, and `profile.ts`, which is the same split around sign-in.
 */

/** The address the push service hands back. */
const TOKEN = 'ExponentPushToken[abcdefghijklmnopqrstuv]';

/**
 * The three calls, with whatever answers this case needs.
 *
 * @param overrides - What to answer instead.
 * @returns The calls, and the spies behind them.
 */
function calls(overrides: Partial<RegistrationCalls> = {}): {
  readonly calls: RegistrationCalls;
  readonly store: ReturnType<typeof vi.fn>;
  readonly token: ReturnType<typeof vi.fn>;
} {
  const token = vi.fn(async () => Promise.resolve(TOKEN));
  const store = vi.fn(async () => Promise.resolve({ error: null }));
  return {
    calls: {
      ask: async (): Promise<PermissionState> => Promise.resolve('granted'),
      token,
      store,
      ...overrides,
    },
    store,
    token,
  };
}

describe('getting an address', () => {
  it('asks, then registers, and answers with the address', async () => {
    const { calls: made, store } = calls();

    const outcome = await registerThisPhone(made);

    expect(outcome).toStrictEqual({ kind: 'registered', token: TOKEN });
    expect(store).toHaveBeenCalledWith(TOKEN);
  });

  it('never asks the push service for a token the gardener has not allowed', async () => {
    // A token cannot be fetched before permission on either platform, so this is
    // the platform's order rather than a preference. Asking anyway would be a
    // call that fails on the device and looks like a defect in the log.
    const {
      calls: made,
      token,
      store,
    } = calls({
      ask: async (): Promise<PermissionState> => Promise.resolve('denied'),
    });

    const outcome = await registerThisPhone(made);

    expect(outcome).toStrictEqual({ kind: 'refused', permission: 'denied' });
    expect(token).not.toHaveBeenCalled();
    expect(store).not.toHaveBeenCalled();
  });

  it('treats a refusal as an ordinary answer rather than as a failure', async () => {
    const { calls: made } = calls({
      ask: async (): Promise<PermissionState> => Promise.resolve('unknown'),
    });

    const outcome = await registerThisPhone(made);

    expect(outcome.kind).toBe('refused');
  });

  it('does not throw when the push service cannot be reached', async () => {
    // A phone with no signal and a build with no project id both raise here, and
    // neither is something a gardener could act on. The product's answer to both
    // is that this gardener has no address yet.
    const { calls: made } = calls({
      token: async (): Promise<string> => Promise.reject(new Error('no signal')),
    });

    const outcome = await registerThisPhone(made);

    expect(outcome).toStrictEqual({ kind: 'unavailable', reason: 'no signal' });
  });

  it('does not throw when the database refuses the token', async () => {
    const { calls: made } = calls({
      store: async (): Promise<{ error: { message: string } }> =>
        Promise.resolve({ error: { message: 'no session' } }),
    });

    const outcome = await registerThisPhone(made);

    expect(outcome).toStrictEqual({ kind: 'unavailable', reason: 'no session' });
  });
});

describe('the channels this app creates', () => {
  it('creates one per channel the design system names, and no other', () => {
    // Android reads a channel's importance off the channel rather than off the
    // payload, so the phone and the server have to be working from one table.
    expect(channelsToCreate().map((channel) => channel.id)).toStrictEqual(
      Object.keys(NOTIFICATION_CHANNELS),
    );
  });

  it('names every channel in words, so the phone’s own list is a choice anybody can make', () => {
    // The list of categories under this app's name is the only per-kind control
    // the product has, and the design system leaves it to the phone rather than
    // drawing one. Until 22 August 2026 every row in it carried the raw
    // identifier, so the choice on offer was between `digest.quiet`,
    // `digest.active` and `frost.interrupt`.
    for (const channel of channelsToCreate()) {
      expect(channel.name).toBe(CHANNEL_COPY[channel.id].name);
      expect(channel.description).toBe(CHANNEL_COPY[channel.id].description);
      expect(channel.name).not.toContain(channel.id);
    }
  });

  it('gives the frost interrupt a channel of its own, louder than either digest', () => {
    // The whole reason there are three rather than one: a gardener who mutes the
    // morning message still gets the frost warning, and Android is where that is
    // actually enforced.
    const byId = new Map(channelsToCreate().map((channel) => [channel.id, channel]));

    expect(byId.get('frost.interrupt')?.importance).toBe('high');
    expect(byId.get('digest.quiet')?.importance).toBe('low');
    expect(byId.get('digest.quiet')?.sound).toBe(false);
  });
});
