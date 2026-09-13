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
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      textAlign: 'center',
    },
    // The one drawing the system gives a genuine failure: a surface with the
    // heavy rule down its side, saying what happened, saying what is safe, and
    // offering one action. `.card.ruled.late` in `ds-shared.css`, which every
    // card that states a failure reaches for.
    //
    // The padding is the card's own `12px 16px 16px`, which is the sm step over
    // the gutter over the md step, and the rule is the heavy weight.
    //
    // **The paper is the hue's own, and it stopped being a card's on 11
    // September 2026.** It was `bg.raised` inside a `border.hairline` at
    // `radius.md`, which is `TaskCard`'s box term for term: the same paper, the
    // same boundary, the same corner and the same padding, with a rule down one
    // side as the only difference. So a failure was drawn as a job, and the
    // captain read it as one. The answer is the argument `Band` already makes in
    // its own words, that a card would read as a job, applied to the surface
    // that was making exactly that mistake: the hue's `surface` for the paper,
    // its `line` for the boundary, its `base` for the rule and its `ink` for
    // every word on it, at the band's own `radius.sm`. Nothing is invented and
    // no role is new; what changes is which of them this surface reaches for.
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
    // The paper, the boundary and the rule, which is what the hue axis moves.
    // Named styles rather than colours worked out at the call site, which is how
    // `Band` carries its own hue: both palettes are still built once at module
    // load, and the drawing never joins a role name to a scheme itself.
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
    // The hue of the one thing in this system that has to be read before it is
    // acted on. `component-confirm-destructive.html` takes it for the block
    // saying what a deletion costs, on the same reasoning
    // `component-states.html` gives the stale forecast band, and it is
    // deliberately not the late rule: nothing on that screen has failed, and the
    // gardener is about to do something on purpose. Drawing it on the due
    // surface rather than on a card is that same reasoning carried the rest of
    // the way, because the band it was argued from has always been drawn there.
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
 * How a test finds the ruled card itself.
 *
 * The hue is the one thing about this card that a rendered sentence cannot
 * report, and a hue axis nothing can read is a hue axis that goes wrong quietly.
 * The same reason `PUSHED_SCREEN_BODY_ID` exists: it names a box carrying a
 * figure, and it carries no label and no role of its own.
 *
 * **It is not unique on a screen that composes a way-out foot over a failure.**
 * `ui/way-out.tsx` draws a `FailureCard` of its own where the session refuses,
 * and that is this same id a second time on a surface that already carries one,
 * which the garden that could not be read reaches on any case by pressing sign
 * out and being refused. A test reaching for it there has to say which one it
 * means rather than asking for the card, or it gets a multiple-match throw in
 * place of the assertion it wrote.
 */
export const FAILURE_CARD_ID = 'failure-card';

/** Which paper each hue draws, so the lookup is a table and not a chain. */
const HUE_STYLE = {
  late: 'failedLate',
  rest: 'failedRest',
  due: 'failedDue',
} as const satisfies Readonly<Record<RuledHue, string>>;

/** Which ink each hue writes in, beside the paper it writes on. */
const HUE_INK = {
  late: 'failedLateInk',
  rest: 'failedRestInk',
  due: 'failedDueInk',
} as const satisfies Readonly<Record<RuledHue, string>>;

/**
 * Which hue the card around a sentence is drawn in.
 *
 * The ink is the hue's own from 11 September 2026, and `RuledSentence` is drawn
 * by the caller rather than by the card, so the card has to say which hue it is
 * without every caller repeating it: `removal-screen.tsx` writes the hue on the
 * `RuledCard` and the sentences inside it are children. React Native inherits a
 * text style only into a nested `Text`, and these are siblings inside a `View`,
 * so nothing carries it down on its own.
 *
 * The default is the rust, which is what `RuledCard` itself defaults to, so a
 * sentence drawn outside one is drawn as a failure's rather than uncoloured.
 */
const RuledHueContext = createContext<RuledHue>('late');

/**
 * The ringed check, a sentence, and the next dated thing.
 *
 * @param props.sentence - What the day is, at the size the stage states it.
 * @param props.detail - The line under it, or null where the sentence is enough.
 * @param props.next - The next dated thing, or null when the season holds none.
 * @param props.today - Today, which the next dated thing is named against. A
 *        quiet day reaches as far ahead as the season does, so the day it names
 *        is not bounded to a week and a bare weekday cannot stand for it. See
 *        `nearDayName`.
 */
