import type { Notice } from '../model/notice';

export type QuietNotice = Exclude<Notice, { kind: 'failed' } | { kind: 'refused' }>;

export type CalloutHue = 'due' | 'rest';

export type CalloutMark = 'alert' | 'clock' | 'cloud' | 'leaf' | 'question';

export interface CalloutAppearance {
  readonly hue: CalloutHue;
  readonly mark: CalloutMark;
}

export const RESTING_CALLOUT: CalloutAppearance = { hue: 'rest', mark: 'leaf' };

const CALLOUT_APPEARANCE = {
  away: { hue: 'rest', mark: 'clock' },
  neverKnown: { hue: 'due', mark: 'cloud' },
  offline: { hue: 'rest', mark: 'cloud' },
  replanned: { hue: 'rest', mark: 'clock' },
  stale: { hue: 'due', mark: 'alert' },
} as const satisfies Readonly<Record<QuietNotice['kind'], CalloutAppearance>>;

export function calloutAppearance(notice: QuietNotice): CalloutAppearance {
  return CALLOUT_APPEARANCE[notice.kind];
}
