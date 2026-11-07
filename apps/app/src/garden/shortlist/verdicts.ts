export const GROWING_CONDITIONS = [
  'season_length',
  'space_type',
  'starting_route',
  'container_kind',
  'rooting_depth',
  'growing_medium',
  'sunlight',
  'sowing_window',
] as const;

export type GrowingCondition = (typeof GROWING_CONDITIONS)[number];

const CROP_STATUSES = ['fits_here', 'will_struggle', 'cannot_grow_here'] as const;

export type CropStatus = (typeof CROP_STATUSES)[number];

export const CATALOGUE_FILTERS = ['everything', ...CROP_STATUSES] as const;

export type CatalogueFilter = (typeof CATALOGUE_FILTERS)[number];
