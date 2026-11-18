import type { DateOrder } from './clock.js';
import type { UnitPreferences } from './units.js';

export interface Reading {
  readonly units: UnitPreferences;
  readonly dateOrder: DateOrder;
}
