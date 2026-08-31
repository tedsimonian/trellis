import { NOTIFICATION_CHANNELS, type NotificationChannel } from '@trellis/domain';

import type { PermissionState } from './asking';
import { CHANNEL_COPY } from './copy';

/**
 * Getting this phone an address, and the three calls that takes.
 *
 * The rules are here and the platform is passed in, which is the split
 * `profile.ts` and `sign-out.ts` already keep in this app: what is worth
 * testing is the order and the failure handling, and what makes it untestable
 * is Play Services and a native module. Everything below takes its calls as
 * arguments, so a test decides what the platform says.
 *
 * Nothing here throws. A phone with no permission, no network or no project id
 * is an ordinary phone, and the product's answer to all three is the same: this
 * gardener has no address yet, the server sends them nothing, and the app says
 * nothing about it. There is no screen anywhere that reports a missing push
 * token, because there is nothing a gardener could do with one.
 */

/** What one attempt at getting an address produced. */
export type RegistrationOutcome =
  | { readonly kind: 'registered'; readonly token: string }
  | { readonly kind: 'refused'; readonly permission: PermissionState }
  | { readonly kind: 'unavailable'; readonly reason: string };

/** Everything this module needs from the platform and from the database. */
export interface RegistrationCalls {
  /** Puts the platform's own question up, and answers what the gardener said. */
  readonly ask: () => Promise<PermissionState>;
  /** Asks the push service for this installation's address. */
  readonly token: () => Promise<string>;
  /** Hands the address to `register_push_device`, which takes the profile from the session. */
  readonly store: (
    token: string,
  ) => Promise<{ readonly error: { readonly message: string } | null }>;
}

/**
 * Asks, then registers, in that order and never the other way round.
 *
 * A token cannot be fetched before permission is granted on either platform, so
 * the order is the platform's rather than a preference. What is a decision is
 * that a refusal is not a failure and produces no message anywhere: the design
 * system's promise is one message a morning, and a gardener who declines it has
 * simply declined it.
 *
 * @param calls - The platform and the database.
 * @returns What happened.
 */
export async function registerThisPhone(calls: RegistrationCalls): Promise<RegistrationOutcome> {
  const permission = await calls.ask();
  if (permission !== 'granted') return { kind: 'refused', permission };

  try {
    const token = await calls.token();
    const { error } = await calls.store(token);
    if (error !== null) return { kind: 'unavailable', reason: error.message };
    return { kind: 'registered', token };
  } catch (thrown) {
    // The push service is reached over the network and the project id is read
    // from the build, so both a phone with no signal and a build with no
    // project raise here. Neither is worth a screen.
    return { kind: 'unavailable', reason: reasonFrom(thrown) };
  }
}

/** Whatever was thrown, as one line worth keeping. */
function reasonFrom(thrown: unknown): string {
  return thrown instanceof Error ? thrown.message : String(thrown);
}

/**
 * One Android notification channel, in the shape the platform takes.
 *
 * Android reads a channel's importance off the channel the app created and
 * ignores anything a payload asks for, and a channel's importance cannot be
 * raised after it exists. So these are created at first launch, before anything
 * has ever been sent, and they are created from the same table the server sends
 * against.
 */
export interface ChannelSpec {
  readonly id: NotificationChannel;
  /** What the phone's own notification list calls it. */
  readonly name: string;
  /** The line Android draws under that name. */
  readonly description: string;
  readonly importance: 'low' | 'default' | 'high';
  readonly sound: boolean;
}

/**
 * The three channels this app creates, in the order the design system lists
 * them.
 *
 * The interrupt has its own channel for a stated reason: it can then be kept
 * while the digest is muted, which is the whole reason there are three rather
 * than one. A gardener who mutes the morning message still gets the frost
 * warning, and Android is where that is actually enforced.
 *
 * **Which is why each one carries a name and a sentence.** That list is the only
 * per-kind control the product has, and the design system leaves it to the phone
 * rather than drawing one of its own. A row called `frost.interrupt` is not a
 * choice anybody can make, so the words come off `notify/copy.ts` and the
 * behaviour off the shared table, joined here.
 *
 * @returns Every channel, as the platform takes it.
 */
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
