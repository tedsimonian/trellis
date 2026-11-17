import { tokens } from '@trellis/design-tokens';
import type { CalendarDay } from '@trellis/domain';
import { StyleSheet, View } from 'react-native';

import { calloutAppearance, type QuietNotice } from '../ui/callout-appearance';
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
import { planMovedLine } from './setup/onboarding-copy';
import { Callout } from '../ui/callout';
import { ChoiceButton } from '../ui/controls';

const styles = StyleSheet.create({
  stack: {
    gap: tokens.space.xs,
  },
});

export function NoticeStrip({
  notice,
  today,
  onRetry,
}: {
  readonly notice: Notice;
  readonly today: CalendarDay;
  readonly onRetry: () => void;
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

  return <QuietCallouts notice={notice} today={today} />;
}

function QuietCallouts({
  notice,
  today,
}: {
  readonly notice: QuietNotice;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const weather = notice.kind === 'away' ? notice.weather : null;
  if (weather === null) return <QuietCallout notice={notice} today={today} />;
  return (
    <View style={styles.stack}>
      <QuietCallout notice={notice} today={today} />
      <QuietCallout notice={weather} today={today} />
    </View>
  );
}

function QuietCallout({
  notice,
  today,
}: {
  readonly notice: QuietNotice;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const { hue, mark } = calloutAppearance(notice);
  return <Callout hue={hue} mark={mark} sentence={quietLine(notice, today)} />;
}

type QuietWording<K extends QuietNotice['kind']> = (
  notice: Extract<QuietNotice, { kind: K }>,
  today: CalendarDay,
) => string;

const QUIET_WORDING: { readonly [K in QuietNotice['kind']]: QuietWording<K> } = {
  away: (notice) => awayLine(notice.away),
  neverKnown: () => neverKnownWeatherLine(),
  offline: (notice, today) => offlineLine(nearDayName(notice.lastKnown, today)),
  replanned: (notice) => planMovedLine(notice.movedJobs, notice.added),
  stale: (notice, today) => staleWeatherLine(nearDayName(notice.lastKnown, today)),
};

function quietLine(notice: QuietNotice, today: CalendarDay): string {
  const wording = QUIET_WORDING[notice.kind] as QuietWording<QuietNotice['kind']>;
  return wording(notice, today);
}
