import type { Notice } from '../model/notice';

export type QuietNotice = Exclude<Notice, { kind: 'failed' } | { kind: 'refused' }>;

export type BandHue = 'due' | 'rest';

export type BandMark = 'alert' | 'clock' | 'cloud' | 'leaf' | 'question';

export interface BandAppearance {
  readonly hue: BandHue;
  readonly mark: BandMark;
}

export const RESTING_BAND: BandAppearance = { hue: 'rest', mark: 'leaf' };

const BAND_APPEARANCE = {
  away: { hue: 'rest', mark: 'leaf' },
  comingBack: RESTING_BAND,
  offer: RESTING_BAND,
  neverKnown: { hue: 'due', mark: 'cloud' },
  offline: { hue: 'rest', mark: 'cloud' },
  replanned: { hue: 'rest', mark: 'clock' },
  stale: { hue: 'due', mark: 'alert' },
} as const satisfies Readonly<Record<QuietNotice['kind'], BandAppearance>>;

export function bandAppearance(notice: QuietNotice): BandAppearance {
  return BAND_APPEARANCE[notice.kind];
}
