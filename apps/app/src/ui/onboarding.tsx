import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { Bearing } from '../onboarding/answers';
import type { SeasonSpan } from '../onboarding/span';
import { textStyle, useScheme, useThemed } from '../theme';
import { elevation } from './elevation';
import { useBottomInset, useFootPadding } from './screen-edges';
import { BACK } from '../day/copy';
import { BACK_TARGET_INSET } from './app-bar';
import { ContentBlock } from './block';
import { ChoiceButton } from './controls';
import { CheckIcon } from './icons';
import { Pressable } from './pressable';
import { FailureCard } from './statements';
import { PROSE_MEASURE } from './prose';

/**
 * The frame every onboarding screen is drawn in, and the four pieces only this
 * flow uses.
 *
 * The frame is the prototype's, and it is the same three bands on all eleven
 * states: a bar carrying nothing but the way back, a progress track with the
 * count beside it, and then a stage that scrolls over a foot that does not. The
 * stage centres its content while it fits, which is what puts one question in
 * the middle of a tall phone and lets a long one scroll on a short one.
 *
 * Nothing here writes a sentence. Every string arrives as a prop, from
 * `onboarding/copy.ts`.
 */

/**
 * How tall the step counter's own track is, in dp.
 *
 * `.steps .track` in the design system's shared stylesheet is `height: 8px;
 * border-radius: var(--radius-pill)`, which is the spacing scale's 8 and the
 * radius scale's own pill. This had been drawn at 6 on 3, from a card's
 * literals, and neither figure is a step of either scale.
 */
const STEP_TRACK_HEIGHT = tokens.space.xs;

/**
 * How tall the bar over every step is, in dp.
 *
 * The glyph the back control carries and the padding the bar sets around it,
 * which is the 36dp `.appbar` draws: `padding: 4px var(--gutter) 8px` around a
 * `.btn-icon` whose `margin: -12px` collapses its 48dp target to the 24dp
 * glyph inside it. The row holds one target and nothing else, so on the one
 * screen with no way back it would otherwise collapse to its padding and pull
 * the progress track up the phone between step one and step two. Worked out
 * here rather than inside the style, because a size written as arithmetic
 * inside one lands on the scale by accident.
 */
const BAR_MIN_HEIGHT = tokens.icon.size.md + tokens.space['2xs'] + tokens.space.xs;

/**
 * The compass, in the box the prototype draws it in.
 *
 * `viewBox="0 0 300 150"`, an arc from (20,130) to (280,130), the pivot at
 * (150,130), and three bearings on it: east at (60,86), south at (150,42) and
 * west at (240,86). The chosen one is filled and larger; the other two are
 * outlined. Every number is the prototype's, and a compass is procedural
 * drawing, which is the one place this repository does not name every
 * coordinate.
 */
const COMPASS_BOX = { width: 300, height: 150 };
const COMPASS_ARC = 'M20 130a130 130 0 01260 0';
const COMPASS_PIVOT = { cx: 150, cy: 130, r: 9 };
/**
 * Where each bearing sits on the arc, keyed on the answer vocabulary itself.
 *
 * `Record<Bearing, ...>` rather than a table of its own, so a bearing added to
 * `AspectAnswer` with nowhere to draw it fails to compile. This had been the
 * other way round, with the drawing declaring a second `Bearing` of its own
 * that happened to agree; the two would have parted the first time either side
 * gained a direction.
 */
const BEARING_PLACES: Readonly<Record<Bearing, { readonly cx: number; readonly cy: number }>> = {
  east: { cx: 60, cy: 86 },
  south: { cx: 150, cy: 42 },
  west: { cx: 240, cy: 86 },
};

/**
 * How big a bearing is drawn, chosen and not.
 *
 * The chosen one is the prototype's `r="24"` and the other two are `r="19"`,
 * which is a drawing's own coordinate rather than a step of any scale. One
 * table rather than two constants, because a bearing that took its radius from
 * one state and its letter from the other would be a drawing nobody drew.
 *
 * The letter is not here. The card sets it at 19 and 17 inside the drawing, so
 * it would scale with the column and honour neither the type scale nor the
 * phone's own text size; it is drawn as real text on the target instead, at the
 * two adjacent steps, which keeps the chosen one exactly one step above its
 * neighbours the way the card draws it.
 */
