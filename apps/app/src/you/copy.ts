import type {
  ClockHour,
  NotificationKind,
  TimeInvestment,
  TimePeriod,
  TimeUnit,
  WeeklyTimeBudget,
} from '@trellis/domain';

import { timePhrase } from '../garden/onboarding-copy';

export const YOU_TITLE = 'You';

export const GARDEN = 'Garden';
export const NOTIFICATIONS = 'Notifications';
export const DISPLAY = 'Display';
export const ACCOUNT = 'Account';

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

export const CLOSE_AND_KEEP_THE_THEME = 'Close and keep the theme';
export const CLOSE_AND_KEEP_THE_MEASUREMENTS = 'Close and keep the measurements';
export const CLOSE_AND_KEEP_THE_TEMPERATURE = 'Close and keep the temperature';

export const ON = 'On';
export const OFF = 'Off';

export const NONE_DELIVERED = 'None delivered';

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

export const COULD_NOT_SAVE_NOTIFICATIONS = "Couldn't save. Try again.";

export const COULD_NOT_SAVE_UNITS = "Couldn't save your units yet. I'll keep trying.";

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

export const TIME_CHOICE_LABEL: Readonly<Record<WeeklyTimeBudget, string>> = {
  ten_minutes: 'About 10 minutes a week',
  thirty_minutes: 'About 30 minutes a week',
  one_hour: 'About an hour a week',
  two_hours: 'About 2 hours a week',
  hour_plus: '3 hours or more a week',
};

export const SET_EXACT_TIME = 'Set an exact amount';
export const HIDE_EXACT_TIME = 'Hide the exact amount';

export const LESS_TIME = 'Less time';
export const MORE_TIME = 'More time';

export function couldNotSaveTimeInvestment(stored: TimeInvestment): string {
  return `Couldn't save. Your time is still ${investmentPhrase(stored)}.`;
}

export function couldNotSaveCity(city: string): string {
  return `Couldn't save. New spaces still use ${city}.`;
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

export const ANSWERS_STILL_ON_THIS_PHONE =
  'Some of your answers have not reached your account yet. Sign out now and your diary loses them.';

export const SIGNING_YOU_OUT = 'Signing you out';

export const COULD_NOT_SIGN_YOU_OUT = "Couldn't sign out";

export const ACCOUNT_TITLE = 'Account';

export const BACK_TO_YOU = 'Back';

export const APP = 'App';

export const EMAIL = 'Email';
export const SIGNED_IN_WITH = 'Signed in with';
export const GOOGLE = 'Google';
