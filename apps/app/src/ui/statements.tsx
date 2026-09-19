import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { createContext, useContext } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { bandAppearance, type QuietNotice } from '../band';
import { nearDayName } from '../day/calendar';
import {
  FAILED_HEADING,
  REFUSED_HEADING,
  refusedSentence,
  FAILED_SENTENCE,
  NEXT_LABEL,
  TRY_AGAIN,
  awayLine,
  nextThingLine,
  neverKnownWeatherLine,
  offlineLine,
  staleWeatherLine,
} from '../day/copy';
import type { NextThing } from '../day/day';
import { leavesOnItsOwn, lingerFor } from '../message/dismiss';
import type { FailureHue } from '../missing-answer';
import type { Notice } from '../notice';
import { nothingHasHappenedLine, restedWhileYouWereAwayLine } from '../garden/copy';
import { planMovedLine } from '../onboarding/copy';
import { textStyle, useScheme, useThemed } from '../theme';
import { Band } from './band';
import { Pressable } from './pressable';
import { ChoiceButton } from './controls';
import { RingedCheck } from './icons';
import { Message } from './message';
import { PROSE_MEASURE } from './prose';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    detail: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    failed: {
      alignSelf: 'stretch',
      borderLeftWidth: tokens.border.heavy,
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      gap: tokens.space.sm,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
    },
    failedHeading: {
      ...textStyle('titleMedium'),
    },
    failedLate: {
      backgroundColor: color('status.late.surface', scheme),
      borderColor: color('status.late.line', scheme),
      borderLeftColor: color('status.late.base', scheme),
    },
    failedLateInk: {
      color: color('status.late.ink', scheme),
    },
    failedRest: {
      backgroundColor: color('status.rest.surface', scheme),
      borderColor: color('status.rest.line', scheme),
      borderLeftColor: color('status.rest.base', scheme),
    },
    failedRestInk: {
      color: color('status.rest.ink', scheme),
    },
    failedDue: {
      backgroundColor: color('status.due.surface', scheme),
      borderColor: color('status.due.line', scheme),
      borderLeftColor: color('status.due.base', scheme),
    },
    failedDueInk: {
      color: color('status.due.ink', scheme),
    },
    failedSentence: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
    },
    next: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    nextLabel: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    sentence: {
      ...textStyle('displayStage'),
      color: color('text.primary', scheme),
      textAlign: 'center',
    },
    statement: {
      alignItems: 'center',
      alignSelf: 'stretch',
      gap: tokens.space.sm,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const FAILURE_CARD_ID = 'failure-card';

const HUE_STYLE = {
  late: 'failedLate',
  rest: 'failedRest',
  due: 'failedDue',
} as const satisfies Readonly<Record<RuledHue, string>>;

const HUE_INK = {
  late: 'failedLateInk',
  rest: 'failedRestInk',
  due: 'failedDueInk',
} as const satisfies Readonly<Record<RuledHue, string>>;

// React Native inherits a text style only into a nested `Text`, and a card's sentences are siblings
// inside a `View`, so nothing carries the hue's ink down on its own.
const RuledHueContext = createContext<RuledHue>('late');

export function Statement({
  sentence,
  detail = null,
  next,
  today,
}: {
  readonly sentence: string;
  readonly detail?: string | null;
  readonly next: NextThing | null;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.statement}>
      <RingedCheck color={color('text.primary', scheme)} />
      <Text style={styles.sentence}>{sentence}</Text>
      {detail === null ? null : <Text style={styles.detail}>{detail}</Text>}
      {next === null ? null : (
        <>
          <Text style={styles.nextLabel}>{NEXT_LABEL}</Text>
          <Text style={styles.next}>
            {nextThingLine(nearDayName(next.date, today), next.headline)}
          </Text>
        </>
      )}
    </View>
  );
}

export function FailureCard({
  heading,
  sentence,
  hue = 'late',
  onGone = null,
  standing = false,
  children = null,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly hue?: FailureHue;
  readonly onGone?: (() => void) | null;
  readonly standing?: boolean;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  const carriesAnAction = children !== null;
  const card = (
    <StandingFailure heading={heading} hue={hue} sentence={sentence}>
      {children}
    </StandingFailure>
  );
  if (standing) return <View accessibilityLiveRegion="polite">{card}</View>;
  return (
    <Message
      key={`${heading}\n${sentence}`}
      linger={leavesOnItsOwn(carriesAnAction) ? lingerFor(heading, sentence) : null}
      onGone={onGone}
    >
      {card}
    </Message>
  );
}

export function StandingFailure({
  heading,
  sentence,
  hue = 'late',
  children = null,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly hue?: FailureHue;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <RuledCard heading={heading} hue={hue} testID={FAILURE_CARD_ID}>
      <RuledSentence>{sentence}</RuledSentence>
      {children}
    </RuledCard>
  );
}

export type RuledHue = FailureHue | 'due';

export function RuledCard({
  heading,
  hue = 'late',
  children,
  testID,
}: {
  readonly heading: string;
  readonly hue?: RuledHue;
  readonly children: React.ReactNode;
  readonly testID?: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const ink = styles[HUE_INK[hue]];
  return (
    <RuledHueContext.Provider value={hue}>
      <View style={[styles.failed, styles[HUE_STYLE[hue]]]} testID={testID}>
        <Text style={[styles.failedHeading, ink]}>{heading}</Text>
        {children}
      </View>
    </RuledHueContext.Provider>
  );
}

export function RuledSentence({ children }: { readonly children: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const hue = useContext(RuledHueContext);
  return <Text style={[styles.failedSentence, styles[HUE_INK[hue]]]}>{children}</Text>;
}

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