const BEARING_LOOK = {
  chosen: { radius: 24 },
  rest: { radius: 19 },
} as const;

/** How thick the arc and an unchosen bearing are drawn, in dp. */
const COMPASS_STROKE = 3;

/**
 * The corner of a bearing's target, which is half of whatever it measures.
 *
 * A share and not a step of the radius scale: the target is a circle whose size
 * is a share of the drawing, so no fixed corner would round it on every phone.
 */
const BEARING_TARGET_CORNER = '50%';

/**
 * How far a bearing's target reaches past the circle it is drawn on, in dp.
 *
 * The unchosen circles are 38 units across in a drawing 300 wide, so on a phone
 * narrower than about 380dp of column they fall under the system's 48dp touch
 * floor. This is what puts them back over it, and it is the touch scale's own
 * gap because that is the smallest distance the system separates two targets by.
 */
const BEARING_TARGET_REACH = tokens.touch.gap;

/**
 * The tick and the empty box on a shortlist row, in dp.
 *
 * `.pick .tk` and `.pick .box` are both 24 square, which is the icon scale's own
 * `md` step and the size that makes the two states the same size. A tick that
 * grew the row when it appeared would move every row under it.
 *
 * It was 22 until 17 August 2026, taken from a card that drew the row before the
 * system settled it. `scenario-add-space.html` copies the row unchanged at 24, so
 * the system has moved onto the scale and the app follows it.
 */
const PICK_MARK_SIZE = tokens.icon.size.md;

/** How thick the outline of a chosen shortlist row is. */
const PICK_CHOSEN_BORDER = tokens.border.meaningful;

/**
 * What a chosen row is padded by, so ticking one does not move the rows below.
 *
 * A shortlist row has no fixed height, so React Native grows it by the border it
 * gains: one more on each side, and every row under it shifts by two. The design
 * system saw the same thing and wrote the same answer, `padding:11px` against a
 * resting `12px`, which is this subtraction rather than a number somebody picked.
 */
const PICK_CHOSEN_PADDING = tokens.space.sm - (tokens.border.meaningful - tokens.border.hairline);

/**
 * How tall a crop's season bar is, in dp.
 *
 * It is the window bar, drawn on a shortlist row rather than on a task: the
 * design system states one `.window .track` and the task detail view already
 * draws it. This had said the same sentence and named `dayPipHeight`, which is
 * 4, so the season a crop takes was a hairline rather than the capsule every
 * card draws.
 */
const SPAN_HEIGHT = tokens.layout.windowBarTrack;

