import { LAST_CLOCK_HOUR, clockHour, type ClockHour } from './brands.js';
import { NOTIFICATION_POLICY } from './constants.js';
import type { NotificationChannel, NotificationKind } from './generated/enums.js';

export type AndroidImportance = 'low' | 'default' | 'high';

// iOS downgrades time-sensitive to active without the Time Sensitive Notifications entitlement.
export type IosInterruptionLevel = 'passive' | 'active' | 'time-sensitive';

export interface NotificationChannelSpec {
  readonly androidImportance: AndroidImportance;
  readonly iosInterruptionLevel: IosInterruptionLevel;
  readonly sound: boolean;
  readonly spendsDailyBudget: boolean;
  readonly heldByQuietHours: boolean;
}

// Android reads a notification's importance off the channel and ignores what the payload asks for, so both ends must agree on this table.
export const NOTIFICATION_CHANNELS: Readonly<Record<NotificationChannel, NotificationChannelSpec>> =
  {
    'digest.quiet': {
      androidImportance: 'low',
      iosInterruptionLevel: 'passive',
      sound: false,
      spendsDailyBudget: true,
      heldByQuietHours: true,
    },
    'digest.active': {
      androidImportance: 'default',
      iosInterruptionLevel: 'active',
      sound: true,
      spendsDailyBudget: true,
      heldByQuietHours: true,
    },
    'frost.interrupt': {
      androidImportance: 'high',
      iosInterruptionLevel: 'time-sensitive',
      sound: true,
      spendsDailyBudget: false,
      heldByQuietHours: false,
    },
  };

export function insideQuietHours(localHour: ClockHour): boolean {
  const { quietHoursStartLocal, quietHoursEndLocal } = NOTIFICATION_POLICY;
  return localHour >= quietHoursStartLocal || localHour < quietHoursEndLocal;
}

export const DIGEST_HOURS: readonly ClockHour[] = Array.from(
  { length: LAST_CLOCK_HOUR + 1 },
  (_, hour) => clockHour(hour),
).filter((hour) => !insideQuietHours(hour));

export interface NotificationKindSpec {
  readonly enabledByDefault: boolean;
  readonly deliveredAtTheChosenHour: boolean;
}

export const NOTIFICATION_KINDS: Readonly<Record<NotificationKind, NotificationKindSpec>> = {
  daily_message: { enabledByDefault: true, deliveredAtTheChosenHour: true },
  frost_warning: { enabledByDefault: true, deliveredAtTheChosenHour: false },
};

export const NOTIFICATION_KIND_BY_CHANNEL: Readonly<Record<NotificationChannel, NotificationKind>> =
  {
    'digest.quiet': 'daily_message',
    'digest.active': 'daily_message',
    'frost.interrupt': 'frost_warning',
  };

export type NotificationAnswers = Readonly<Partial<Record<NotificationKind, boolean>>>;

export function notificationIsWanted(
  kind: NotificationKind,
  answers: NotificationAnswers,
): boolean {
  return answers[kind] ?? NOTIFICATION_KINDS[kind].enabledByDefault;
}
