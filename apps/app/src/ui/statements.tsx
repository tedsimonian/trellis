import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { weekdayName } from '../day/calendar';
import {
  FAILED_HEADING,
  FAILED_SENTENCE,
  NEXT_LABEL,
  TRY_AGAIN,
  nextThingLine,
  offlineLine,
  staleWeatherLine,
} from '../day/copy';
import type { NextThing } from '../day/day';
import type { Notice } from '../notice';
import { textStyle, useScheme, useThemed } from '../theme';
import { ChoiceButton } from './controls';
import { RingedCheck } from './icons';

/**
 * The two things that fill the stage when there is no card on it, and the three
 * that say the screen is not as fresh as it should be.
 *
 * The finished state and the quiet day are one component with two sentences,
 * which is what the states card says they are: a ringed check, a sentence, and
 * the next dated thing. Neither apologises. A quiet day is the product working
 * rather than a gap in it, and inventing work on one is the fastest way to break
 * the only promise this product makes.
 *
 * The failure states never use the word error and never put a code on the
 * surface. The agent is the one that knows what it is doing, so a failure is its
 * problem to report and to fix.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    detail: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    failed: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      gap: tokens.space.sm,
      padding: tokens.space.md,
    },
    failedHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    failedSentence: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    next: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    nextLabel: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      textAlign: 'center',
    },
    // The quiet strip. It states what is true, timestamps it, and gets out of
    // the way, which is why it is a line above the day rather than a card over it.
    notice: {
      alignSelf: 'stretch',
      backgroundColor: color('status.rest.surface', scheme),
      borderRadius: tokens.radius.sm,
      padding: tokens.space.sm,
    },
    noticeText: {
      ...textStyle('bodyMedium'),
      color: color('status.rest.ink', scheme),
    },
    // The one thing on the stage when there is no card on it, which is what
    // `displayStage` is for: its stated use is the task in hand or the reason
    // there is none, and this is the reason there is none. Serif, because the
    // sentence says what the garden is rather than asking for anything, and the
    // type rule gives the serif every sentence that describes. It was
    // `actionTitle` before the display scale was consolidated, which drew it at
    // the same 28 in the sans, so the family is the only thing that moves.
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

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * The ringed check, a sentence, and the next dated thing.
 *
 * @param props.sentence - What the day is, at the size the stage states it.
 * @param props.detail - The line under it, or null where the sentence is enough.
 * @param props.next - The next dated thing, or null when the season holds none.
 */
export function Statement({
  sentence,
  detail = null,
  next,
}: {
  readonly sentence: string;
  readonly detail?: string | null;
  readonly next: NextThing | null;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.statement}>
      {/* Drawn in ink, which is what the states card rings it in. Green would
          read as a status, and this mark reports no status: a quiet day is the
          garden being fine rather than a job going well. Growth ink is also the
          scarcest colour in the palette, and spending it here would cost the
          crops that are drawn in it. */}
      <RingedCheck color={color('text.primary', scheme)} />
      <Text style={styles.sentence}>{sentence}</Text>
      {detail === null ? null : <Text style={styles.detail}>{detail}</Text>}
      {next === null ? null : (
        <>
          <Text style={styles.nextLabel}>{NEXT_LABEL}</Text>
          <Text style={styles.next}>{nextThingLine(weekdayName(next.date), next.headline)}</Text>
        </>
      )}
    </View>
  );
}

/**
 * What the app says when it is showing something it could not check.
 *
 * @param props.notice - Which of the three applies.
 * @param props.onRetry - What the one action on the failed state does.
 */
export function NoticeStrip({
  notice,
  onRetry,
}: {
  readonly notice: Notice;
  readonly onRetry: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  if (notice.kind === 'failed') {
    return (
      <View style={styles.failed}>
        <Text style={styles.failedHeading}>{FAILED_HEADING}</Text>
        <Text style={styles.failedSentence}>{FAILED_SENTENCE}</Text>
        <ChoiceButton label={TRY_AGAIN} onPress={onRetry} />
      </View>
    );
  }

  const line =
    notice.kind === 'offline'
      ? offlineLine(weekdayName(notice.lastKnown))
      : staleWeatherLine(weekdayName(notice.lastKnown));

  return (
    <View style={styles.notice}>
      <Text style={styles.noticeText}>{line}</Text>
    </View>
  );
}