/** A share of one, as the percentage a flex width takes. */
const AS_PERCENT = 100;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The bar with nothing in it but the way out. The prototype's `.appbar`
    // with a single icon button, which is the one place in this product an icon
    // stands without a word: back is one of the three the icon rule allows.
    // The bar holds its height whether or not there is a way back in it, so the
    // track under it sits in the same place on every screen of the flow.
    bar: {
      alignItems: 'flex-start',
      minHeight: BAR_MIN_HEIGHT,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    // `.btn-icon`, pulled on all four sides so the glyph rather than the target
    // sits on the gutter and on the bar's own padding. The inset comes from the
    // bar every pushed screen draws, because the two are one control.
    backButton: {
      alignItems: 'center',
      justifyContent: 'center',
      margin: -BACK_TARGET_INSET,
      minHeight: tokens.touch.min,
      minWidth: tokens.touch.min,
    },
    backPressed: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
    },
    body: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
    // The card: a raised surface, hairline all round, and it is raised by a
    // shadow as well as by its ground. `.card` in the system, down to the
    // padding, which is shorter above the heading than below the last thing in
    // it: `padding: 12px 16px 16px`.
    card: {
      ...elevation('raised'),
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
    },
    // The rule down its leading edge, which `.card.ruled` draws at the heavy
    // border step and colours by what the card is carrying: growth for a fact
    // about the season, late for a crop that runs past the end of one.
    cardGrowth: {
      borderLeftColor: color('status.growth.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardLate: {
      borderLeftColor: color('status.late.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardBody: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    cardHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    // The heading of a card that is the whole answer a screen exists to give,
    // rather than one card among several. `.card h5` is `titleMedium` and every
    // card in the system takes it, except the read-back, which writes
    // `t-titleLarge` over the top. That is the step's own usage string: "the
    // answer a screen exists to give, when that answer is a judgement rather
    // than a name".
    cardAnswer: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    // The drawing fills the column it sits in, at its own aspect ratio, which
    // is what `style="width:100%"` on the card's own SVG does. It carried a
    // fixed 150 height before, so on a 412dp phone the drawing was letterboxed
    // inside a box a quarter wider than itself and came out smaller than the
    // card draws it.
    compass: {
      alignSelf: 'stretch',
      aspectRatio: COMPASS_BOX.width / COMPASS_BOX.height,
      marginTop: tokens.space.md,
    },
    // A bearing's target, over the circle the drawing already painted. It draws
    // nothing of its own: the ring is what appears when it takes focus, and it
    // follows the corner, which is why that corner is the control's own half
    // rather than a step of the radius scale.
    bearingTarget: {
      alignItems: 'center',
      borderRadius: BEARING_TARGET_CORNER,
      justifyContent: 'center',
      position: 'absolute',
    },
    // The letter inside a bearing, in real text rather than inside the drawing.
    // The card draws 17 on the two that are not chosen and 19 on the one that
    // is, and the scale has no 19, so the chosen one takes the step above:
    // that keeps the one-step difference the card draws and takes a whole step
    // rather than assembling one out of a drawing's coordinates.
    bearingLetter: {
      ...textStyle('titleMedium'),
      color: color('text.secondary', scheme),
    },
    bearingLetterChosen: {
      ...textStyle('titleLarge'),
      color: color('action.primaryLabel', scheme),
    },
    count: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    // The one free-text field in this flow. 56dp so it matches the choice
    // control it stands in place of, and outlined at the same weight, because a
    // field and a choice are both the gardener answering.
    field: {
      ...textStyle('bodyLarge'),
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      color: color('text.primary', scheme),
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
    },
    // The label above the one free-text field. `component-inputs.html` draws it
    // in sentence case, semibold, in the secondary ink, 8 above the field, and
    // it had been drawn at the `label` step, which is upper case by definition
    // and whose usage names dates, kickers and status words rather than a
    // control.
    //
    // It then took `titleMedium` on the reading that that step's usage said
    // "control labels". Version 3.3.0 narrowed the sentence to "the primary and
    // choice controls' labels", and a field label is neither, so the broad
    // reading is gone. The card draws this label at 14 over the field's own 17,
    // and the scale has no 14, so it takes `titleSmall`: the nearest whole step
    // at the semibold weight the card draws, and the only one that keeps the
    // label under the words the gardener types.
    fieldLabel: {
      ...textStyle('titleSmall'),
      color: color('text.secondary', scheme),
      marginBottom: tokens.space.xs,
    },
    foot: {
      gap: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The line under a screen's answers. It takes the same gap from the answers
    // that the answers took from the body, which is what the prototype draws on
    // steps 5 and 6: `margin:16px 0 0` under the last choice.
    note: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      marginTop: tokens.space.md,
    },
    // The one block a step is drawn in: the way back, the progress track, the
    // question and whatever is pinned under it all take the same left edge and
    // the same width. The track is capped with everything else rather than run
    // to the panel edge, because a 567dp track over a 372dp question is a bar
    // pointing at nothing, and it makes one step of seven 81dp of travel.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // One shortlist row: the name and its mark, the season bar, the reason.
    pick: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      marginBottom: tokens.space.xs,
      padding: tokens.space.sm,
    },
    // The empty box, at exactly the size of the tick that replaces it.
    pickBox: {
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.xs,
      borderWidth: tokens.border.meaningful,
      height: PICK_MARK_SIZE,
      width: PICK_MARK_SIZE,
    },
    pickChosen: {
      borderColor: color('action.primaryFill', scheme),
      borderWidth: PICK_CHOSEN_BORDER,
      padding: PICK_CHOSEN_PADDING,
    },
    pickHead: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'space-between',
    },
    pickName: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      flexShrink: 1,
    },
    pickPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // Why this crop is on the list. `bodyMedium` and not `counted`, though the
    // card writes `13.5px/19px`, which is `counted`'s own size: the card leaves
    // the weight inherited at 400 and `counted` is 600, so no step is that pair
    // and the app had been drawing a sentence at the weight of a count. A type
    // step is five coupled values, so a surface takes a whole one rather than
    // assembling one, and the step's own usage string is what picks it:
    // `bodyMedium` says "Secondary prose and card bodies", and a shortlist row
    // is a card whose body this is. `counted` says the counted line, which this
    // is not. Four cards write the same 13.5 on 400 and no step carries it, so
    // the gap goes back to the system rather than being invented here.
    pickWhy: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space.xs,
    },
    scroll: {
      flex: 1,
    },
    // Everything above the foot, centred while it fits.
    stage: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
    },
    // A stage for a screen that is a list rather than a question. It starts at
    // the top, because a list centred in a tall phone reads as having ended.
    stageList: {
      flexGrow: 1,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.md,
    },
    // The progress track and the count beside it.
    steps: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // How much of the season this crop takes, drawn where it takes it. It
    // stretches rather than carrying a height, because the track's own border
    // eats into the height it may fill.
    span: {
      alignSelf: 'stretch',
      backgroundColor: color('status.growth.base', scheme),
      borderRadius: tokens.radius.pill,
    },
    spanTrack: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.hairline,
      flexDirection: 'row',
      height: SPAN_HEIGHT,
      marginTop: tokens.space['2xs'],
      overflow: 'hidden',
    },
    // The question itself. It carries no top margin of its own, because how far
    // it stands under whatever precedes it is that thing's business rather than
    // the title's: see `TITLE_GAP_ABOVE`.
    title: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
    },
    track: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
      flexGrow: 1,
      height: STEP_TRACK_HEIGHT,
      overflow: 'hidden',
    },
    trackFill: {
      backgroundColor: color('text.primary', scheme),
      borderRadius: tokens.radius.pill,
      height: '100%',
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** A width stated as a share of its track, which is what a flex row takes. */
function share(fraction: number): `${number}%` {
  return `${fraction * AS_PERCENT}%`;
}

/**
 * The bar over every step, and the count of where the gardener is in it.
 *
 * @param props.progress - How far along, from nought to one.
 * @param props.count - The words beside it, such as "3 of 7".
 */
function StepBar({
  progress,
  count,
}: {
  readonly progress: number;
  readonly count: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View accessibilityRole="progressbar" style={styles.steps}>
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: share(progress) }]} />
      </View>
      <Text style={styles.count}>{count}</Text>
    </View>
  );
}

