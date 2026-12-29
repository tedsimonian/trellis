import assert from 'node:assert/strict';
import { test } from 'node:test';

import { placeMatchesLookup, type PlaceMatch } from './places.js';

const FLAGSTAFF: PlaceMatch = {
  lookup_name: 'Flagstaff, Arizona',
  latitude: 35.19807,
  longitude: -111.65127,
  timezone: 'America/Phoenix',
  country_code: 'US',
};

await test("a phone's own fix near the looked-up city is that place", () => {
  const fix = { ...FLAGSTAFF, latitude: 35.23, longitude: -111.6 };
  assert.equal(placeMatchesLookup([FLAGSTAFF], fix), FLAGSTAFF);
});

await test('a coordinate far from the named city is refused', () => {
  const phoenix = { ...FLAGSTAFF, latitude: 33.44838, longitude: -112.07404 };
  assert.equal(placeMatchesLookup([FLAGSTAFF], phoenix), undefined);
});

await test('a timezone that is not the city timezone is refused', () => {
  const wrongZone = { ...FLAGSTAFF, timezone: 'America/Denver' };
  assert.equal(placeMatchesLookup([FLAGSTAFF], wrongZone), undefined);
});

await test('a place stored without its country still finds the city', () => {
  assert.equal(placeMatchesLookup([FLAGSTAFF], { ...FLAGSTAFF, country_code: null }), FLAGSTAFF);
});
