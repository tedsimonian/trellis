import { NOTIFICATION_CHANNELS, type NotificationChannel } from '@trellis/domain';

import type { PermissionState } from './asking';
import { CHANNEL_COPY } from './copy';

export type RegistrationOutcome =
  | { readonly kind: 'registered'; readonly token: string }
  | { readonly kind: 'refused'; readonly permission: PermissionState }
  | { readonly kind: 'unavailable'; readonly reason: string };

export interface RegistrationCalls {
  readonly ask: () => Promise<PermissionState>;
  readonly token: () => Promise<string>;
  readonly store: (
    token: string,
  ) => Promise<{ readonly error: { readonly message: string } | null }>;
}

// Neither platform mints a push token before notification permission is granted, so the order is theirs rather than a preference.
export async function registerThisPhone(calls: RegistrationCalls): Promise<RegistrationOutcome> {
  const permission = await calls.ask();
  if (permission !== 'granted') return { kind: 'refused', permission };

  try {
    const token = await calls.token();
    const { error } = await calls.store(token);
    if (error !== null) return { kind: 'unavailable', reason: error.message };
    return { kind: 'registered', token };
  } catch (thrown) {
    return { kind: 'unavailable', reason: reasonFrom(thrown) };
  }
}

function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

export interface ChannelSpec {
  readonly id: NotificationChannel;
  readonly name: string;
  readonly description: string;
  readonly importance: 'low' | 'default' | 'high';
  readonly sound: boolean;
}

export function channelsToCreate(): readonly ChannelSpec[] {
  return Object.entries(NOTIFICATION_CHANNELS).map(([id, spec]) => {
    const channel = id as NotificationChannel;
    return {
      id: channel,
      name: CHANNEL_COPY[channel].name,
      description: CHANNEL_COPY[channel].description,
      importance: spec.androidImportance,
      sound: spec.sound,
    };
  });
}
