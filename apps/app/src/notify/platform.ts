import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { z } from 'zod';

import { supabase } from '../backend/supabase';
import type { PermissionState } from './asking';
import { channelsToCreate, type ChannelSpec, type RegistrationCalls } from './register';

const PERMISSION_BY_STATUS: Readonly<Record<string, PermissionState>> = {
  granted: 'granted',
  denied: 'denied',
  undetermined: 'unknown',
};

const ANDROID_IMPORTANCE: Readonly<
  Record<ChannelSpec['importance'], Notifications.AndroidImportance>
> = {
  low: Notifications.AndroidImportance.LOW,
  default: Notifications.AndroidImportance.DEFAULT,
  high: Notifications.AndroidImportance.HIGH,
};

const PLATFORM_SOUND = 'default';

export async function readPermission(): Promise<PermissionState> {
  try {
    const { status } = await Notifications.getPermissionsAsync();
    return PERMISSION_BY_STATUS[status] ?? 'unknown';
  } catch {
    return 'denied';
  }
}

async function askPermission(): Promise<PermissionState> {
  const { status } = await Notifications.requestPermissionsAsync();
  return PERMISSION_BY_STATUS[status] ?? 'unknown';
}

// Expo's `extra` is an open bag the app config can put anything into, so nothing about its shape is guaranteed.
const easExtraSchema = z.object({ projectId: z.string().min(1) });

async function readPushToken(): Promise<string> {
  const eas = easExtraSchema.safeParse(Constants.expoConfig?.extra?.['eas']);
  if (!eas.success) {
    throw new Error('This build carries no EAS project id, so it can have no push address.');
  }
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId: eas.data.projectId });
  return data;
}

async function storePushToken(
  token: string,
): Promise<{ readonly error: { readonly message: string } | null }> {
  const { error } = await supabase.rpc('register_push_device', { p_token: token });
  return { error };
}

export const registrationCalls: RegistrationCalls = {
  ask: askPermission,
  token: readPushToken,
  store: storePushToken,
};

// Android reads a notification's importance off the channel rather than the payload, and a channel's importance cannot be raised once it exists.
// iOS has no channels at all; there the importance travels with each message, as `interruptionLevel`.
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
