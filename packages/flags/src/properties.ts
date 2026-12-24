export interface FlagPlace {
  readonly countryCode: string | null;
  readonly place: string | null;
  readonly timezone: string | null;
  readonly latitude: number | null;
  readonly longitude: number | null;
}

export interface FlagSubject {
  readonly distinctId: string;
  readonly place: FlagPlace;
}

/**
 * Builds the person properties a flag evaluation can target. An unanswered field is left out.
 */
export function personPropertiesFrom(place: FlagPlace): Readonly<Record<string, string>> {
  const properties: Record<string, string> = {};
  put(properties, 'country_code', place.countryCode);
  put(properties, 'place', place.place);
  put(properties, 'timezone', place.timezone);
  putNumber(properties, 'latitude', place.latitude);
  putNumber(properties, 'longitude', place.longitude);
  if (place.countryCode !== null) properties['$geoip_country_code'] = place.countryCode;
  return properties;
}

function put(properties: Record<string, string>, key: string, value: string | null): void {
  if (value !== null && value !== '') properties[key] = value;
}

function putNumber(properties: Record<string, string>, key: string, value: number | null): void {
  if (value !== null) properties[key] = String(value);
}
