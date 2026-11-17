import { UNTRUSTED_TERRAIN_MARGIN_DAYS } from '@trellis/climate/pure';
import type {
  ClockHour,
  NotificationKind,
  TimeInvestment,
  TimePeriod,
  TimeUnit,
  UnitSystem,
  WeeklyTimeBudget,
} from '@trellis/domain';

import { timePhrase } from '../garden/setup/onboarding-copy';
import { DEVICE_CLOCK_STYLE } from '../model/calendar';
import type { ThemeChoice } from '../ui/theme-choice';

export const YOU_TITLE = 'You';

export const GARDEN = 'Garden';
export const NOTIFICATIONS = 'Notifications';
export const DISPLAY = 'Display';
export const ACCOUNT = 'Account';
export const PRIVACY_POLICY = 'Privacy policy';
export const HELP_AND_FEEDBACK = 'Help and feedback';
export const OPEN_SOURCE_LICENCES = 'Open-source licences';
export const SHARE_USAGE_DATA = 'Share usage data';
export const SHARE_USAGE_DATA_CAPTION =
  'Which screens and buttons get used. Never your garden or location.';

export const TIME_INVESTMENT = 'Your time';

export const DELIVERY_TIME = 'Daily message time';

export const NOTIFICATION_KIND_LABEL: Readonly<Record<NotificationKind, string>> = {
  daily_message: 'Daily message',
  frost_warning: 'Frost warnings',
};

export const NOTIFICATION_KIND_CAPTION: Readonly<Record<NotificationKind, string>> = {
  daily_message: 'Once a day, what to do today',
  frost_warning: "When frost is coming and your plants aren't covered, at any hour",
};

export const THEME = 'Theme';

export const THEME_CHOICE_LABEL: Readonly<Record<ThemeChoice, string>> = {
  system: 'Same as phone',
  light: 'Light',
  dark: 'Dark',
};

export const UNIT_SYSTEM_CAPTION: Readonly<Record<UnitSystem, string>> = {
  // eslint-disable-next-line no-restricted-syntax -- These name the units each system uses; no figure is stated.
  imperial: 'inches, feet, US gallons',
  // eslint-disable-next-line no-restricted-syntax -- These name the units each system uses; no figure is stated.
  metric: 'centimeters, meters, liters',
};
export const MEASUREMENTS = 'Measurements';
export const TEMPERATURE = 'Temperature';

export const NOTIFICATIONS_OFF_FOR_TRELLIS =
  "Notifications are off, so frost warnings can't reach you.";

export const TURN_ON = 'Turn on';

export const NOTIFICATIONS_BLOCKED = 'Off';

export function notificationsSummary(
  dailyHour: ClockHour | null,
  frostWarningsOn: boolean,
): string {
  const daily =
    dailyHour === null ? 'Daily message off' : `Daily message at ${hourLabel(dailyHour)}`;
  return `${daily} · Frost warnings ${frostWarningsOn ? 'on' : 'off'}`;
}

export const NO_EMAIL = 'No email';

const HOURS_ON_THE_CLOCK_FACE = 12;

export function hourLabel(hour: ClockHour): string {
  if (DEVICE_CLOCK_STYLE === 'twenty_four_hour') return `${String(hour)}:00`;
  const onTheFace =
    hour % HOURS_ON_THE_CLOCK_FACE === 0 ? HOURS_ON_THE_CLOCK_FACE : hour % HOURS_ON_THE_CLOCK_FACE;
  return `${String(onTheFace)} ${hour < HOURS_ON_THE_CLOCK_FACE ? 'AM' : 'PM'}`;
}

export const WHEN_IT_ARRIVES = 'Daily message time';

export function hourBoundLine(hours: readonly ClockHour[]): string {
  const first = hours.at(0);
  const last = hours.at(-1);
  if (first === undefined || last === undefined) {
    throw new Error('The daily message has no hours to offer, so there is no bound to state.');
  }
  return `Any time from ${hourLabel(first)} to ${hourLabel(last)}.`;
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

export const PERIOD_UNDER_DIAL_LABEL: Readonly<Record<TimePeriod, string>> = {
  day: 'A day',
  week: 'A week',
  every_two_weeks: 'Every 2 weeks',
  month: 'A month',
  year: 'A year',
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

export function moveGardenQuestion(city: string): string {
  return `Move your garden to ${city}?`;
}

export const MOVE_BODY =
  "I'll plan your spaces again for the new place. Your plants and answers stay.";

export const MOVE = 'Move';

export const MOVE_SENSORS_HEADING = 'Your sensors';

export const MOVE_SENSORS_BODY =
  "A sensor keeps feeding the place it was set up for. Turn on each one that's moving with you. I remove the rest.";

export const COMING_WITH_ME = 'Coming with me';

export const LEAVING_BEHIND = "Leaving behind. I'll remove it.";

export function movedAndSensorsRemoved(label: string, removed: number): string {
  const sensors = removed === 1 ? 'Sensor' : `${String(removed)} sensors`;
  return `${movedTo(label)} ${sensors} removed.`;
}

export const MOVING_YOUR_SPACES = 'Moving your spaces';

export const COULD_NOT_MOVE_SPACES = "Couldn't move your spaces";

export function couldNotGetWeather(city: string): string {
  return `Couldn't get the weather for ${city}, so nothing moved. Check your connection and try again.`;
}

export function keepPlace(label: string): string {
  return `Keep ${label.split(',')[0]}`;
}

export function nowIn(label: string): string {
  return `Now: ${label}`;
}

export function movedTo(label: string): string {
  return `Moved to ${label}. Your tasks are updated.`;
}

export function seasonDifference(days: number, label: string): string {
  const gap = Math.abs(days);
  const unit = gap === 1 ? 'growing day' : 'growing days';
  const more = days > 0 ? 'more' : 'fewer';
  return `That's ${String(gap)} ${more} ${unit} than ${label.split(',')[0]}.`;
}

export const MOVE_YOUR_GARDEN = 'Move your garden';

export const FROST_DATES_MOVED = `Frost dates here are less certain, so I plan ${String(UNTRUSTED_TERRAIN_MARGIN_DAYS)} days on the safe side.`;

export const SIGN_OUT = 'Sign out';

export const ANSWERS_STILL_ON_THIS_PHONE =
  "Some of your answers aren't saved to your account yet. If you sign out now, you'll lose them. Stay online for a moment and I'll save them.";

export const SIGN_OUT_AND_LOSE_ANSWERS = 'Sign out and lose some answers?';

export const SIGN_OUT_LOSES_UNSAVED_ANSWERS = 'Answers not saved to your account are lost.';

export const STAY_SIGNED_IN = 'Stay signed in';

export const SIGNING_YOU_OUT = 'Signing out…';

export const COULD_NOT_SIGN_YOU_OUT = "Couldn't sign out";

export const ACCOUNT_TITLE = 'Account';

export const BACK_TO_YOU = 'Back';

export const ABOUT = 'About';

export const EMAIL = 'Email';
export const SIGNED_IN_WITH = 'Signed in with';
