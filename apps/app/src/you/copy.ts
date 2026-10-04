import {
  positiveInt,
  type ClockHour,
  type NotificationKind,
  type TimeInvestment,
  type TimePeriod,
  type TimeUnit,
  type UnitPreferences,
} from '@trellis/domain';

import { timePhrase } from '../garden/onboarding-copy';
import { settingValueLabel } from '../ui/settings';

export const YOU_TITLE = 'You';

export const GARDEN = 'Garden';
export const NOTIFICATIONS = 'Notifications';
export const DISPLAY = 'Display';
export const ACCOUNT = 'Account';

export const NOTIFICATIONS_NONE_DELIVERED = 'Notifications, none delivered';

export const TIME_INVESTMENT = 'Time investment';

export const MESSAGES = 'Messages';

export const PHONE_NOTIFICATIONS = 'Phone notifications';

export const DELIVERY_TIME = 'Delivery time';

export const NOTIFICATION_KIND_LABEL: Readonly<Record<NotificationKind, string>> = {
  daily_message: 'Daily message',
  frost_warning: 'Frost warnings',
};

export const THEME = 'Theme';
export const MEASUREMENTS = 'Measurements';
export const TEMPERATURE = 'Temperature';

export const ON = 'On';
export const OFF = 'Off';

export const NONE_DELIVERED = 'None delivered';

export function changesItTo(value: string): string {
  return `Changes it to ${value}`;
}

export const NO_ADDRESS = 'no email on this account';

export const NO_EMAIL = 'No email';

export function zoneLine(zone: string): string {
  return `Zone ${zone}`;
}

const ON_THE_HOUR = '00';

export function hourLabel(hour: ClockHour): string {
  return `${String(hour)}:${ON_THE_HOUR}`;
}

export const NOT_WAIT_UNTIL_THE_MORNING =
  'It is the one thing that will not wait until the morning.';

export const WHEN_IT_ARRIVES = 'When it arrives';

const I_STAY_QUIET_OVERNIGHT = 'I stay quiet overnight.';

export function hourBoundLine(hours: readonly ClockHour[]): string {
  const first = hours.at(0);
  const last = hours.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error('The daily message has no hours to offer, so there is no bound to state.');
  }
  return `Anything from ${hourLabel(first)} to ${hourLabel(last)}. ${I_STAY_QUIET_OVERNIGHT}`;
}

export const CLOSE_AND_KEEP_THE_HOUR = 'Close and keep the hour';

const NOTHING_HAS_CHANGED = ' and nothing has changed. Try again.';

const YOU_READ = 'You read ';

const STILL_TO_REACH_THE_ACCOUNT =
  ' here. Your account has not taken that yet, and I will keep offering it.';

const STILL_PLAN_AGAINST = 'I still plan a new bed against ';

export const COULD_NOT_SAVE_NOTIFICATIONS = 'Your notifications are still as they were. Try again.';

export function couldNotSaveUnitsSentence(owed: UnitPreferences): string {
  const answer = `${settingValueLabel(owed.length)} and ${settingValueLabel(owed.temperature)}`;
  return `${YOU_READ}${answer}${STILL_TO_REACH_THE_ACCOUNT}`;
}

const EVERY: Readonly<Record<TimePeriod, string>> = {
  day: 'a day',
  week: 'a week',
  every_two_weeks: 'every 2 weeks',
  month: 'a month',
  year: 'a year',
};

export const PERIOD_LABEL: Readonly<Record<TimePeriod, string>> = {
  day: 'Every day',
  week: 'Every week',
  every_two_weeks: 'Every 2 weeks',
  month: 'Every month',
  year: 'Every year',
};

export const UNIT_LABEL: Readonly<Record<TimeUnit, string>> = {
  minute: 'Minutes',
  hour: 'Hours',
};

export function investmentPhrase(investment: TimeInvestment): string {
  return `${timePhrase(investment.amount, investment.unit)} ${EVERY[investment.period]}`;
}

export interface TimeChoiceCopy {
  readonly label: string;
  readonly investment: TimeInvestment;
}

export const TIME_CHOICES: readonly TimeChoiceCopy[] = [
  {
    label: 'About 10 minutes a week',
    investment: { amount: positiveInt(10), unit: 'minute', period: 'week' },
  },
  {
    label: 'About 30 minutes a week',
    investment: { amount: positiveInt(30), unit: 'minute', period: 'week' },
  },
  {
    label: 'About an hour a week',
    investment: { amount: positiveInt(1), unit: 'hour', period: 'week' },
  },
  {
    label: 'About 2 hours a week',
    investment: { amount: positiveInt(2), unit: 'hour', period: 'week' },
  },
  {
    label: '3 hours or more a week',
    investment: { amount: positiveInt(3), unit: 'hour', period: 'week' },
  },
];

export const SET_EXACT_TIME = 'Set an exact amount';
export const HIDE_EXACT_TIME = 'Hide the exact amount';

export const LESS_TIME = 'Less time';
export const MORE_TIME = 'More time';

const STILL_HAVE = 'You still have ';

export function couldNotSaveTimeInvestment(stored: TimeInvestment): string {
  return `${STILL_HAVE}${investmentPhrase(stored)}${NOTHING_HAS_CHANGED}`;
}

export function couldNotSaveCity(city: string): string {
  return `${STILL_PLAN_AGAINST}${city}${NOTHING_HAS_CHANGED}`;
}

export function bedsKeepAndNewBedsUse(beds: number, kept: string, taken: string): string {
  const keeping =
    beds === 1 ? `Your bed keeps ${kept}.` : `Your ${String(beds)} beds keep ${kept}.`;
  return `${keeping} New beds will use ${taken}.`;
}

export function moveBedsQuestion(beds: number, city: string): string {
  const yours = beds === 1 ? 'your bed' : `your ${String(beds)} beds`;
  return `Move ${yours} to ${city} too?`;
}

export function moveBedsBody(beds: number): string {
  const them = beds === 1 ? 'it' : 'them';
  return `I'll plan ${them} again for the new place. Your plants and answers stay.`;
}

export function moveThem(beds: number, city: string): string {
  return `Yes, move ${beds === 1 ? 'it' : 'them'} to ${city}`;
}

export function keepThem(beds: number, city: string): string {
  return `No, keep ${beds === 1 ? 'it' : 'them'} in ${city}`;
}

export const MOVING_YOUR_BEDS = 'Moving your beds';

export const COULD_NOT_MOVE_BEDS = "I couldn't move your beds";

export function couldNotGetWeather(city: string): string {
  return `I couldn't get the weather for ${city}, so nothing has moved. Try again when you have signal.`;
}

export function takeCity(city: string): string {
  return `Use ${city} from now on`;
}

export function keepCity(city: string): string {
  return `Keep ${city}`;
}

export const A_LONGER_SEASON = 'That is a longer season than the one you have been gardening in.';

export const SIGN_OUT = 'Sign out';

export const SIGNING_YOU_OUT = 'Signing you out';

export const COULD_NOT_SIGN_YOU_OUT = 'I could not sign you out.';

export const ACCOUNT_TITLE = 'Account';

export const BACK_TO_YOU = 'Back';

export const APP = 'App';

export const EMAIL = 'Email';
export const SIGNED_IN_WITH = 'Signed in with';
export const GOOGLE = 'Google';
