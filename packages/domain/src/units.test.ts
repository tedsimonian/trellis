import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  defaultUnitPreferences,
  formatAmountToBuy,
  formatMeasurement,
  formatWaterOverArea,
  isFreezing,
  renderMeasurementProse,
  toMillimetres,
  unitPreferencesOf,
  type Measurement,
  type UnitPreferences,
} from './units.js';

const METRIC: UnitPreferences = { length: 'metric', temperature: 'celsius' };
const IMPERIAL: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

function shown(measurement: Measurement, preferences: UnitPreferences): string {
  return formatMeasurement(measurement, preferences);
}

void test('a metric length in a metric reader keeps its own unit and rounds to its step', () => {
  assert.equal(shown({ value: 3, unit: 'mm' }, METRIC), '3 mm');
  assert.equal(shown({ value: 2.3, unit: 'cm' }, METRIC), '2.5 cm');
  assert.equal(shown({ value: 0.2, unit: 'cm' }, METRIC), '0.5 cm');
});

void test('imperial lengths become metric in the unit that suits their size', () => {
  assert.equal(shown({ value: 0.5, unit: 'in' }, METRIC), '13 mm');
  assert.equal(shown({ value: 1, unit: 'in' }, METRIC), '2.5 cm');
  assert.equal(shown({ value: 12, unit: 'in' }, METRIC), '30 cm');
  assert.equal(shown({ value: 40, unit: 'in' }, METRIC), '1 m');
});

void test('metric lengths become inches in whole and fractional parts', () => {
  assert.equal(shown({ value: 1, unit: 'mm' }, IMPERIAL), '1/16 in');
  assert.equal(shown({ value: 5, unit: 'mm' }, IMPERIAL), '1/4 in');
  assert.equal(shown({ value: 25.4, unit: 'mm' }, IMPERIAL), '1 in');
  assert.equal(shown({ value: 40, unit: 'mm' }, IMPERIAL), '1 1/2 in');
  assert.equal(shown({ value: 100, unit: 'mm' }, IMPERIAL), '4 in');
});

void test('three feet and over is shown in feet and inches', () => {
  assert.equal(shown({ value: 914.4, unit: 'mm' }, IMPERIAL), '3 ft');
  assert.equal(shown({ value: 1000, unit: 'mm' }, IMPERIAL), '3 ft 6 in');
});

void test('a length too small to round to a step is never shown as zero', () => {
  assert.notEqual(shown({ value: 0.2, unit: 'mm' }, IMPERIAL), '0 in');
  assert.notEqual(shown({ value: 0.1, unit: 'mm' }, METRIC), '0 mm');
});

void test('temperatures convert both ways and round to whole degrees', () => {
  assert.equal(shown({ value: 0, unit: 'C' }, IMPERIAL), '32°F');
  assert.equal(shown({ value: 100, unit: 'C' }, IMPERIAL), '212°F');
  assert.equal(shown({ value: 32, unit: 'F' }, METRIC), '0°C');
  assert.equal(shown({ value: -40, unit: 'F' }, METRIC), '-40°C');
  assert.equal(shown({ value: -40, unit: 'C' }, IMPERIAL), '-40°F');
  assert.equal(shown({ value: 0.4, unit: 'C' }, METRIC), '0°C');
});

void test('the temperature unit follows the temperature preference, not the length one', () => {
  const mixed: UnitPreferences = { length: 'imperial', temperature: 'celsius' };
  assert.equal(shown({ value: 50, unit: 'F' }, mixed), '10°C');
  assert.equal(shown({ value: 1, unit: 'mm' }, mixed), '1/16 in');
});

void test('volumes convert between litres and gallons and pluralise', () => {
  assert.equal(shown({ value: 1, unit: 'l' }, METRIC), '1 liter');
  assert.equal(shown({ value: 0.5, unit: 'l' }, METRIC), '0.5 liters');
  assert.equal(shown({ value: 1, unit: 'gal' }, METRIC), '4 liters');
  assert.equal(shown({ value: 10, unit: 'l' }, IMPERIAL), '2.6 gallons');
  assert.equal(shown({ value: 5, unit: 'gal' }, IMPERIAL), '5 gallons');
});

void test('an amount to buy rounds to a whole container and never to nothing', () => {
  assert.equal(formatAmountToBuy({ value: 3.2, unit: 'l' }, METRIC), '3 liters');
  assert.equal(formatAmountToBuy({ value: 0.1, unit: 'l' }, METRIC), '1 liter');
  assert.equal(formatAmountToBuy({ value: 10, unit: 'l' }, IMPERIAL), '3 gallons');
  assert.equal(formatAmountToBuy({ value: 1, unit: 'gal' }, IMPERIAL), '1 gallon');
});

void test('a depth of water over an area is the same water in either system', () => {
  assert.equal(formatWaterOverArea({ value: 25, unit: 'mm' }, METRIC), '25 liters');
  assert.equal(formatWaterOverArea({ value: 25.4, unit: 'mm' }, IMPERIAL), '5.6 gallons');
  assert.equal(formatWaterOverArea({ value: 1, unit: 'in' }, IMPERIAL), '5.6 gallons');
  assert.equal(formatWaterOverArea({ value: 0, unit: 'mm' }, METRIC), '0 liters');
});

void test('an inch is 25.4 millimetres and a foot is twelve inches', () => {
  assert.equal(toMillimetres({ value: 1, unit: 'in' }), 25.4);
  assert.ok(Math.abs(toMillimetres({ value: 1, unit: 'ft' }) - 304.8) < 1e-9);
  assert.equal(toMillimetres({ value: 2, unit: 'cm' }), 20);
  assert.equal(toMillimetres({ value: 3, unit: 'm' }), 3000);
});

void test('freezing is at or below zero Celsius, whichever scale it is read in', () => {
  assert.equal(isFreezing({ value: 0, unit: 'C' }), true);
  assert.equal(isFreezing({ value: 0.1, unit: 'C' }), false);
  assert.equal(isFreezing({ value: 32, unit: 'F' }), true);
  assert.equal(isFreezing({ value: 33, unit: 'F' }), false);
});

void test('prose placeholders render in the reader units', () => {
  assert.equal(
    renderMeasurementProse('Cover at {{0 C}} or water {{25 mm}}.', IMPERIAL),
    'Cover at 32°F or water 1 in.',
  );
  assert.equal(renderMeasurementProse('Plant {{2.3 cm}} deep.', METRIC), 'Plant 2.5 cm deep.');
});

void test('a prose placeholder with an unknown unit is an error, not silent text', () => {
  assert.throws(() => renderMeasurementProse('Plant {{2 xx}} deep.', METRIC));
});

void test('the United States and Canada default to imperial and Fahrenheit, others to metric', () => {
  assert.deepEqual(defaultUnitPreferences('us'), IMPERIAL);
  assert.deepEqual(defaultUnitPreferences('CA'), IMPERIAL);
  assert.deepEqual(defaultUnitPreferences('GB'), METRIC);
});

void test('an unanswered unit preference falls back to metric Celsius', () => {
  assert.deepEqual(unitPreferencesOf(null, null), METRIC);
  assert.deepEqual(unitPreferencesOf('imperial', null), {
    length: 'imperial',
    temperature: 'celsius',
  });
});
