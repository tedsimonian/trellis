import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import type { SeasonSpan } from '../onboarding/span';
import { textStyle, useScheme, useThemed } from '../theme';
import { BACK } from '../onboarding/copy';
import { CheckIcon } from './icons';
import { Pressable } from './pressable';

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
 * How tall the progress track is, and how round, in dp.
 *
 * `.steps .track` is `height: 6px; border-radius: 3px`. Six is between the
 * spacing scale's 4 and 8 and three is between the radius scale's nothing and
 * six, so both are the card's own numbers rather than a step the system did not
 * draw. The day pip beside them on the season screen is 4, which is the same
 * family of hairline-thin horizontal marks.
 */
const TRACK_HEIGHT = 6;
const TRACK_RADIUS = 3;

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
const BEARING_PLACES = {
  east: { cx: 60, cy: 86 },
  south: { cx: 150, cy: 42 },
  west: { cx: 240, cy: 86 },
} as const;

/**
 * How a bearing is drawn, chosen and not.
 *
 * The chosen one is the prototype's `r="24"`, `font-size="19"` and a baseline
 * eight below the middle; the other two are `r="19"`, `font-size="17"` and six.
 * One table rather than three, because the three numbers move together and a
 * bearing that took its radius from one state and its letter from the other
 * would be a drawing nobody drew.
 */
const BEARING_LOOK = {
  chosen: { radius: 24, font: 19, baseline: 8 },
  rest: { radius: 19, font: 17, baseline: 6 },
} as const;

/** How thick the arc and an unchosen bearing are drawn, in dp. */
const COMPASS_STROKE = 3;

/**
 * The tick and the empty box on a shortlist row, in dp.
 *
 * `.pick .tk` and `.pick .box` are both 22 square, which is off the icon scale
 * and is the size that makes the two states the same size. A tick that grew the
 * row when it appeared would move every row under it.
 */
const PICK_MARK_SIZE = 22;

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

/** How tall a crop's season bar is, in dp. The window bar's own track height. */
const SPAN_HEIGHT = tokens.layout.dayPipHeight;

