import { describe, expect, it } from 'vitest';

import {
  areaUnitName,
  formatArea,
  defaultUnitPreferences,
  formatMeasurement,
  formatWaterOverArea,
  isFreezing,
  isTemperatureUnit,
  renderMeasurementProse,
  unitPreferencesOf,
  withoutMeasurementPlaceholders,
  type Measurement,
  type UnitPreferences,
} from './units.js';

/** A gardener who reads metric and Celsius. */
const METRIC: UnitPreferences = { length: 'metric', temperature: 'celsius' };

/** A gardener who reads imperial and Fahrenheit. */
const IMPERIAL: UnitPreferences = { length: 'imperial', temperature: 'fahrenheit' };

/** The mix the amendment exists for: a bed in feet and a night in Celsius. */
const CANADIAN_MIX: UnitPreferences = { length: 'imperial', temperature: 'celsius' };

describe('defaultUnitPreferences', () => {
  it('gives the United States imperial and Fahrenheit', () => {
    expect(defaultUnitPreferences('US')).toEqual(IMPERIAL);
  });

  it('gives Canada the same default the amendment names', () => {
    expect(defaultUnitPreferences('CA')).toEqual(IMPERIAL);
  });

  it('gives everywhere else metric and Celsius', () => {
    expect(defaultUnitPreferences('GB')).toEqual(METRIC);
    expect(defaultUnitPreferences('KR')).toEqual(METRIC);
  });

  it('does not care about the case of the country code', () => {
    expect(defaultUnitPreferences('us')).toEqual(IMPERIAL);
  });
});

describe('unitPreferencesOf', () => {
  it('states what the account said', () => {
    expect(unitPreferencesOf('imperial', 'fahrenheit')).toEqual(IMPERIAL);
    expect(unitPreferencesOf('imperial', 'celsius')).toEqual(CANADIAN_MIX);
  });

  it('falls back to the unit a figure is stored in where nobody has answered', () => {
    // Migration 0035 made both columns nullable, and null is an account nobody
    // has been asked for. It reads exactly as the product read before either
    // column had a writer, so an account that predates the write path is no
    // worse off.
    expect(unitPreferencesOf(null, null)).toEqual(METRIC);
  });

  it('falls back one half at a time, because the two settings are independent', () => {
    expect(unitPreferencesOf('imperial', null)).toEqual(CANADIAN_MIX);
    expect(unitPreferencesOf(null, 'fahrenheit')).toEqual({
      length: 'metric',
      temperature: 'fahrenheit',
    });
  });
});

describe('formatMeasurement, a metric source read in metric', () => {
  it('states the source unit rather than choosing one by size', () => {
    // Rain is stated in millimetres however much of it there is. A ladder that
    // moved to centimetres above two of them would turn 22 mm of rain into 2 cm.
    expect(formatMeasurement({ value: 22, unit: 'mm' }, METRIC)).toBe('22 mm');
    expect(formatMeasurement({ value: 6, unit: 'mm' }, METRIC)).toBe('6 mm');
  });

  it('drops the false precision a conversion into the record left behind', () => {
    // The radish record says 12.7 mm, which is a half inch written to a tenth of
    // a millimetre. The design system's own copy says 13 mm.
    expect(formatMeasurement({ value: 12.7, unit: 'mm' }, METRIC)).toBe('13 mm');
    expect(formatMeasurement({ value: 10.2, unit: 'cm' }, METRIC)).toBe('10 cm');
    expect(formatMeasurement({ value: 45.7, unit: 'cm' }, METRIC)).toBe('46 cm');
  });

  it('keeps a tenth of a metre, which is as fine as a bed is measured', () => {
    expect(formatMeasurement({ value: 1.2, unit: 'm' }, METRIC)).toBe('1.2 m');
  });
});

describe('formatMeasurement, a metric length read in imperial', () => {
  it('states a seed depth as the fraction a seed packet uses', () => {
    expect(formatMeasurement({ value: 12.7, unit: 'mm' }, IMPERIAL)).toBe('1/2 in');
    expect(formatMeasurement({ value: 6, unit: 'mm' }, IMPERIAL)).toBe('1/4 in');
  });

  it('recovers the whole inch a converted record started from', () => {
    // 30.5 cm is twelve inches. The amendment names this exact case: a record
    // that came from "at least 12 inches" must not read back as 11.9 in.
    expect(formatMeasurement({ value: 30.5, unit: 'cm' }, IMPERIAL)).toBe('12 in');
    expect(formatMeasurement({ value: 10.2, unit: 'cm' }, IMPERIAL)).toBe('4 in');
    expect(formatMeasurement({ value: 45.7, unit: 'cm' }, IMPERIAL)).toBe('18 in');
    expect(formatMeasurement({ value: 61, unit: 'cm' }, IMPERIAL)).toBe('24 in');
  });

  it('mixes a whole and a fraction where the figure needs both', () => {
    expect(formatMeasurement({ value: 3, unit: 'cm' }, IMPERIAL)).toBe('1 1/4 in');
    expect(formatMeasurement({ value: 4, unit: 'cm' }, IMPERIAL)).toBe('1 1/2 in');
  });

  it('moves to feet above three of them', () => {
    expect(formatMeasurement({ value: 1.2, unit: 'm' }, IMPERIAL)).toBe('4 ft');
    expect(formatMeasurement({ value: 2, unit: 'm' }, IMPERIAL)).toBe('6 ft 6 in');
  });
});

