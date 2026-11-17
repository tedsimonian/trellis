import type { CalendarDay } from '@trellis/domain';
import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { createContext, useContext } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { NEXT_LABEL, nextDayName, nextThingLine } from '../day/copy';
import type { NextThing } from '../day/day';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { RingedCheck, RingedPause } from '../ui/icons';
import { Message, useCloseMessage } from './message';
import { QuietButton } from '../ui/controls';
import { CLOSE } from '../ui/copy';
import { PROSE_MEASURE } from '../ui/prose';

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
  paused = false,
  next,
  today,
}: {
  readonly sentence: string;
  readonly detail?: string | null;
  readonly paused?: boolean;
  readonly next: NextThing | null;
  readonly today: CalendarDay;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.statement}>
      {paused ? (
        <RingedPause color={color('text.primary', scheme)} />
      ) : (
        <RingedCheck color={color('text.primary', scheme)} />
      )}
      <Text style={styles.sentence}>{sentence}</Text>
      {detail === null ? null : <Text style={styles.detail}>{detail}</Text>}
      {next === null ? null : (
        <>
          <Text style={styles.nextLabel}>{NEXT_LABEL}</Text>
          <Text style={styles.next}>
            {nextThingLine(nextDayName(next.date, today), next.headline)}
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
  children = null,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly hue?: FailureHue;
  readonly onGone?: (() => void) | null;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  return (
    <Message key={`${heading}\n${sentence}`} onGone={onGone}>
      <StandingFailure heading={heading} hue={hue} sentence={sentence}>
        {children ?? <CloseFailure />}
      </StandingFailure>
    </Message>
  );
}

function CloseFailure(): React.JSX.Element | null {
  const close = useCloseMessage();
  if (close === null) return null;
  return <QuietButton label={CLOSE} onPress={close} />;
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

export type FailureHue = 'late' | 'rest';

export type RuledHue = FailureHue | 'due';

/**
 * Draws a card ruled in a hue, and hands the hue's ink to its sentences through context. React Native inherits a text style only into a nested `Text`, and a card's sentences are siblings inside a `View`, so nothing carries the ink down on its own.
 */
export function RuledCard({
  heading,
  hue = 'late',
  children,
  testID,
}: {
  readonly heading: string | null;
  readonly hue?: RuledHue;
  readonly children: React.ReactNode;
  readonly testID?: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const ink = styles[HUE_INK[hue]];
  return (
    <RuledHueContext.Provider value={hue}>
      <View style={[styles.failed, styles[HUE_STYLE[hue]]]} testID={testID}>
        {heading === null ? null : (
          <Text accessibilityRole="header" style={[styles.failedHeading, ink]}>
            {heading}
          </Text>
        )}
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
