import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  addPlantLabel,
  removePlantLabel,
  SPAN_FILL_LEGEND,
  SPAN_TRACK_LEGEND,
} from '../onboarding/copy';
import type { SeasonSpan } from '../onboarding/span';
import { textStyle, useScheme, useThemed } from '../theme';
import { elevation } from './elevation';
import { useBottomInset, useFootPadding } from './screen-edges';
import { BACK } from '../day/copy';
import { BACK_TARGET_INSET } from './app-bar';
import { ContentBlock } from './block';
import { ChoiceButton } from './controls';
import { MinusIcon, PlusIcon } from './icons';
import { KeyboardClear } from './keyboard-clear';
import { Pressable } from './pressable';
import { StandingFailure } from './statements';
import { WINDOW_BAR_TRACK_HEIGHT } from './window-bar';
import { PROSE_MEASURE } from './prose';

/**
 * The frame every onboarding screen is drawn in, and the pieces only this flow
 * uses.
 *
 * The frame is the prototype's, and it is the same three bands on every state
 * it draws: a bar carrying nothing but the way back, a progress track with the
 * count beside it, and then a stage that scrolls over a foot that does not. The
 * stage centres its content while it fits, which is what puts one question in
 * the middle of a tall phone and lets a long one scroll on a short one.
 *
 * **The compass was one of those pieces until the captain's playtest of
 * 5 September 2026**, and it went with the question it was the answer to: which
 * way the bed faces is no longer asked, so the ring, its four bearings, the
 * overlay of controls over them and the share arithmetic that placed each one
 * are all gone from here.
 * `docs/design-requests/2026-09-05-onboarding-cut-to-the-bone.md` stages that,
 * because `scenario-onboarding.html` still draws the drawing.
 *
 * **Those three bands stand inside `ui/keyboard-clear.tsx`**, because three of
 * the flow's own screens hold a field with the Next pinned under it, and an
 * edge-to-edge window is never resized for the keyboard. It wraps the block
 * rather than replacing the page, which is the one thing about the placement
 * worth knowing: the page owes the phone its own strip where no control is
 * pinned, and `KeyboardAvoidingView` composes its lift after the style it is
 * given, so a column carrying that strip would have it wiped to nought while
 * the keyboard was down. Inside it the lift is still exactly the overlap,
 * because the column's own bottom edge is where the content really stops.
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
 * The glyph inside the one control a shortlist row carries, in dp.
 *
 * `foundations-iconography.html` names this case in full and calls `icon.size.sm`
 * a floor rather than a size to be judged against the words beside it, so the
 * plus and the minus are drawn at that step and never smaller.
 */
const PICK_CONTROL_GLYPH = tokens.icon.size.sm;

/**
 * How far past its own ink that control is pressable, in dp.
 *
 * `foundations-space-shape.html` states the rule this spends: "48 is the
 * pressable area, not the drawn control". The control is drawn at the size the
 * tick and the empty box were drawn at, so ticking a row can never move the rows
 * under it, and the difference up to `tokens.touch.min` is spent as reach on
 * every side rather than by growing the control.
 */
const PICK_CONTROL_REACH = (tokens.touch.min - PICK_MARK_SIZE) / 2;

/**
 * How tall a crop's season bar is, in dp.
 *
 * It is the window bar, drawn on a shortlist row rather than on a task: the
 * design system states one `.window .track` and the task detail view already
 * draws it. This had said the same sentence and named the day progress pip's
 * height, which is 4, so the season a crop takes was a hairline rather than the
 * capsule every card draws.
 */