describe('formatMeasurement, a length too small for its display unit', () => {
  it('never states a length that is there as one that is not', () => {
    // Two millimetres of rain is a fortieth of an inch. On the quarter inch its
    // size would take it that reads "0 in", and the sentence it goes into says
    // "only this much rain is forecast, which is not enough", so a zero there
    // says the opposite of what the forecast said.
    expect(formatMeasurement({ value: 2, unit: 'mm' }, IMPERIAL)).toBe('1/16 in');
    expect(formatMeasurement({ value: 0.5, unit: 'mm' }, IMPERIAL)).toBe('1/16 in');
    expect(formatMeasurement({ value: 0.4, unit: 'mm' }, METRIC)).toBe('1 mm');
  });

  it('still states a real zero as zero', () => {
    expect(formatMeasurement({ value: 0, unit: 'mm' }, METRIC)).toBe('0 mm');
    expect(formatMeasurement({ value: 0, unit: 'mm' }, IMPERIAL)).toBe('0 in');
  });

  it('leaves temperature alone, where zero is a reading and not a loss', () => {
    expect(formatMeasurement({ value: 0.3, unit: 'C' }, METRIC)).toBe('0°C');
  });

  it('keeps the volume in step with the depth it came from', () => {
    expect(formatWaterOverArea({ value: 2, unit: 'mm' }, IMPERIAL)).toBe('0.4 gallons');
    expect(formatWaterOverArea({ value: 0.4, unit: 'mm' }, METRIC)).toBe('1 litre');
  });
});

describe('formatMeasurement, an imperial length read in metric', () => {
  it('states the source figure when the source is already imperial', () => {
    expect(formatMeasurement({ value: 12, unit: 'in' }, IMPERIAL)).toBe('12 in');
    expect(formatMeasurement({ value: 0.5, unit: 'in' }, IMPERIAL)).toBe('1/2 in');
    expect(formatMeasurement({ value: 4, unit: 'ft' }, IMPERIAL)).toBe('4 ft');
  });

  it('picks the metric unit that suits the size', () => {
    expect(formatMeasurement({ value: 0.5, unit: 'in' }, METRIC)).toBe('13 mm');
    expect(formatMeasurement({ value: 12, unit: 'in' }, METRIC)).toBe('30 cm');
    expect(formatMeasurement({ value: 4, unit: 'ft' }, METRIC)).toBe('1.2 m');
  });
});

describe('formatMeasurement, temperature', () => {
  it('states whole degrees in both scales, which is what the cards draw', () => {
    expect(formatMeasurement({ value: 16, unit: 'C' }, METRIC)).toBe('16°C');
    expect(formatMeasurement({ value: 21.1, unit: 'C' }, METRIC)).toBe('21°C');
    expect(formatMeasurement({ value: -2, unit: 'C' }, METRIC)).toBe('-2°C');
  });

  it('recovers the Fahrenheit figure the curated record was converted from', () => {
    // The cherry tomato greenhouse band is 70 to 85 F in the sources and
    // 21.1 to 29.4 C in the record. Reading it back in Fahrenheit must land on
    // the published figures rather than near them.
    expect(formatMeasurement({ value: 21.1, unit: 'C' }, IMPERIAL)).toBe('70°F');
    expect(formatMeasurement({ value: 29.4, unit: 'C' }, IMPERIAL)).toBe('85°F');
    expect(formatMeasurement({ value: 12.8, unit: 'C' }, IMPERIAL)).toBe('55°F');
  });

  it('converts a Fahrenheit source for a gardener reading Celsius', () => {
    expect(formatMeasurement({ value: 70, unit: 'F' }, METRIC)).toBe('21°C');
    expect(formatMeasurement({ value: 32, unit: 'F' }, METRIC)).toBe('0°C');
  });

  it('is settled by the temperature setting alone', () => {
    // The whole point of two settings: feet with Celsius is one gardener's
    // normal reading and one combined setting cannot express it.
    expect(formatMeasurement({ value: 21.1, unit: 'C' }, CANADIAN_MIX)).toBe('21°C');
    expect(formatMeasurement({ value: 30.5, unit: 'cm' }, CANADIAN_MIX)).toBe('12 in');
  });
});

describe('formatMeasurement, volume', () => {
  it('spells the unit out and says one litre rather than 1 litres', () => {
    expect(formatMeasurement({ value: 1, unit: 'l' }, METRIC)).toBe('1 litre');
    expect(formatMeasurement({ value: 13, unit: 'l' }, METRIC)).toBe('13 litres');
  });

  it('converts to US gallons for a gardener reading imperial', () => {
    expect(formatMeasurement({ value: 18.9, unit: 'l' }, IMPERIAL)).toBe('5 gallons');
    expect(formatMeasurement({ value: 1.9, unit: 'l' }, IMPERIAL)).toBe('0.5 gallons');
  });
});

