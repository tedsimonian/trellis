export interface FlagPlace {
  readonly countryCode: string | null;
  readonly region: string | null;
  readonly timezone: string | null;
}

export interface FlagSubject {
  readonly distinctId: string;
  readonly place: FlagPlace;
}

/**
 * Builds the person properties a flag evaluation can target. An unanswered field is left out. The
 * country and region also go under PostHog's own names, because its flag editor offers only
 * properties it has already seen.
 */
export function personPropertiesFrom(place: FlagPlace): Readonly<Record<string, string>> {
  const properties: Record<string, string> = {};
  put(properties, 'country_code', place.countryCode);
  put(properties, '$geoip_country_code', place.countryCode);
  put(properties, 'region', place.region);
  put(properties, '$geoip_subdivision_1_name', place.region);
  put(properties, 'timezone', place.timezone);
  return properties;
}

function put(properties: Record<string, string>, key: string, value: string | null): void {
  if (value !== null && value !== '') properties[key] = value;
}
