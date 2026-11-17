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

export const FIRST_READINGS_ARRIVE_OVERNIGHT = 'Your first readings arrive overnight.';

export const NO_RAIN_READINGS_YET =
  'No rain readings yet. Check that your station has a rain gauge and shows online at ecowitt.net.';

export const CONNECTED_FIRST_READINGS = 'Connected. First readings arrive overnight.';

export const SOURCE_LABEL: Readonly<Record<SensorSource, string>> = {
  ecowitt: 'Ecowitt',
  ambient_weather: 'Ambient Weather',
  web_push: 'Web push',
};

export function stationOf(source: SensorSource): string {
  return `${SOURCE_LABEL[source]} station`;
}

export const ONLY_ECOWITT_FOR_NOW = 'Only Ecowitt works for now.';

export const KEYS_ARE_KEPT = 'I keep the keys to read your rain. Removing the sensor deletes them.';

export const CONNECT_ECOWITT = 'Connect Ecowitt';

export const ECOWITT_KEYS_BODY =
  "Sign in at ecowitt.net on a computer or phone browser. Open your profile, then API Keys. Create an application key and an API key if you don't have them, then paste both here.";

export const OPEN_ECOWITT = 'Open ecowitt.net';

export const ECOWITT_SITE_URL = 'https://www.ecowitt.net';

export const APPLICATION_KEY = 'Application key';

export const API_KEY = 'API key';

export const FIND_MY_STATION = 'Find my station';

export const FINDING_YOUR_STATION = 'Finding your station';

export const PICK_YOUR_STATION = 'Pick your station';

export const NO_STATIONS =
  'Ecowitt has no station on that account. Add your station at ecowitt.net first, then try again.';

export const NAME_YOUR_SENSOR = 'Name';

export const FOUND_YOUR_STATION = 'Found your station. What do you want to call it?';

export const SENSOR_NAME_EXAMPLE = 'Back garden';

export const STATION_ALREADY_CONNECTED = 'Already connected. Tap to update its keys.';

export const UPDATING_KEYS = 'Updating keys…';

export const CONNECT = 'Connect';

export const CONNECTING = 'Connecting';

export const COULD_NOT_CONNECT = "Couldn't connect the sensor";

export const COULD_NOT_FIND_STATION = "Couldn't find your station";

export const COULD_NOT_LOAD_SENSORS = "Couldn't load your sensors";

export const COULD_NOT_REMOVE_LEFT_SENSOR = "I couldn't remove your sensor. Try again in Sensors.";

export const CHECK_YOUR_CONNECTION = 'Check your connection and try again.';

export const COULD_NOT_RENAME_SENSOR = "Couldn't save the name";

export const NO_ENGINE_ADDRESS = "This build can't connect sensors. Update the app and try again.";

export const NOT_SIGNED_IN = 'Sign in to connect a sensor.';

export const THE_ENGINE_DID_NOT_ANSWER = "I couldn't reach the service. Try again in a minute.";

export function rainUpTo(day: string): string {
  return `Rain up to ${day}`;
}

export function noNewRainSince(day: string): string {
  return `No new rain since ${day}. Check that your station is online at ecowitt.net.`;
}

export function checkSensors(due: number, count: number): string {
  return `Check ${String(due)} of ${String(count)} sensors.`;
}

export function sensorCount(count: number): string {
  return `${String(count)} sensors`;
}

export function dayCount(count: number): string {
  return count === 1 ? '1 day' : `${String(count)} days`;
}
