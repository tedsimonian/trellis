import type { CalendarDay } from '@trellis/domain';

import { bandAppearance, type QuietNotice } from '../ui/band-appearance';
import { nearDayName } from '../model/calendar';
import {
  FAILED_HEADING,
  REFUSED_HEADING,
  refusedSentence,
  FAILED_SENTENCE,
  TRY_AGAIN,
  awayLine,
  neverKnownWeatherLine,
  offlineLine,
  staleWeatherLine,
} from '../day/copy';
import { FailureCard } from '../message/statements';
import type { Notice } from '../model/notice';
import { nothingHasHappenedLine, restedWhileYouWereAwayLine } from './copy';
import { planMovedLine } from './onboarding-copy';
import { Band } from '../ui/band';
import { Pressable } from '../ui/pressable';
import { ChoiceButton } from '../ui/controls';

export function NoticeStrip({
  notice,
  today,
  onRetry,
  onOffer = null,
  onComingBack = null,
}: {
  readonly notice: Notice;
  readonly today: CalendarDay;
  readonly onRetry: () => void;
  readonly onOffer?: (() => void) | null;
  readonly onComingBack?: (() => void) | null;
}): React.JSX.Element {
  if (notice.kind === 'refused') {
    return <FailureCard heading={REFUSED_HEADING} sentence={refusedSentence(notice.job)} />;
  }

  if (notice.kind === 'failed') {
    return (
      <FailureCard heading={FAILED_HEADING} sentence={FAILED_SENTENCE}>
        <ChoiceButton label={TRY_AGAIN} onPress={onRetry} />
      </FailureCard>
    );
  }

  const { hue, mark } = bandAppearance(notice);
  const band = <Band hue={hue} mark={mark} sentence={quietLine(notice, today)} />;
  const press = pressFor(notice, onOffer, onComingBack);
  if (press === null) return band;
  return (
    <Pressable accessibilityRole="button" onPress={press}>
      {band}
    </Pressable>
  );
}

function pressFor(
  notice: QuietNotice,
  onOffer: (() => void) | null,
  onComingBack: (() => void) | null,
): (() => void) | null {
  if (notice.kind === 'offer') return onOffer;
  if (notice.kind === 'comingBack') return onComingBack;
  return null;
}

type QuietWording<K extends QuietNotice['kind']> = (
  notice: Extract<QuietNotice, { kind: K }>,
  today: CalendarDay,
) => string;

const QUIET_WORDING: { readonly [K in QuietNotice['kind']]: QuietWording<K> } = {
  away: (notice) => awayLine(notice.away),
  comingBack: (notice) => restedWhileYouWereAwayLine(notice.comingBack.spaceName),
  offer: (notice) => nothingHasHappenedLine(notice.offer.spaceName),
  neverKnown: () => neverKnownWeatherLine(),
  offline: (notice, today) => offlineLine(nearDayName(notice.lastKnown, today)),
  replanned: (notice) => planMovedLine(notice.movedJobs, notice.added),
  stale: (notice, today) => staleWeatherLine(nearDayName(notice.lastKnown, today)),
};

function quietLine(notice: QuietNotice, today: CalendarDay): string {
  const wording = QUIET_WORDING[notice.kind] as QuietWording<QuietNotice['kind']>;
  return wording(notice, today);
}
