import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { weekdayName } from '../day/calendar';
import {
  FAILED_HEADING,
  REFUSED_HEADING,
  refusedSentence,
  FAILED_SENTENCE,
  NEXT_LABEL,
  TRY_AGAIN,
  nextThingLine,
  offlineLine,
  staleWeatherLine,
} from '../day/copy';
import type { NextThing } from '../day/day';
import type { Notice } from '../notice';
import { planMovedLine } from '../onboarding/copy';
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
    // The one drawing the system gives a genuine failure: a card with the late
    // rule down its side, saying what happened, saying what is safe, and
    // offering one action. `.card.ruled.late` in `ds-shared.css`, which every
    // card that states a failure reaches for.
    //
    // The padding is the card's own `12px 16px 16px`, which is the sm step over
    // the gutter over the md step, and the rule is the heavy weight in
    // `status.late.base`. It was a plain hairline card until 2026-08-12, which
    // left the failure wearing the same box as every other raised surface.
    failed: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderLeftColor: color('status.late.base', scheme),
      borderLeftWidth: tokens.border.heavy,
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      gap: tokens.space.sm,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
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
 * What the agent says when something genuinely did not happen.
 *
 * `component-states.html` draws it once and every surface that has to say a
 * failure draws that: a card ruled in the late colour, a heading that is the
 * agent's own, a sentence that says what is still true, and at most one action.
 * No code reaches the surface; the code goes to the log.
 *
 * **The heading is the agent's, always.** Not the platform's, and never a word
 * the voice rules ban. The sentence under it names the reason in words a
 * gardener uses, and where the platform reports something the product does not
 * recognise it is shown as the platform said it rather than as a friendly
 * invention, because a made-up reason hides the one detail that would identify
 * it.
 *
 * **The action is optional and usually absent.** Where the control that would
 * retry is already on the screen, the card carries none and that control is the
 * retry: a second copy of it inside the message would be two offers of one
 * thing. That is what both the sign-in screen and the account screen do, and it
 * is also why they put the card above the control rather than under it.
 *
 * @param props.heading - What the agent could not do, in its own voice.
 * @param props.sentence - The reason, and what is still true.
 * @param props.children - The one action, where the screen does not already
 *        carry it.
 */
export function FailureCard({
  heading,
  sentence,
  children = null,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.failed}>
      <Text style={styles.failedHeading}>{heading}</Text>
      <Text style={styles.failedSentence}>{sentence}</Text>
      {children}
    </View>
  );
}

/**
 * The quiet strip at the top of the day, and the two cards that replace it.
 *
 * @param props.notice - Which of the five applies.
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

  // The ruled late card carries at most one action, and a refusal has none: the
  // lattice has spoken and pressing anything would ask it the same question
  // again. Saying so with nothing under it is the honest drawing.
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

  return (
    <View style={styles.notice}>
      <Text style={styles.noticeText}>{quietLine(notice)}</Text>
    </View>
  );
}

/**
 * What the quiet strip says, for the three states that are a statement rather
 * than a card.
 *
 * @param notice - Which one applies.
 * @returns The line.
 */
function quietLine(notice: QuietNotice): string {
  if (notice.kind === 'replanned') return planMovedLine(notice.movedJobs);
  return notice.kind === 'offline'
    ? offlineLine(weekdayName(notice.lastKnown))
    : staleWeatherLine(weekdayName(notice.lastKnown));
}

/** The states drawn as a line on the strip rather than as a ruled card. */
type QuietNotice = Exclude<Notice, { kind: 'refused' } | { kind: 'failed' }>;
