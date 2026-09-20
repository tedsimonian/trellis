export type StandingSurface = 'signing-in' | 'setting-up' | 'garden-out-of-reach';

export type SurfaceWithItsOwnWayOn = 'signing-in' | 'setting-up';

export type SurfaceHeldByTheApp = Exclude<StandingSurface, SurfaceWithItsOwnWayOn>;
