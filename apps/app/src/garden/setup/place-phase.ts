export type WorkingOn =
  | { readonly kind: 'location' }
  | { readonly kind: 'search' }
  | { readonly kind: 'place'; readonly key: string }
  | { readonly kind: 'other' };

export type PlaceFailureCause =
  'refused' | 'southern' | 'frost-free' | 'unmatched' | 'frost-dates' | 'other';

export type PlacePhase =
  | { readonly kind: 'asking' }
  | { readonly kind: 'working'; readonly on: WorkingOn }
  | { readonly kind: 'failed'; readonly message: string; readonly cause: PlaceFailureCause };
