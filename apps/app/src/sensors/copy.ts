import type { SensorSource } from '@trellis/domain';

export const SENSORS = 'Sensors';

export const TRY_AGAIN = 'Try again';

export const NONE_YET = 'None yet';

export const ADD_A_SENSOR = 'Add a sensor';

export const NO_SENSORS =
  'A rain gauge tells me how much rain really fell. I use it instead of the forecast for the plants outdoors, so I skip watering after a storm and ask for it when the forecast was wrong.';

export const ALL_UNDER_COVER = "Your plants are under cover, so rain won't change your tasks.";

export const NO_PLACE_YET = 'Set up a space first. A sensor belongs to your garden.';

export const BACK_TO_SENSORS = 'Back';

export const RAIN_GAUGE = 'Rain gauge';

export const MEASURES = 'Measures';

export const RAIN_THIS_WEEK = 'Rain this week, measured days';

export const FORECAST_USED_ON = 'Forecast used on';

export const NOT_A_FULL_DAY = 'Not a full day, so I used the forecast';

export const SENSOR_NAME = 'Name';

export const SAVE_NAME = 'Save name';

export const REMOVE_SENSOR = 'Remove sensor';

export const SENSOR_REMOVED = 'Sensor removed';

export const WAITING_FOR_THE_FIRST_READING = 'Waiting for the first reading';

export const SOURCE_LABEL: Readonly<Record<SensorSource, string>> = {
  ecowitt: 'Ecowitt',
  ambient_weather: 'Ambient Weather',
  web_push: 'Web push',
};

export function stationOf(source: SensorSource): string {
  return `${SOURCE_LABEL[source]} station`;
}

export const PICK_WHAT_YOU_HAVE = 'Pick what you have.';

export const CONNECT_ECOWITT = 'Connect Ecowitt';

export const ECOWITT_KEYS_BODY =
  'Sign in at ecowitt.net. Open your profile, then API Keys. Copy the application key and the API key from there. I only read your rain.';

export const APPLICATION_KEY = 'Application key';

export const API_KEY = 'API key';

export const FIND_MY_STATION = 'Find my station';

export const FINDING_YOUR_STATION = 'Finding your station';

export const PICK_YOUR_STATION = 'Pick your station';

export const NO_STATIONS = "Those keys don't reach a station. Check them and try again.";

export const NAME_YOUR_SENSOR = 'Name';

export const STATION_ALREADY_CONNECTED = 'Already connected';

export const CONNECT = 'Connect';

export const CONNECTING = 'Connecting';

export const COULD_NOT_CONNECT = "Couldn't connect the sensor";

export const COULD_NOT_FIND_STATION = "Couldn't find your station";

export const COULD_NOT_LOAD_SENSORS = "Couldn't load your sensors";

export const CHECK_YOUR_CONNECTION = 'Check your connection and try again.';

export const COULD_NOT_RENAME_SENSOR = "Couldn't save the name";

export const NO_ENGINE_ADDRESS = "This build can't connect sensors. Update the app and try again.";

export const NOT_SIGNED_IN = 'Sign in to connect a sensor.';

export const THE_ENGINE_DID_NOT_ANSWER = "I couldn't reach the service. Try again in a minute.";

const MINUTES_PER_HOUR = 60;

export const HEARD_FROM_YESTERDAY = 'Heard from yesterday';

export function heardFrom(minutes: number): string {
  if (minutes < 1) return 'Heard from just now';
  if (minutes < MINUTES_PER_HOUR) return `Heard from ${String(minutes)} min ago`;
  return `Heard from ${String(Math.floor(minutes / MINUTES_PER_HOUR))} hr ago`;
}

export function notHeardFromSince(weekday: string): string {
  return `Not heard from since ${weekday}`;
}

export function sensorCount(count: number): string {
  return `${String(count)} sensors`;
}

export function dayCount(count: number): string {
  return count === 1 ? '1 day' : `${String(count)} days`;
}
