import { type ClockHour, type NotificationKind } from '@trellis/domain';

import {
  readNotificationPreferences,
  writeNotificationPreferences,
} from './notification-preferences-account';
import {
  ACCOUNT_DEFAULT_NOTIFICATION_PREFERENCES,
  withNotification,
  type NotificationPreferences,
} from './notification-preferences';
import { useAccountSetting, type AccountSettingSource } from './use-account-setting';

export interface NotificationPreferencesHandle {
  readonly preferences: NotificationPreferences;
  readonly ready: boolean;
  readonly setNotification: (kind: NotificationKind, enabled: boolean) => void;
  readonly setHour: (hour: ClockHour) => void;
  readonly saveFailed: boolean;
}

const NOTIFICATION_PREFERENCES: AccountSettingSource<NotificationPreferences> = {
  setting: 'notifications',
  read: readNotificationPreferences,
  write: writeNotificationPreferences,
  same: Object.is,
  fallback: ACCOUNT_DEFAULT_NOTIFICATION_PREFERENCES,
};

export function useNotificationPreferences(): NotificationPreferencesHandle {
  const setting = useAccountSetting(NOTIFICATION_PREFERENCES);
  return {
    preferences: setting.chosen,
    ready: setting.ready,
    saveFailed: setting.saveFailed,
    setNotification: (kind, enabled) => {
      setting.change((current) => withNotification(current, kind, enabled));
    },
    setHour: (hour) => {
      setting.change((current) => ({ ...current, hourLocal: hour }));
    },
  };
}
