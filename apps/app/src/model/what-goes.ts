export type RemovalKind = 'account' | 'space' | 'container' | 'planting';

export type Removal =
  | { readonly kind: 'account' }
  | { readonly kind: 'space'; readonly spaceId: string }
  | { readonly kind: 'container'; readonly spaceId: string; readonly containerId: string }
  | { readonly kind: 'planting'; readonly spaceId: string; readonly plantingId: string };