/** A share of one, as the percentage a flex width takes. */
const AS_PERCENT = 100;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The bar with nothing in it but the way out. The prototype's `.appbar`
    // with a single icon button, which is the one place in this product an icon
    // stands without a word: back is one of the three the icon rule allows.
    bar: {
      alignItems: 'flex-start',
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    backButton: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      minWidth: tokens.touch.min,
    },
    backPressed: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
    },
    body: {
      ...textStyle('bodyLarge'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
    // The card: a raised surface, hairline all round. `.card` in the system.
    card: {
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      padding: tokens.space.md,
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
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    cardHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    compass: {
      alignSelf: 'stretch',
      marginTop: tokens.space.md,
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
    fieldLabel: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
      marginBottom: tokens.space['2xs'],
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
    pickWhy: {
      ...textStyle('counted'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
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
    // How much of the season this crop takes, drawn where it takes it.
    span: {
      backgroundColor: color('status.growth.base', scheme),
      borderRadius: TRACK_RADIUS,
      height: SPAN_HEIGHT,
    },
    spanTrack: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: TRACK_RADIUS,
      flexDirection: 'row',
      height: SPAN_HEIGHT,
      marginTop: tokens.space['2xs'],
      overflow: 'hidden',
    },
    title: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
      marginTop: tokens.space.sm,
    },
    track: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: TRACK_RADIUS,
      flexGrow: 1,
      height: TRACK_HEIGHT,
      overflow: 'hidden',
    },
    trackFill: {
      backgroundColor: color('text.primary', scheme),
      borderRadius: TRACK_RADIUS,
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
  const insets = useSafeAreaInsets();
  // The card's 16dp under the control, above whatever the phone reserves for its
  // own navigation. Worked out here rather than inside the style, because a size
  // written as arithmetic inside one lands on the scale by accident.
  const footPadding = insets.bottom + tokens.space.md;
  return (
    <View style={styles.page}>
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

/** A screen's question, and the line under it. */
export function Question({
  title,
  body = null,
}: {
  readonly title: string;
  readonly body?: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <Text style={styles.title}>{title}</Text>
      {body === null ? null : <Text style={styles.body}>{body}</Text>}
    </>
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

/**
 * The card: a heading, a line under it, and whatever it is asked to hold.
 *
 * The rule is what the card is about rather than decoration. Growth is a fact
 * about the season, late is a crop that runs past the end of one, and no rule
 * at all is a crop that simply was not picked, which is the system's own
 * three-way division on the plant list.
 *
 * @param props.heading - What it is, in as few words as it takes.
 * @param props.body - What that means, in the gardener's own terms.
 * @param props.rule - The status the rule carries, or null for a plain card.
 * @param props.children - Anything under the line, such as the one control a
 *        struggling crop offers.
 */
export function Card({
  heading,
  body,
  rule = null,
  children = null,
}: {
  readonly heading: string;
  readonly body: string;
  readonly rule?: CardRule | null;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const ruled = rule === 'growth' ? styles.cardGrowth : rule === 'late' ? styles.cardLate : null;
  return (
    <View style={[styles.card, ruled]}>
      <Text style={styles.cardHeading}>{heading}</Text>
      <Text style={styles.cardBody}>{body}</Text>
      {children}
    </View>
  );
}

/** Which way the space faces, on the arc the prototype draws. */
export type Bearing = keyof typeof BEARING_PLACES;

/**
 * The compass: three bearings on an arc, one of them chosen.
 *
 * Each bearing is its own target rather than the whole drawing being one, so a
 * screen reader reads three answers and a finger hits the one it is over. The
 * letter inside is not the accessible name: the name is the word, which is what
 * the icon rule requires of a glyph that stands alone.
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
        height={COMPASS_BOX.height}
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
          <BearingMark
            bearing={bearing}
            chosen={bearing === chosen}
            key={bearing}
            letter={letterOf(bearing)}
            name={nameOf(bearing)}
            onChoose={onChoose}
          />
        ))}
      </Svg>
    </View>
  );
}

/** One bearing on the arc, chosen or not. */
function BearingMark({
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
  const scheme = useScheme();
  const place = BEARING_PLACES[bearing];
  const look = chosen ? BEARING_LOOK.chosen : BEARING_LOOK.rest;
  const paint = bearingPaint(chosen, scheme);
  const press = {
    accessibilityLabel: name,
    accessibilityRole: 'button' as const,
    accessibilityState: { selected: chosen },
    onPress: () => {
      onChoose(bearing);
    },
  };
  return (
    <>
      <Circle
        {...place}
        {...press}
        fill={paint.fill}
        r={look.radius}
        stroke={paint.stroke}
        strokeWidth={COMPASS_STROKE}
      />
      <SvgText
        {...press}
        fill={paint.ink}
        fontSize={look.font}
        fontWeight="700"
        textAnchor="middle"
        transform={[{ translateX: place.cx }, { translateY: place.cy + look.baseline }]}
      >
        {letter}
      </SvgText>
    </>
  );
}

/**
 * The three colours a bearing is drawn in, chosen and not.
 *
 * The chosen one is filled and its letter reads on that fill; the other two are
 * outlined with nothing behind them, which is the prototype's own `fill="none"`
 * and the outline colour the action tokens name.
 *
 * @param chosen - Whether this is the bearing the gardener picked.
 * @param scheme - Which palette is being drawn.
 * @returns The fill, the stroke and the letter's own colour.
 */
function bearingPaint(
  chosen: boolean,
  scheme: ColorScheme,
): { readonly fill: string; readonly stroke: string; readonly ink: string } {
  return chosen
    ? {
        fill: color('action.primaryFill', scheme),
        stroke: 'none',
        ink: color('action.primaryLabel', scheme),
      }
    : {
        fill: 'none',
        stroke: color('action.outline', scheme),
        ink: color('text.secondary', scheme),
      };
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
 * The one free-text field in the flow, which is the town somebody types.
 *
 * @param props.label - What it is asking for.
 * @param props.value - What has been typed.
 * @param props.onChange - What typing does.
 * @param props.onSubmit - What the keyboard's own go key does.
 */
export function TownField({
  label,
  value,
  onChange,
  onSubmit,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (next: string) => void;
  readonly onSubmit: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize="words"
        autoCorrect={false}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        placeholderTextColor={color('text.muted', scheme)}
        returnKeyType="search"
        style={styles.field}
        value={value}
      />
    </View>
  );
}
