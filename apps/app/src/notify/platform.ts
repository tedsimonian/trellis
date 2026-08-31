import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { z } from 'zod';

import { supabase } from '../supabase';
import type { PermissionState } from './asking';
import { channelsToCreate, type ChannelSpec, type RegistrationCalls } from './register';

/**
 * The platform side of being reachable: the permission, the address and the
 * three Android channels.
 *
 * Wiring, with no decision in it, which is the same shape `google-auth.ts`
 * keeps beside `profile.ts`. Everything worth testing is in `asking.ts` and
 * `register.ts`; this file exists so those two never have to import a native
 * module.
 */

/** How the platform's own three answers map onto the app's. */
const PERMISSION_BY_STATUS: Readonly<Record<string, PermissionState>> = {
  granted: 'granted',
  denied: 'denied',
  undetermined: 'unknown',
};

/** How a channel's stated importance maps onto Android's own constants. */
const ANDROID_IMPORTANCE: Readonly<
  Record<ChannelSpec['importance'], Notifications.AndroidImportance>
> = {
  low: Notifications.AndroidImportance.LOW,
  default: Notifications.AndroidImportance.DEFAULT,
  high: Notifications.AndroidImportance.HIGH,
};

/**
 * The sound file a channel plays, or none.
 *
 * `default` is the platform's own, which is what the design system means by a
 * digest on a day with work making a sound: the phone's notification sound and
 * not one this product chose. `null` is silence, which is what makes the quiet
 * digest quiet.
 */
const PLATFORM_SOUND = 'default';

/**
 * What the platform says about being allowed to reach this phone right now.
 *
 * A platform that cannot answer is read as a refusal rather than as unknown,
 * which is what stops the app putting a dialog up on something that has no
 * dialog to show: the web target the visual harness runs against is the case
 * that exists today. The two answers have the same consequence anyway, which is
 * no address on file and nothing sent.
 *
 * @returns What the platform says, or a refusal where it cannot say.
 */
export async function readPermission(): Promise<PermissionState> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return PERMISSION_BY_STATUS[status] ?? 'unknown';
  } catch {
    return 'denied';
  }
}

/** Puts the platform's own question up. */
async function askPermission(): Promise<PermissionState> {
  const { status } = await Notifications.requestPermissionsAsync();
  return PERMISSION_BY_STATUS[status] ?? 'unknown';
}

/**
 * The one field of the manifest a push token is minted against.
 *
 * Parsed rather than read, because `extra` is an open bag the Expo config can
 * put anything into and a project id that arrived as something other than a
 * string would reach the push service as one anyway.
 */
const easExtraSchema = z.object({ projectId: z.string().min(1) });

/**
 * This installation's address on the push service.
 *
 * The project id comes from the manifest rather than from a constant, because
 * it is what ties a token to the EAS project the build was made under and
 * `app.config.ts` already holds the one copy of it.
 */
async function readPushToken(): Promise<string> {
  const eas = easExtraSchema.safeParse(Constants.expoConfig?.extra?.['eas']);
  if (!eas.success) {
    throw new Error('This build carries no EAS project id, so it can have no push address.');
  }
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId: eas.data.projectId });
  return data;
}

/** The one write: `register_push_device` takes the profile from the session. */
async function storePushToken(
  token: string,
): Promise<{ readonly error: { readonly message: string } | null }> {
  const { error } = await supabase.rpc('register_push_device', { p_token: token });
  return { error };
}

/** Everything `registerThisPhone` needs, against the real platform. */
export const registrationCalls: RegistrationCalls = {
  ask: askPermission,
  token: readPushToken,
  store: storePushToken,
};

/**
 * Creates the three Android channels, once per launch.
 *
 * Android ignores the importance a payload asks for and reads the channel's
 * instead, and a channel's importance cannot be raised after it exists. So this
 * runs before anything has ever been sent, and it runs from the same table the
 * server sends against: a channel the phone made quiet and the server sends
 * loud is a frost warning posted silently, and nothing anywhere would report
 * it.
 *
 * The name and the sentence under it are the gardener's only per-kind control,
 * and they are the phone's list rather than a screen in this app: see
 * `notify/copy.ts`. They were the raw identifiers until 22 August 2026, which
 * offered a gardener a choice between `digest.quiet` and `frost.interrupt`.
 *
 * Nothing on iOS, which has no channels at all: there the importance travels
 * with each message, as `interruptionLevel`.
 */
export async function createNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  for (const channel of channelsToCreate()) {
    await Notifications.setNotificationChannelAsync(channel.id, {
      name: channel.name,
      description: channel.description,
      importance: ANDROID_IMPORTANCE[channel.importance],
      sound: channel.sound ? PLATFORM_SOUND : null,
    });
  }
}
