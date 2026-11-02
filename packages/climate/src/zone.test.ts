import assert from 'node:assert/strict';
import { test } from 'node:test';

import { deriveHardinessZone, halfZoneIndex } from './zone.js';

function celsiusOf(fahrenheit: number): number {
  return (fahrenheit - 32) * (5 / 9);
}

const JUST_INSIDE_C = 0.01;

void test('the bottom edge of zone 1a is -60 F', () => {
  assert.equal(deriveHardinessZone(celsiusOf(-60) + JUST_INSIDE_C), '1a');
});

void test('a minimum colder than the map ever shows stays in zone 1a', () => {
  assert.equal(deriveHardinessZone(-90), '1a');
});

void test('a minimum hotter than the map ever shows stays in zone 13b', () => {
  assert.equal(deriveHardinessZone(30), '13b');
});

void test('zone 13b starts at 65 F', () => {
  assert.equal(deriveHardinessZone(celsiusOf(65) + JUST_INSIDE_C), '13b');
  assert.equal(deriveHardinessZone(celsiusOf(65) - JUST_INSIDE_C), '13a');
});

void test('the half boundary between 1a and 1b is -55 F', () => {
  assert.equal(deriveHardinessZone(celsiusOf(-55) - JUST_INSIDE_C), '1a');
  assert.equal(deriveHardinessZone(celsiusOf(-55) + JUST_INSIDE_C), '1b');
});

void test('the zone boundary between 6b and 7a is 0 F', () => {
  assert.equal(deriveHardinessZone(celsiusOf(0) - JUST_INSIDE_C), '6b');
  assert.equal(deriveHardinessZone(celsiusOf(0) + JUST_INSIDE_C), '7a');
});

void test('minus 40 degrees, where both scales agree, is zone 3a', () => {
  assert.equal(deriveHardinessZone(-40), '3a');
});

void test('freezing point falls in zone 10a', () => {
  assert.equal(deriveHardinessZone(0), '10a');
});

void test('halfZoneIndex indexes each half of a zone', () => {
  assert.equal(halfZoneIndex('1a'), 0);
  assert.equal(halfZoneIndex('1b'), 1);
  assert.equal(halfZoneIndex('7a'), 12);
  assert.equal(halfZoneIndex('13b'), 25);
});

void test('halfZoneIndex refuses a label that is not a number and a lowercase half', () => {
  for (const label of ['7', '7A', '7a ', ' 7a', '7c', 'zone 7a', '']) {
    assert.equal(halfZoneIndex(label), null, label);
  }
});

void test('halfZoneIndex refuses a zone the USDA map does not define', () => {
  assert.equal(halfZoneIndex('0a'), null);
  assert.equal(halfZoneIndex('14a'), null);
});
