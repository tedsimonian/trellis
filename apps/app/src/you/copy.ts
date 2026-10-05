import type {
  ClockHour,
  NotificationKind,
  TimeInvestment,
  TimePeriod,
  TimeUnit,
  WeeklyTimeBudget,
} from '@trellis/domain';

import { timePhrase } from '../garden/onboarding-copy';
import { DEVICE_CLOCK_STYLE } from '../model/calendar';

export const YOU_TITLE = 'You';

export const GARDEN = 'Garden';
export const NOTIFICATIONS = 'Notifications';
export const DISPLAY = 'Display';
export const ACCOUNT = 'Account';

export const TIME_INVESTMENT = 'Your time';

export const MESSAGES = 'Daily message and frost warnings';

export const PHONE_NOTIFICATIONS = 'Phone notifications';

export const DELIVERY_TIME = 'Time';

export const NOTIFICATION_KIND_LABEL: Readonly<Record<NotificationKind, string>> = {
  daily_message: 'Daily message',
  frost_warning: 'Frost warnings',
};

export const THEME = 'Theme';
export const MEASUREMENTS = 'Measurements';
export const TEMPERATURE = 'Temperature';

export const ON = 'On';
export const OFF = 'Off';

export const NOTIFICATIONS_ARE_OFF = 'Notifications are off';

export const TURNED_OFF_IN_PHONE_SETTINGS = 'Turned off in phone settings';

export const NO_ADDRESS = 'no email on this account';

export const NO_EMAIL = 'No email';

export function zoneLine(zone: string): string {
  return `Hardiness zone ${zone}`;
}

const HOURS_ON_THE_CLOCK_FACE = 12;

export function hourLabel(hour: ClockHour): string {
  if (DEVICE_CLOCK_STYLE === 'twenty_four_hour') return `${String(hour)}:00`;
  const onTheFace =
    hour % HOURS_ON_THE_CLOCK_FACE === 0 ? HOURS_ON_THE_CLOCK_FACE : hour % HOURS_ON_THE_CLOCK_FACE;
  return `${String(onTheFace)} ${hour < HOURS_ON_THE_CLOCK_FACE ? 'AM' : 'PM'}`;
}

export const WHEN_IT_ARRIVES = 'Time';

const NONE_AT_NIGHT = 'No notifications at night.';

export function hourBoundLine(hours: readonly ClockHour[]): string {
  const first = hours.at(0);
  const last = hours.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error('The daily message has no hours to offer, so there is no bound to state.');
  }
  return `Any time from ${hourLabel(first)} to ${hourLabel(last)}. ${NONE_AT_NIGHT}`;
}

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

export function spacesKeepAndNewSpacesUse(spaces: number, kept: string, taken: string): string {
  const keeping =
    spaces === 1 ? `Your space keeps ${kept}.` : `Your ${String(spaces)} spaces keep ${kept}.`;
  return `${keeping} New spaces will use ${taken}.`;
}

export function moveSpacesQuestion(spaces: number, city: string): string {
  const yours = spaces === 1 ? 'your space' : `your ${String(spaces)} spaces`;
  return `Move ${yours} to ${city} too?`;
}

export function moveSpacesBody(spaces: number): string {
  const them = spaces === 1 ? 'it' : 'them';
  return `I'll plan ${them} again for the new place. Your plants and answers stay.`;
}

export function moveThem(spaces: number, city: string): string {
  return `Yes, move ${spaces === 1 ? 'it' : 'them'} to ${city}`;
}

export function keepThem(spaces: number, city: string): string {
  return `No, keep ${spaces === 1 ? 'it' : 'them'} in ${city}`;
}

export const MOVING_YOUR_SPACES = 'Moving your spaces';

export const COULD_NOT_MOVE_SPACES = "Couldn't move your spaces";

export function couldNotGetWeather(city: string): string {
  return `Couldn't get the weather for ${city}, so nothing moved. Check your connection and try again.`;
}

export function takeCity(city: string): string {
  return `Use ${city} from now on`;
}

export function keepCity(city: string): string {
  return `Keep ${city}`;
}

export const A_LONGER_SEASON = 'That place has a longer growing season than your current one.';

export const SIGN_OUT = 'Sign out';

export const ANSWERS_STILL_ON_THIS_PHONE =
  "Some of your answers aren't saved to your account yet. If you sign out now, you'll lose them.";

export const SIGNING_YOU_OUT = 'Signing out…';

export const COULD_NOT_SIGN_YOU_OUT = "Couldn't sign out";

export const ACCOUNT_TITLE = 'Account';

export const BACK_TO_YOU = 'Back';

export const APP = 'App';

export const EMAIL = 'Email';
export const SIGNED_IN_WITH = 'Signed in with';
export const GOOGLE = 'Google';
