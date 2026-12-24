import assert from 'node:assert/strict';
import { test } from 'node:test';

import { personPropertiesFrom } from './properties.js';

await test('unanswered place fields stay out of the flag properties', () => {
  assert.deepEqual(
    personPropertiesFrom({
      countryCode: null,
      place: null,
      timezone: null,
      latitude: null,
      longitude: null,
    }),
    {},
  );
});

await test('a known place can target a country and a point', () => {
  assert.deepEqual(
    personPropertiesFrom({
      countryCode: 'KR',
      place: 'Seoul',
      timezone: 'Asia/Seoul',
      latitude: 37.57,
      longitude: 126.98,
    }),
    {
      country_code: 'KR',
      place: 'Seoul',
      timezone: 'Asia/Seoul',
      latitude: '37.57',
      longitude: '126.98',
      $geoip_country_code: 'KR',
    },
  );
});
