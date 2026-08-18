/**
 * How this repository talks to Open-Meteo, and nothing else.
 *
 * One vendor, one free tier, two hosts: `archive-api.open-meteo.com` holds the
 * reanalysis archive that `@trellis/climate` derives a cell from and that
 * `@trellis/weather` replays a recording out of, and `api.open-meteo.com` holds
 * the live forecast `@trellis/weather` reads. The thing that blinks is the
 * vendor rather than either reader, so the retry policy is a package neither of
 * them owns and both of them depend on.
 *
 * There is no filesystem here, so the phone bundles this as it stands and needs
 * no `/pure` subpath of its own.
 */

export * from './read.js';
