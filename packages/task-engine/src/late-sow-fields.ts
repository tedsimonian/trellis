export const LATE_SOW_FIELDS: readonly string[] = [
  'sowing.late_sowing_habit',
  'sowing.succession_habit',
];

const EMERGENCE_FIELD = 'sowing.germination_days';

export const OVERWINTERING_SOW_FIELDS: readonly string[] = [...LATE_SOW_FIELDS, EMERGENCE_FIELD];