/**
 * How the page itself is found, for the one test that reads the gap it keeps
 * under a screen that pins no control beneath its stage.
 */
export const ONBOARDING_PAGE_ID = 'onboarding-page';

/**
 * The frame: the way back, the progress, the stage and the foot.
 *
 * @param props.progress - How far along, from nought to one.
 * @param props.count - The words beside the track.
 * @param props.onBack - What the back control does, or null on a screen with no way back.
 * @param props.children - The stage.
 * @param props.foot - What sits under it, pinned, or null.
 * @param props.listed - True where the stage is a list and starts at the top.
 */
export function OnboardingFrame({
  progress,
  count,
  onBack,
  children,
  foot = null,
  listed = false,
}: {
  readonly progress: number;
  readonly count: string;
  readonly onBack: (() => void) | null;
  readonly children: React.ReactNode;
  readonly foot?: React.ReactNode;
  readonly listed?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  // The card's 16dp under the control, above whatever the phone reserves for
  // its own navigation. See `useFootPadding`.
  const footPadding = useFootPadding(tokens.space.md);
  // A screen with no control down there owes the phone the same strip, and the
  // page pays it in the foot's place. Without it the stage centres its question
  // against the whole of the glass rather than against the part of it the
  // gardener can see, which puts the question low by whatever the phone took.
  // The strip alone and not the card's gap: the stage already draws its own.
  const bottomInset = useBottomInset();
  return (
    <View
      style={[styles.page, foot === null && { paddingBottom: bottomInset }]}
      testID={ONBOARDING_PAGE_ID}
    >
      <ContentBlock style={styles.block}>
        <View style={styles.bar}>
          {onBack === null ? null : (
            <Pressable
              accessibilityLabel={BACK}
              accessibilityRole="button"
              onPress={onBack}
              style={({ pressed }) => [styles.backButton, pressed && styles.backPressed]}
            >
              <BackChevron colour={color('text.primary', scheme)} />
            </Pressable>
          )}
        </View>
        <StepBar count={count} progress={progress} />
        <ScrollView
          contentContainerStyle={listed ? styles.stageList : styles.stage}
          style={styles.scroll}
        >
          {children}
        </ScrollView>
        {foot === null ? null : (
          <View style={[styles.foot, { paddingBottom: footPadding }]}>{foot}</View>
        )}
      </ContentBlock>
    </View>
  );
}

/** The prototype's own back chevron, which is a longer stroke than the garden's. */
function BackChevron({ colour }: { readonly colour: string }): React.JSX.Element {
  return (
    <Svg height={tokens.icon.size.md} viewBox="0 0 24 24" width={tokens.icon.size.md}>
      <Path
        d="M15 5l-7 7 7 7"
        fill="none"
        stroke={colour}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

/**
 * What sits above a question's title on the screen that draws it.
 *
 * Three answers and no fourth, because the design system draws three: nothing,
 * a glyph, or a line of label type. It is what the caller says rather than what
 * the component works out, because only the screen knows what it put first.
 */
export type QuestionLeadIn = 'nothing' | 'glyph' | 'label';

/**
 * How far a question's title stands under whatever precedes it, in dp.
 *
 * Read off all nine titles in `scenario-onboarding.html` and the prototype's
 * own nine: a title first in its block takes `margin: 0`, a title under a 40dp
 * glyph takes `margin: 12px 0 0`, and a title under a `t-label` line takes
 * `margin: 8px 0 0`, which is the gap the read-back's own kicker already draws.
 * `Question` applied the middle of those three to every title it drew, so the
 * eight screens with nothing above the question stood 12dp low; measured by the
 * comparison register on 2026-08-14 and settled by the design system on
 * 2026-08-15.
 */
const TITLE_GAP_ABOVE: Record<QuestionLeadIn, number> = {
  nothing: 0,
  glyph: tokens.space.sm,
  label: tokens.space.xs,
};

/**
 * A screen's question, and the line under it.
 *
 * @param props.title - The question.
 * @param props.body - The line under it, or null where the question stands alone.
 * @param props.above - What the screen put above the title, which is what the
 *        gap over it follows. Nothing by default, which is what eight of the
 *        eleven screens draw.
 */
export function Question({
  title,
  body = null,
  above = 'nothing',
}: {
  readonly title: string;
  readonly body?: string | null;
  readonly above?: QuestionLeadIn;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <Text style={[styles.title, { marginTop: TITLE_GAP_ABOVE[above] }]}>{title}</Text>
      {body === null ? null : <Text style={styles.body}>{body}</Text>}
    </>
  );
}

/**
 * What a step draws when an answer it cannot do without is missing.
 *
 * `component-states.html`'s ruled late card, which is what a failure the app has
 * to say is drawn in: the agent's own heading, the reason under it, and at most
 * one action. Two steps of this flow can be reached with the answer they draw
 * from absent, and both used to answer an empty fragment, which draws a blank
 * stage under a progress bar and a Next that both still work.
 *
 * Drawing only. Every sentence arrives as a prop from `onboarding/copy.ts`, and
 * what the action does is the caller's.
 *
 * @param props.heading - The agent's own heading.
 * @param props.sentence - The reason under it.
 * @param props.action - What the one control says.
 * @param props.onAction - What it does.
 */
export function MissingAnswer({
  heading,
  sentence,
  action,
  onAction,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly action: string;
  readonly onAction: () => void;
}): React.JSX.Element {
  return (
    <FailureCard heading={heading} sentence={sentence}>
      <ChoiceButton label={action} onPress={onAction} />
    </FailureCard>
  );
}

/**
 * The quiet line a screen closes on, under its answers rather than above them.
 *
 * It is a separate component and not a third line of `Question` because the
 * prototype puts it after the choices on both screens that draw one: it answers
 * the doubt the choices raise rather than framing the question. Reading it out
 * before the gardener has seen what they are choosing between says it too early.
 *
 * @param props.children - The line.
 */
export function Note({ children }: { readonly children: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.note}>{children}</Text>;
}

/** Which rule a card carries down its leading edge, or none. */
export type CardRule = 'growth' | 'late';

/** Which style each rule is drawn with, so the lookup is a table and not a chain. */
const RULE_STYLE: Readonly<Record<CardRule, 'cardGrowth' | 'cardLate'>> = {
  growth: 'cardGrowth',
  late: 'cardLate',
};

/**
 * The card: a heading, a line under it, and whatever it is asked to hold.
 *
 * The rule is what the card is about rather than decoration. Growth is a fact
 * about the season, late is a crop that runs past the end of one, and no rule
 * at all is a crop that simply was not picked, which is the system's own
 * three-way division on the plant list.
 *
 * **A card with no line under its heading is a screen's whole answer**, and the
 * system draws its heading a step larger for that. Four cards in the system
 * carry a heading and a line and take `.card h5`; the one that carries a table
 * instead writes `t-titleLarge` over it. So the step follows the line rather
 * than being chosen at the call site, and a card cannot end up with the answer
 * step and an explanation under it.
 *
 * @param props.heading - What it is, in as few words as it takes.
 * @param props.body - What that means, in the gardener's own terms, or nothing
 *        where the card carries its own content instead.
 * @param props.rule - The status the rule carries, or null for a plain card.
 * @param props.children - Anything under the line, such as the one control a
 *        struggling crop offers.
 */
export function Card({
  heading,
  body = null,
  rule = null,
  children = null,
}: {
  readonly heading: string;
  readonly body?: string | null;
  readonly rule?: CardRule | null;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={[styles.card, rule === null ? null : styles[RULE_STYLE[rule]]]}>
      <CardTitle body={body} heading={heading} />
      {children}
    </View>
  );
}

/**
 * The heading of a card, and the line under it where it has one.
 *
 * Its own component rather than two conditionals inside `Card`, because the
 * step and the line move together: a card that took the answer step and then
 * drew an explanation under it would be a card the system does not have.
 *
 * @param props.heading - What the card is.
 * @param props.body - The line under it, or null where the card carries content
 *        of its own instead.
 */
function CardTitle({
  heading,
  body,
}: {
  readonly heading: string;
  readonly body: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (body === null) return <Text style={styles.cardAnswer}>{heading}</Text>;
  return (
    <>
      <Text style={styles.cardHeading}>{heading}</Text>
      <Text style={styles.cardBody}>{body}</Text>
    </>
  );
}

/**
 * A length in the drawing's own units, as a share of the box it is drawn in.
 *
 * The overlay below is positioned in percentages rather than in dp because the
 * drawing scales with the column and a dp offset would only be right on one
 * phone. The box's own aspect ratio is fixed to the drawing's, so a share of
 * the width and a share of the height are the same distance and a circle stays
 * a circle.
 *
 * @param units - The length, in the drawing's coordinates.
 * @param of - The side of the drawing it is a share of.
 * @returns That length as a percentage.
 */
function shareOfBox(units: number, of: number): `${number}%` {
  return `${(units / of) * AS_PERCENT}%`;
}

/**
 * The compass: three bearings on an arc, one of them chosen.
 *
 * Each bearing is its own target rather than the whole drawing being one, so a
 * screen reader reads three answers and a finger hits the one it is over. The
 * letter inside is not the accessible name: the name is the word, which is what
 * the icon rule requires of a glyph that stands alone.
 *
 * **The drawing paints and the overlay is pressed, and they are two layers on
 * purpose.** `scenario-onboarding.html` says the compass is "`react-native-svg`
 * with one pressable per bearing", and a pressable is what carries the focus
 * ring: a control drawn as an SVG shape with `onPress` on it never reaches
 * `ui/pressable.tsx`, so it has no ring and the import ban cannot see it. The
 * drawing therefore takes no touch prop at all and three targets sit over it.
 *
 * It was also drawing nothing at all in a browser, which is how this was found:
 * `react-native-web` swaps the element it was asked for when a view carries
 * `accessibilityRole`, so every bearing came out as an HTML `<button>` inside
 * the `<svg>` and painted nothing. A phone drew all three, so the app was right
 * and only the harness picture was wrong; putting the role on a real control
 * fixes both.
 *
 * @param props.chosen - The bearing already picked, or null.
 * @param props.nameOf - What each bearing is called, for a screen reader.
 * @param props.letterOf - The letter drawn inside each one.
 * @param props.onChoose - What picking one does.
 */
export function Compass({
  chosen,
  nameOf,
  letterOf,
  onChoose,
}: {
  readonly chosen: Bearing | null;
  readonly nameOf: (bearing: Bearing) => string;
  readonly letterOf: (bearing: Bearing) => string;
  readonly onChoose: (bearing: Bearing) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const bearings = Object.keys(BEARING_PLACES) as readonly Bearing[];
  return (
    <View style={styles.compass}>
      <Svg
        height="100%"
        pointerEvents="none"
        viewBox={`0 0 ${String(COMPASS_BOX.width)} ${String(COMPASS_BOX.height)}`}
        width="100%"
      >
        <Path
          d={COMPASS_ARC}
          fill="none"
          stroke={color('border.strong', scheme)}
          strokeWidth={COMPASS_STROKE}
        />
        <Circle {...COMPASS_PIVOT} fill={color('text.primary', scheme)} />
        {bearings.map((bearing) => (
          <BearingMark bearing={bearing} chosen={bearing === chosen} key={bearing} />
        ))}
      </Svg>
      {bearings.map((bearing) => (
        <BearingTarget
          bearing={bearing}
          chosen={bearing === chosen}
          key={bearing}
          letter={letterOf(bearing)}
          name={nameOf(bearing)}
          onChoose={onChoose}
        />
      ))}
    </View>
  );
}

/** One bearing as the drawing paints it, chosen or not. Its letter is on the target. */
function BearingMark({
  bearing,
  chosen,
}: {
  readonly bearing: Bearing;
  readonly chosen: boolean;
}): React.JSX.Element {
  const scheme = useScheme();
  const paint = bearingPaint(chosen, scheme);
  return (
    <Circle
      {...BEARING_PLACES[bearing]}
      fill={paint.fill}
      r={(chosen ? BEARING_LOOK.chosen : BEARING_LOOK.rest).radius}
      stroke={paint.stroke}
      strokeWidth={COMPASS_STROKE}
    />
  );
}

/** One bearing as a control, over the circle the drawing painted for it. */
function BearingTarget({
  bearing,
  chosen,
  letter,
  name,
  onChoose,
}: {
  readonly bearing: Bearing;
  readonly chosen: boolean;
  readonly letter: string;
  readonly name: string;
  readonly onChoose: (bearing: Bearing) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const place = BEARING_PLACES[bearing];
  const look = chosen ? BEARING_LOOK.chosen : BEARING_LOOK.rest;
  const across = look.radius + look.radius;
  return (
    <Pressable
      accessibilityLabel={name}
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      hitSlop={BEARING_TARGET_REACH}
      onPress={() => {
        onChoose(bearing);
      }}
      style={[
        styles.bearingTarget,
        {
          height: shareOfBox(across, COMPASS_BOX.height),
          left: shareOfBox(place.cx - look.radius, COMPASS_BOX.width),
          top: shareOfBox(place.cy - look.radius, COMPASS_BOX.height),
          width: shareOfBox(across, COMPASS_BOX.width),
        },
      ]}
    >
      <Text style={chosen ? styles.bearingLetterChosen : styles.bearingLetter}>{letter}</Text>
    </Pressable>
  );
}

/**
 * The two colours a bearing's circle is drawn in, chosen and not.
 *
 * The chosen one is filled; the other two are outlined with nothing behind
 * them, which is the prototype's own `fill="none"` and the outline colour the
 * action tokens name. The letter's own colour is not here: it is drawn as real
 * text, so it takes it from the stylesheet like every other piece of type.
 *
 * @param chosen - Whether this is the bearing the gardener picked.
 * @param scheme - Which palette is being drawn.
 * @returns The fill and the stroke.
 */
function bearingPaint(
  chosen: boolean,
  scheme: ColorScheme,
): { readonly fill: string; readonly stroke: string } {
  return chosen
    ? { fill: color('action.primaryFill', scheme), stroke: 'none' }
    : { fill: 'none', stroke: color('action.outline', scheme) };
}

/** Where a crop sits in the season, drawn on the season's own track. */
function SeasonSpanBar({ span }: { readonly span: SeasonSpan }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.spanTrack}>
      <View style={{ width: share(span.start) }} />
      <View style={[styles.span, { width: share(span.length) }]} />
    </View>
  );
}

/**
 * One crop on the shortlist: its name, its mark, its season and its reason.
 *
 * @param props.name - The crop, in the words a gardener uses.
 * @param props.reason - Why it is on the list. Never a description of the plant.
 * @param props.span - Where it sits in the season, or null where the record cannot date it.
 * @param props.chosen - Whether the gardener has ticked it.
 * @param props.onToggle - What ticking it does.
 */
export function CropPick({
  name,
  reason,
  span,
  chosen,
  onToggle,
}: {
  readonly name: string;
  readonly reason: string;
  readonly span: SeasonSpan | null;
  readonly chosen: boolean;
  readonly onToggle: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <Pressable
      accessibilityLabel={`${name}. ${reason}`}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: chosen }}
      onPress={onToggle}
      style={({ pressed }) => [
        styles.pick,
        chosen && styles.pickChosen,
        pressed && styles.pickPressed,
      ]}
    >
      <View style={styles.pickHead}>
        <Text style={styles.pickName}>{name}</Text>
        {chosen ? (
          <CheckIcon color={color('text.primary', scheme)} size={PICK_MARK_SIZE} />
        ) : (
          <View style={styles.pickBox} />
        )}
      </View>
      {span === null ? null : <SeasonSpanBar span={span} />}
      <Text style={styles.pickWhy}>{reason}</Text>
    </Pressable>
  );
}

/**
 * A free-text field, which the product has exactly two of.
 *
 * `component-inputs.html` names both and draws them identically: "the name of a
 * garden space, and the name of a city if location is entered by hand". A 56dp
 * field with a 2dp outline, and no floating label, because a label that moves
 * is unreadable in glare.
 *
 * @param props.label - What it is asking for, which is always its name for a
 *        screen reader and is drawn above it unless the screen has already
 *        asked the same question in its own heading.
 * @param props.labelled - Whether to draw the label as well as announce it.
 * @param props.value - What has been typed.
 * @param props.onChange - What typing does.
 * @param props.onSubmit - What the keyboard's own go key does.
 * @param props.returnKeyType - What that key says, which is the act it runs.
 */
export function TextField({
  label,
  labelled = true,
  value,
  onChange,
  onSubmit,
  returnKeyType = 'search',
}: {
  readonly label: string;
  readonly labelled?: boolean;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly onSubmit: () => void;
  readonly returnKeyType?: 'search' | 'done';
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View>
      {labelled ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="words"
        autoCorrect={false}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        placeholderTextColor={color('text.muted', scheme)}
        returnKeyType={returnKeyType}
        style={styles.field}
        value={value}
      />
    </View>
  );
}