const SPAN_HEIGHT = WINDOW_BAR_TRACK_HEIGHT;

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
    // The same card once the gardener has already added the crop, which the
    // captain asked for on 11 September 2026: "we can just grey it out and show
    // a watermark saying already added". The card is kept in the list rather
    // than filtered out of it, so the grey is what tells the gardener they have
    // it without taking it off the screen they are reading.
    //
    // It is the sunken ground rather than a new colour or an opacity: that role
    // is what the system already uses for a surface that has been spent, and it
    // is what a boundary control steps to when it is pressed. The shadow comes
    // off with it, because a card cannot be sunken and raised at once.
    cardTaken: {
      ...elevation('flat'),
      backgroundColor: color('bg.sunken', scheme),
    },
    // The rule down its leading edge, which `.card.ruled` draws at the heavy
    // border step and colours by what the card is carrying: growth for a fact
    // about the season, due for a crop this garden can grow and will have to
    // work at, late for a crop that runs past the end of one.
    cardGrowth: {
      borderLeftColor: color('status.growth.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardDue: {
      borderLeftColor: color('status.due.base', scheme),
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
    count: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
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
    // pointing at nothing, and it makes one step of six 94.5dp of travel.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // The column a keyboard is answered on, which fills whatever the page's own
    // strip leaves. It is inside that strip rather than around it, because
    // `KeyboardAvoidingView` composes its lift after the style it is given and
    // so would spend a bottom padding the page owes the phone; see
    // `./keyboard-clear`.
    column: {
      flex: 1,
    },
    // One shortlist row: the name and its control, the labelled season bar, and
    // the conditions the caller hands it.
    pick: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      marginBottom: tokens.space.xs,
      padding: tokens.space.sm,
    },
    // The one control on a row, and the only thing on it that can remove a crop.
    // The captain's own reason is why the row around it is not a control at all:
    // "Do not make the whole list item clickable to remove as that is bad ux and
    // the user might accidently remove something they didn't want."
    //
    // It stands in the slot the tick and the empty box used to share and at the
    // size they shared, so the row's geometry is unchanged and a row whose
    // answer changes does not move the rows under it.
    pickChoose: {
      alignItems: 'center',
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.xs,
      borderWidth: tokens.border.hairline,
      height: PICK_MARK_SIZE,
      justifyContent: 'center',
      width: PICK_MARK_SIZE,
    },
    pickChoosePressed: {
      backgroundColor: color('bg.sunken', scheme),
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
    // How much room the container has for this crop, under the name and over
    // the season bar. `labelSmall` because its own published `usage` names "a
    // note on a crop row", and because the outdoor floor puts 12 out of reach of
    // anything but capitals, which this step is.
    pickRoom: {
      ...textStyle('labelSmall'),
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
    // What the bar measures, said in words under it. The window bar's own
    // two-ended legend row read across, because `SPAN_HEIGHT` already borrows
    // that bar's track: pushed to the two ends with the floor between them, so a
    // long pair shrinks rather than colliding.
    spanLegend: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'space-between',
      marginTop: tokens.space['2xs'],
    },
    // Both ends take one step and one ink, so neither reads as the more
    // important half, and the ink is the bar's own status hue because the fill
    // and this row are two drawings of one fact.
    spanLegendEnd: {
      ...textStyle('legend'),
      color: color('status.growth.ink', scheme),
      flexShrink: 1,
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
 * What the column inside that page is called on the rendered tree.
 *
 * Named apart from the page because the two answer different questions: the page
 * is what keeps the phone's own strip, and this is what gives the keyboard its
 * room, and the whole reason they are two views is that one must not spend the
 * other's padding.
 */
export const ONBOARDING_COLUMN_ID = 'onboarding-column';

/**
 * The frame: the way back, the progress, the stage and the foot.
 *
 * @param props.progress - How far along, from nought to one, or null on a
 *        screen that is not one of the steps and so draws no track at all.
 * @param props.count - The words beside the track, or null on the same screen.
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
  readonly progress: number | null;
  readonly count: string | null;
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
      <KeyboardClear style={styles.column} testID={ONBOARDING_COLUMN_ID}>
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
          {/*
            A screen that asks nothing draws no track. Setting up promises seven
            steps and shows the count "because a progress bar with no number is a
            promise nobody made", so counting a screen that answers no question
            would break that promise in the other direction. See
            `scenario-what-is-fixed.html`.
          */}
          {count === null || progress === null ? null : (
            <StepBar count={count} progress={progress} />
          )}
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
      </KeyboardClear>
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
 * `margin: 8px 0 0`. `Question` applied the middle of those three to every title
 * it drew, so the eight screens with nothing above the question stood 12dp low;
 * measured by the comparison register on 2026-08-14 and settled by the design
 * system on 2026-08-15.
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
 *        gap over it follows. Nothing by default, which is what a screen whose
 *        title is the first thing in its block puts above it.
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
 * **Standing, because this card is the step.** Three steps return it as the
 * whole of what they draw, which are the place that was never found, the
 * narrowing with nothing to narrow, and the crop no curated record answers to,
 * so letting it go would put back the blank stage under a working progress bar
 * that it was written to end. It was the message card until 11 September 2026
 * and nothing failed: the action on it means the message never leaves on its
 * own, so only the swipe could reach it, and one finger across the screen took
 * the heading, the reason and the way out together.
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
    <StandingFailure heading={heading} sentence={sentence}>
      <ChoiceButton label={action} onPress={onAction} />
    </StandingFailure>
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

/**
 * Which rule a card carries down its leading edge, or none.
 *
 * `due` is the third of them and it is an extension to what the design system
 * publishes, staged in `docs/design-requests/2026-09-11-a-catalogue-of-every-plant.md`.
 * The catalogue of every plant there is colours a card by its status and there
 * are three statuses, so two rules could only draw the two ends of that and
 * would have to leave the middle one, which is the crop a gardener really can
 * grow here and will have to work at, reading as either a crop that fits or one
 * that cannot. The hue is `status.due`, which is what the system already says
 * about a thing that wants attention rather than a thing that has run out.
 */
export type CardRule = 'growth' | 'due' | 'late';

/** Which style each rule is drawn with, so the lookup is a table and not a chain. */
const RULE_STYLE: Readonly<Record<CardRule, 'cardGrowth' | 'cardDue' | 'cardLate'>> = {
  growth: 'cardGrowth',
  due: 'cardDue',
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
 * @param props.taken - Whether the gardener has already taken what the card
 *        offers, which greys the card out and leaves it where it was.
 * @param props.children - Anything under the line, such as the one control a
 *        struggling crop offers.
 */
export function Card({
  heading,
  body = null,
  rule = null,
  taken = false,
  children = null,
}: {
  readonly heading: string;
  readonly body?: string | null;
  readonly rule?: CardRule | null;
  readonly taken?: boolean;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View
      style={[
        styles.card,
        rule === null ? null : styles[RULE_STYLE[rule]],
        taken && styles.cardTaken,
      ]}
    >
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
 * Where a crop sits in the season, drawn on the season's own track and said in
 * words under it.
 *
 * **The bar is labelled rather than replaced with the figure it stood in for**,
 * which is the choice the captain's playtest of 11 September 2026 left open:
 * "the list item is hard to understand since we don't know at a glance what the
 * progress bar is for, make that more clear and easy to understand for absolute
 * beginners." `onboarding/span.ts` is why it is the bar that stays: the row's
 * whole argument is that every bar fits inside your season, and a bare count of
 * days cannot make that argument, because it leaves the gardener to do the
 * arithmetic against two frost dates they read one screen ago.
 *
 * The legend is the window bar's own row read across rather than a shape
 * invented here. `SPAN_HEIGHT` is `WINDOW_BAR_TRACK_HEIGHT`, so this bar already
 * borrows that bar's track, and it borrows the two-ended row under it along with
 * it: the leading end names the fill and the trailing end names the track.
 *
 * @param props.span - Where the crop sits, as two shares of the season.
 */
function SeasonSpanBar({ span }: { readonly span: SeasonSpan }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View>
      <View style={styles.spanTrack}>
        <View style={{ width: share(span.start) }} />
        <View style={[styles.span, { width: share(span.length) }]} />
      </View>
      <View style={styles.spanLegend}>
        <Text style={styles.spanLegendEnd}>{SPAN_FILL_LEGEND}</Text>
        <Text style={styles.spanLegendEnd}>{SPAN_TRACK_LEGEND}</Text>
      </View>
    </View>
  );
}

/**
 * One crop on a list a gardener chooses from: its name, its control, its season
 * and whatever the caller states about it.
 *
 * **The row is not a control and the control is not the row.** The captain
 * playtested this on 11 September 2026 and gave the reason: "Do not make the
 * whole list item clickable to remove as that is bad ux and the user might
 * accidently remove something they didn't want." So the row is a plain `View`,
 * and the one press on it is the small deliberate control at the head, which
 * adds the crop where it is not on the list and takes it off where it is. There
 * is deliberately nothing else the row does on a press: opening the plant from
 * here was considered and refused, because the catalogue one control away is
 * where a crop is read about and a second way in would be a second answer to
 * where that happens.
 *
 * **The description is gone and the conditions take its place**, which is the
 * other half of the same playtest. They arrive as `children` rather than being
 * drawn here, so the deterministic component the catalogue already draws is the
 * one component either surface reads: two drawings of one report would drift.
 *
 * **How much room the container has for the crop stands under the name**, which
 * is the last of the captain's asks of that day: "we need a way for them to add
 * it to a container, and know how many they can plant based on the container
 * restrictions and the plant guide." It arrives as a finished sentence rather
 * than a figure, because what a gardener has to be able to read is which fact
 * the number was counted from; `roomOnTheRowLine` in `garden/copy.ts` writes it
 * and `roomForPicks` in `garden/add-planting.ts` counts it. It is null on both
 * onboarding flows, where there is no container in hand to count against, and
 * null again on a row whose container will not hold the crop, which is
 * `capacityFor`'s own rule about its count: the arithmetic answers for a
 * container of any area, so a figure there would say how many of something fit
 * somewhere the product has just said the crop will not grow. The condition
 * marks this row already draws name that unmet gate, so the row says it without
 * borrowing a sentence.
 *
 * @param props.name - The crop, in the words a gardener uses.
 * @param props.span - Where it sits in the season, or null where the record cannot date it.
 * @param props.chosen - Whether the gardener has taken it.
 * @param props.onToggle - What the control does.
 * @param props.room - How much room the container has for it, or null where none is known.
 * @param props.children - What is stated about the crop, which is its conditions.
 */
export function CropPick({
  name,
  span,
  chosen,
  onToggle,
  room = null,
  children,
}: {
  readonly name: string;
  readonly span: SeasonSpan | null;
  readonly chosen: boolean;
  readonly onToggle: () => void;
  readonly room?: string | null;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View style={[styles.pick, chosen && styles.pickChosen]}>
      <View style={styles.pickHead}>
        <Text style={styles.pickName}>{name}</Text>
        <Pressable
          accessibilityLabel={chosen ? removePlantLabel(name) : addPlantLabel(name)}
          accessibilityRole="button"
          hitSlop={PICK_CONTROL_REACH}
          onPress={onToggle}
          style={({ pressed }) => [styles.pickChoose, pressed && styles.pickChoosePressed]}
        >
          {chosen ? (
            <MinusIcon color={color('text.primary', scheme)} size={PICK_CONTROL_GLYPH} />
          ) : (
            <PlusIcon color={color('text.primary', scheme)} size={PICK_CONTROL_GLYPH} />
          )}
        </Pressable>
      </View>
      {room === null ? null : <Text style={styles.pickRoom}>{room}</Text>}
      {span === null ? null : <SeasonSpanBar span={span} />}
      {children}
    </View>
  );
}