export function Statement({
  sentence,
  detail = null,
  next,
  today,
}: {
  readonly sentence: string;
  readonly detail?: string | null;
  readonly next: NextThing | null;
  readonly today: string;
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
          <Text style={styles.next}>
            {nextThingLine(nearDayName(next.date, today), next.headline)}
          </Text>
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
 * **It goes on its own, and it goes under a finger.** The captain's playtest of
 * 11 September 2026 asked for both, and this is where a failure gets them: the
 * card is wrapped in `Message`, which stands it for `lingerFor` and takes it
 * away on a swipe. A message carrying its own action stands until it is pushed
 * instead, which is `leavesOnItsOwn`, because taking a retry off the screen is
 * not one of the two routes the captain asked for.
 *
 * **A message that changes is a new message.** The shell is keyed on the words,
 * so a second failure raised while the first is still standing, or one whose
 * reason has changed under it, is drawn again from the start rather than
 * inheriting however much of the first one's time was left.
 *
 * **A failure that is the screen's own content is `StandingFailure` instead.**
 * Where a ruled card is drawn in the place a screen's content would be,
 * dismissing it leaves a blank screen, which is the defect `missing-answer.ts`
 * exists to prevent. The split is two names rather than a flag on this one, so
 * which kind a caller wants is in the word it wrote and every caller of either
 * can be found by reading for it. Which callers those are is a fact about the
 * app rather than about this file, so it is not counted here: it is measured, by
 * dragging a finger across each of them in
 * `a-failure-that-is-the-whole-screen.test.tsx`.
 *
 * **The rule down the side is a hue axis, and rust is what it defaults to.**
 * Every card the app draws through this said a failure until 23 August 2026, so
 * every one of them was ruled in the late colour and the colour was written into
 * the shape. `timeline-task-detail.html` then settled a case that is not a
 * failure at all: the day moving on from a job is time passing, and it takes the
 * unconfirmed status's slate. That is one axis on this card rather than a second
 * card, because the heading, the sentence and the absent action are the same
 * drawing either way and only the rule is saying something different. The
 * default is the rust, so no existing caller states a hue and none changes.
 *
 * **A caller that holds a failure drops it here, and `onGone` is the one
 * mechanism that does it.** A message that has left is gone for good: the shell
 * draws nothing once it is away, and it is keyed on the words, so while the
 * caller's own state still holds the same failure the key does not move, the
 * spent shell stays mounted, and an identical failure raised a second time is
 * never said at all. So a caller keeping a failure in state of its own passes
 * `onGone` and clears that state there, rather than clearing it in each handler
 * before the next attempt: one rule where the message leaves beats a rule every
 * future call site has to remember. A caller with nothing of its own to drop
 * passes none, because what it draws is already cleared by the next thing the
 * gardener does.
 *
 * @param props.heading - What the agent could not do, in its own voice.
 * @param props.sentence - The reason, and what is still true.
 * @param props.hue - Which status hue the rule is drawn in. Rust by default,
 *        which is every failure.
 * @param props.onGone - What the caller drops once the message has left, or null
 *        where the caller holds no failure state of its own.
 * @param props.children - The one action, where the screen does not already
 *        carry it.
 */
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
  const carriesAnAction = children !== null;
  return (
    <Message
      key={`${heading}\n${sentence}`}
      linger={leavesOnItsOwn(carriesAnAction) ? lingerFor(heading, sentence) : null}
      onGone={onGone}
    >
      <StandingFailure heading={heading} hue={hue} sentence={sentence}>
        {children}
      </StandingFailure>
    </Message>
  );
}

/**
 * The same failure, drawn where it is the screen rather than a message over one.
 *
 * Every caller is in that state and each says so in its own words: the pushed
 * screen with nothing to draw, the garden that could not be read, the steps of
 * setting up that cannot ask what they were opened to ask, and the refusal that
 * replaced a control setting up had offered. On each of them the card is what
 * the gardener came to the screen to read, so it has no duration and no swipe:
 * taking it away would leave a heading, a bar and nothing under it, which is the
 * blank screen `missing-answer.ts` was written to end.
 *
 * It is the same drawing as `FailureCard` and deliberately not a second one, so
 * a correction to how a failure reads lands on both at once. What differs is
 * only whether it is let go of.
 *
 * @param props.heading - What the agent could not do, in its own voice.
 * @param props.sentence - The reason, and what is still true.
 * @param props.hue - Which status hue the rule is drawn in. Rust by default.
 * @param props.children - The one action, where the screen offers one.
 */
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

/** Which hue the rule down a ruled card's side takes. */
export type RuledHue = FailureHue | 'due';

/**
 * The ruled card itself: a heading, a rule down its side, and whatever it holds.
 *
 * `.card.ruled.<hue>` in the design system's own stylesheet, which is one
 * drawing with a hue axis rather than a card per state. A failure is the case it
 * was written for and is the one below; the confirmation's block saying what a
 * deletion costs is the second, and it holds a figures table and a sentence
 * rather than a sentence alone, which is the whole reason the box is a component
 * and the contents are the caller's.
 *
 * @param props.heading - The card's own heading, in the agent's voice.
 * @param props.hue - Which rule it takes. Late by default, which is the failure.
 * @param props.children - Everything under the heading, in the order it is drawn.
 * @param props.testID - What a test finds it by, where the caller has one.
 */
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

/**
 * The sentence a ruled card's body is drawn in, which is the caller's to write.
 *
 * It takes its ink off the card around it rather than from a prop, because the
 * caller has already said which hue the card is and saying it twice is two
 * places for one card to disagree with itself.
 */
export function RuledSentence({ children }: { readonly children: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const hue = useContext(RuledHueContext);
  return <Text style={[styles.failedSentence, styles[HUE_INK[hue]]]}>{children}</Text>;
}

/**
 * The quiet strip at the top of the day, and the two cards that replace it.
 *
 * @param props.notice - Which of the eight applies.
 * @param props.today - Today, which the two freshness bands name their day
 *        against. Neither is bounded to a week: a forecast last reached ten
 *        months ago used to read "since Monday". See `nearDayName`.
 * @param props.onRetry - What the one action on the failed state does.
 * @param props.onOffer - What the offer band opens, or null where nothing is
 *        wired behind it. The same rule every other mark in this app keeps: a
 *        band that promises a screen is drawn as a control only where the screen
 *        exists, and without one it is still an honest statement.
 * @param props.onComingBack - What the band asking about a bed the product
 *        rested opens, under the same rule.
 */
export function NoticeStrip({
  notice,
  today,
  onRetry,
  onOffer = null,
  onComingBack = null,
}: {
  readonly notice: Notice;
  readonly today: string;
  readonly onRetry: () => void;
  readonly onOffer?: (() => void) | null;
  readonly onComingBack?: (() => void) | null;
}): React.JSX.Element {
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

  // The remaining states are the one band component, which carries the
  // boundary and the mark the strip used to be drawn without. Which hue and which
  // mark is `band.ts`'s table rather than a choice made here.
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

/**
 * What pressing a band does, for the two bands that are a way through rather
 * than a statement.
 *
 * `scenario-offer-to-pause.html` draws the offer as "a band on the day, in the
 * resting hue, which opens a screen", so the press is on the band rather than on
 * a control beside it: a second control would put an answer on the strip, and the
 * answers belong on the screen behind it where the reasoning is. The question
 * about a bed the product rested is the same shape and takes the same drawing.
 *
 * @param notice - Which band is being drawn.
 * @param onOffer - What the offer opens, or null.
 * @param onComingBack - What the coming-back question opens, or null.
 * @returns The press, or null where the band is a statement.
 */
function pressFor(
  notice: QuietNotice,
  onOffer: (() => void) | null,
  onComingBack: (() => void) | null,
): (() => void) | null {
  if (notice.kind === 'offer') return onOffer;
  if (notice.kind === 'comingBack') return onComingBack;
  return null;
}

/** What one band's own sentence is written from. */
type QuietWording<K extends QuietNotice['kind']> = (
  notice: Extract<QuietNotice, { kind: K }>,
  today: string,
) => string;

/**
 * Which sentence each band draws.
 *
 * A table rather than a chain, which is the shape `CARRIED_BY_BED_KIND` already
 * takes and for the same two reasons: a band added to the strip fails to compile
 * until somebody has said what it says, and a chain of seven tests is one
 * function well over the complexity ceiling.
 *
 * Not one of the seven writes its own words. Each one names the module that owns
 * the sentence, so the strip states what the day, the garden and setting up
 * already say rather than a second spelling of any of them.
 */
const QUIET_WORDING: { readonly [K in QuietNotice['kind']]: QuietWording<K> } = {
  away: (notice) => awayLine(notice.away),
  comingBack: (notice) => restedWhileYouWereAwayLine(notice.comingBack.spaceName),
  offer: (notice) => nothingHasHappenedLine(notice.offer.spaceName),
  neverKnown: () => neverKnownWeatherLine(),
  offline: (notice, today) => offlineLine(nearDayName(notice.lastKnown, today)),
  replanned: (notice) => planMovedLine(notice.movedJobs, notice.added),
  stale: (notice, today) => staleWeatherLine(nearDayName(notice.lastKnown, today)),
};

/**
 * What the quiet strip says, for the seven states that are a band rather than a
 * card.
 *
 * @param notice - Which one applies.
 * @param today - Today, which the two freshness bands name their day against.
 * @returns The line.
 */
function quietLine(notice: QuietNotice, today: string): string {
  const wording = QUIET_WORDING[notice.kind] as QuietWording<QuietNotice['kind']>;
  return wording(notice, today);
}