describe('formatWaterOverArea', () => {
  it('agrees with the depth it was derived from, in metric', () => {
    const depth: Measurement = { value: 12.9, unit: 'mm' };
    expect(formatMeasurement(depth, METRIC)).toBe('13 mm');
    expect(formatWaterOverArea(depth, METRIC)).toBe('13 litres');
    expect(areaUnitName(METRIC)).toBe('square metre');
  });

  it('agrees with the depth it was derived from, in imperial', () => {
    const depth: Measurement = { value: 12.9, unit: 'mm' };
    expect(formatMeasurement(depth, IMPERIAL)).toBe('1/2 in');
    // A half inch over a square yard is 1296/231 divided by two.
    expect(formatWaterOverArea(depth, IMPERIAL)).toBe('2.8 gallons');
    expect(areaUnitName(IMPERIAL)).toBe('square yard');
  });

  it('writes an area beside its figure as a symbol, not as a word', () => {
    // "0.9 square metre" is not a thing anybody writes in a table, and the card
    // writes "0.9 m²". Both spellings are the same unit and neither reads
    // correctly in the other's place.
    expect(formatArea('0.9', METRIC)).toBe('0.9 m\u00b2');
    expect(formatArea('1.1', IMPERIAL)).toBe('1.1 yd\u00b2');
  });

  it('states an inch of water as the bucketful it is', () => {
    expect(formatWaterOverArea({ value: 25.4, unit: 'mm' }, IMPERIAL)).toBe('5.6 gallons');
    expect(formatWaterOverArea({ value: 25.4, unit: 'mm' }, METRIC)).toBe('25 litres');
  });
});

describe('renderMeasurementProse', () => {
  /** The cherry tomato blossom drop condition, as the record now states it. */
  const CONDITION = 'Nights above {{21.1 C}} or days above {{29.4 C}}, and nights below {{12.8 C}}';

  it('renders the curated metric figures back as the published Fahrenheit ones', () => {
    expect(renderMeasurementProse(CONDITION, IMPERIAL)).toBe(
      'Nights above 70°F or days above 85°F, and nights below 55°F',
    );
  });

  it('renders the same prose in Celsius for a gardener who reads it', () => {
    expect(renderMeasurementProse(CONDITION, METRIC)).toBe(
      'Nights above 21°C or days above 29°C, and nights below 13°C',
    );
  });

  it('leaves prose with no measurement in it alone', () => {
    const plain = 'Warm still weather and soft growth from heavy feeding';
    expect(renderMeasurementProse(plain, IMPERIAL)).toBe(plain);
  });

  it('refuses a placeholder naming something that is not a unit', () => {
    expect(() => renderMeasurementProse('Sow {{13 zz}} down', METRIC)).toThrow(
      'not a measurement unit',
    );
  });

  it('takes placeholders out for the gate that searches for a hardcoded unit', () => {
    expect(withoutMeasurementPlaceholders(CONDITION)).not.toContain('C}}');
    expect(withoutMeasurementPlaceholders(CONDITION)).toContain('Nights above');
  });
});

describe('isFreezing', () => {
  it('reads the same night as freezing on either scale', () => {
    expect(isFreezing({ value: -2, unit: 'C' })).toBe(true);
    expect(isFreezing({ value: 28, unit: 'F' })).toBe(true);
  });

  it('reads the same mild night as above freezing on either scale', () => {
    expect(isFreezing({ value: 4, unit: 'C' })).toBe(false);
    expect(isFreezing({ value: 39, unit: 'F' })).toBe(false);
  });

  it('counts the threshold itself, which is what the frost rule already counts', () => {
    expect(isFreezing({ value: 0, unit: 'C' })).toBe(true);
    expect(isFreezing({ value: 32, unit: 'F' })).toBe(true);
    expect(isFreezing({ value: 0.1, unit: 'C' })).toBe(false);
    expect(isFreezing({ value: 32.1, unit: 'F' })).toBe(false);
  });

  it('never converts first, so a stored Fahrenheit figure is exact at the threshold', () => {
    // 32°F is 0°C exactly, and the round trip through a division is not. The
    // test that goes through a conversion would answer this one wrongly.
    expect(isFreezing({ value: 32, unit: 'F' })).toBe(isFreezing({ value: 0, unit: 'C' }));
  });

  it('refuses a measurement that is not a temperature at all', () => {
    expect(() => isFreezing({ value: -5, unit: 'mm' })).toThrow('not a temperature');
  });
});

describe('isTemperatureUnit', () => {
  it('knows the two scales from every other unit', () => {
    expect(isTemperatureUnit('C')).toBe(true);
    expect(isTemperatureUnit('F')).toBe(true);
    expect(isTemperatureUnit('cm')).toBe(false);
    expect(isTemperatureUnit('celsius')).toBe(false);
  });
});
