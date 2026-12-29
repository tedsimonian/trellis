import assert from 'node:assert/strict';
import { test } from 'node:test';

import { localAdviceAt, type LocalAdvicePlaceAt } from './pure.js';

const MINNEAPOLIS: LocalAdvicePlaceAt = {
  latitude: 44.98,
  longitude: -93.26,
  country: 'US',
  admin1: 'Minnesota',
};

const FLAGSTAFF: LocalAdvicePlaceAt = {
  latitude: 35.14,
  longitude: -111.67,
  country: 'US',
  admin1: 'Arizona',
};

const PHOENIX: LocalAdvicePlaceAt = {
  latitude: 33.45,
  longitude: -112.07,
  country: 'US',
  admin1: 'Arizona',
};

const SEVILLE: LocalAdvicePlaceAt = {
  latitude: 37.39,
  longitude: -5.98,
  country: 'ES',
  admin1: 'Andalusia',
};

const SEOUL: LocalAdvicePlaceAt = {
  latitude: 37.57,
  longitude: 126.98,
  country: 'KR',
  admin1: 'Seoul',
};

const BUSAN: LocalAdvicePlaceAt = {
  latitude: 35.18,
  longitude: 129.08,
  country: 'KR',
};

const VANCOUVER: LocalAdvicePlaceAt = {
  latitude: 49.28,
  longitude: -123.12,
  country: 'CA',
  admin1: 'British Columbia',
};

function names(facts: readonly { readonly name: string }[]): readonly string[] {
  return facts.map((fact) => fact.name);
}

void test('gives a Minneapolis garden the Minnesota insects, diseases and wildlife', () => {
  const advice = localAdviceAt(MINNEAPOLIS);
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Flea beetle'));
  assert.ok(names(advice.diseases).includes('Clubroot'));
  assert.ok(names(advice.wildlife).includes('White-tailed deer'));
  assert.ok(advice.insects.every((fact) => fact.sources.length > 0));
});

void test('gives a Flagstaff garden the high-elevation Arizona facts and not the Minnesota ones', () => {
  const advice = localAdviceAt(FLAGSTAFF);
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.wildlife).includes('Elk'));
  assert.ok(!names(advice.insects).includes('Cabbage looper'));
  assert.ok(!names(advice.wildlife).includes('White-tailed deer'));
});

void test('gives a Phoenix garden the Maricopa facts and not the Flagstaff high-elevation facts', () => {
  const advice = localAdviceAt(PHOENIX);
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Whitefly'));
  assert.ok(names(advice.diseases).includes('Verticillium wilt'));
  assert.ok(!names(advice.wildlife).includes('Elk'));
  assert.ok(!names(advice.insects).includes('Grasshopper'));
});

void test('gives a Seville garden the Andalucía facts curated for that climate cell', () => {
  const advice = localAdviceAt(SEVILLE);
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Whitefly'));
  assert.ok(names(advice.wildlife).includes('Wild rabbit'));
});

void test('gives a Seoul garden the city facts and the nationwide Korea facts', () => {
  const advice = localAdviceAt(SEOUL);
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.wildlife).includes('Wild boar'));
  assert.ok(names(advice.insects).includes('Striped flea beetle'));
  const rugose = advice.diseases.find((fact) => fact.name === 'Tomato brown rugose fruit virus');
  assert.equal(rugose?.standing, 'not_reported');
});

void test('gives another Korean garden the nationwide facts and not the Seoul city facts', () => {
  const advice = localAdviceAt(BUSAN);
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Striped flea beetle'));
  assert.ok(!names(advice.wildlife).includes('Wild boar'));
});

void test('gives a Vancouver garden the city facts and the British Columbia facts', () => {
  const advice = localAdviceAt(VANCOUVER);
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Japanese beetle'));
  assert.ok(names(advice.insects).includes('Aphid'));
  assert.ok(names(advice.diseases).includes('Clubroot'));
  assert.ok(names(advice.wildlife).includes('Eastern cottontail'));
  assert.ok(names(advice.wildlife).includes('Deer'));
});

void test('gives another British Columbia garden the provincial facts and not the Vancouver city facts', () => {
  const advice = localAdviceAt({
    latitude: 49.89,
    longitude: -119.5,
    country: 'CA',
    admin1: 'British Columbia',
  });
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Aphid'));
  assert.ok(!names(advice.insects).includes('Japanese beetle'));
  assert.ok(!names(advice.wildlife).includes('Eastern cottontail'));
});

void test('gives an Atlanta garden the Georgia facts', () => {
  const advice = localAdviceAt({
    latitude: 33.75,
    longitude: -84.39,
    country: 'US',
    admin1: 'Georgia',
  });
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Squash vine borer'));
  assert.ok(names(advice.wildlife).includes('White-tailed deer'));
});

void test('gives a Boston garden the Massachusetts facts', () => {
  const advice = localAdviceAt({
    latitude: 42.36,
    longitude: -71.06,
    country: 'US',
    admin1: 'Massachusetts',
  });
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Colorado potato beetle'));
  assert.ok(names(advice.wildlife).includes('Woodchuck'));
});

void test('gives a Portland garden the Oregon facts', () => {
  const advice = localAdviceAt({
    latitude: 45.52,
    longitude: -122.68,
    country: 'US',
    admin1: 'Oregon',
  });
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Cabbage maggot'));
  assert.ok(names(advice.wildlife).includes('Deer'));
});

void test('gives a Denver garden the Colorado facts', () => {
  const advice = localAdviceAt({
    latitude: 39.74,
    longitude: -104.99,
    country: 'US',
    admin1: 'Colorado',
  });
  assert.equal(advice.sources_thin, false);
  assert.ok(names(advice.insects).includes('Flea beetle'));
  assert.ok(names(advice.diseases).includes('Tomato blight'));
  assert.ok(names(advice.wildlife).includes('Deer'));
});

void test('returns thin sources for a place with no curated record', () => {
  const advice = localAdviceAt({
    latitude: 51.51,
    longitude: -0.13,
    country: 'GB',
    admin1: 'England',
  });
  assert.equal(advice.sources_thin, true);
  assert.equal(advice.insects.length, 0);
  assert.equal(advice.diseases.length, 0);
  assert.equal(advice.wildlife.length, 0);
});
