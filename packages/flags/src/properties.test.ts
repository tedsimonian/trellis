import assert from 'node:assert/strict';
import { test } from 'node:test';

import { personPropertiesFrom } from './properties.js';

await test('unanswered place fields stay out of the flag properties', () => {
  assert.deepEqual(personPropertiesFrom({ countryCode: null, region: null, timezone: null }), {});
});

await test('a known place can target a country and a region', () => {
  assert.deepEqual(
    personPropertiesFrom({
      countryCode: 'CA',
      region: 'British Columbia',
      timezone: 'America/Vancouver',
    }),
    {
      country_code: 'CA',
      $geoip_country_code: 'CA',
      region: 'British Columbia',
      $geoip_subdivision_1_name: 'British Columbia',
      timezone: 'America/Vancouver',
    },
  );
});
