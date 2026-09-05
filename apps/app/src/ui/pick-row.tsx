import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';
import { CheckIcon, ChevronIcon } from './icons';
import { Pressable } from './pressable';

/**
 * The row a list of settings is built out of, and the group it stands in.
 *
 * `.pickrow` in `ds-shared.css`, which the You screen is nothing but a stack of.
 * The card's rule for the whole surface is values, not switches: every row
 * states its current answer in words, so the screen can be read and understood
 * without opening anything. That is why nothing here is a toggle, and why the
 * answer is text rather than a control.
 *
 * One component rather than three, because the card draws one box and varies
 * only what stands in it:
 *
 *   a name over a sentence, with a chevron, which leads somewhere;
 *   a name alone with its current answer on the right, which changes on a press;
 *   a name over a sentence with nothing on the right, which states a fact;
 *   a name alone in a list of answers, with a tick on the one that stands.
 *
 * The fourth is the same box in `scenario-late-completion.html`'s day picker,
 * which `screens-daily-message.html` takes for its list of hours and describes
 * as "the day picker's drawing, unchanged": `bg.sunken` under the row that
 * stands and a 24dp tick at the far end. That card also rules out the other
 * reading of the same list, which is a control per answer: "fourteen 56dp boxes
 * each carrying a 2dp boundary... reads as fourteen decisions rather than as one
 * list". A choice control is for answers a gardener weighs against each other,
 * and a list is for targets a gardener finds.
 *
 * The third is not a fourth shape but the first without its destination, and it
 * is the honest form of a row the product cannot yet lead anywhere from. The
 * rule is the one `CountedLine` already holds in `controls.tsx`: a target that
 * answers nothing is worse than a line that simply states it. So the chevron is
 * drawn from `onPress` rather than from a prop, and a row with no handler is a
 * `View` rather than a `Pressable`: it cannot be focused, cannot be pressed, and
 * says nothing to a screen reader about being a button.
 */

/**
 * The corner a row takes once it is not the first of its group, in dp.
 *
 * `.pickrow + .pickrow` sets `border-radius: 0` in the same rule as the
 * hairline: one selector, both declarations, so a group reads as one stacked
 * block with a rounded head rather than as a column of separate cards. Zero is
 * the absence of a radius rather than a size, which is why it is on no scale.
 */
export const SQUARED_CORNER = 0;

/**
 * How far a row's own words stand from the edge of the list, in dp.
 *
 * `.pickrow` in `ds-shared.css` states `padding: 8px 12px`, and 12 is what this
 * drew until 5 September 2026. The captain played a screen that stands a row of
 * this kind in one column with choice controls that day and read the row as out
 * of line with them, which the pictures agree with: `.btn-choice` is
 * `padding: 12px 16px` inside a `border: 2px`, so a choice starts its label 18
 * from the edge of the column and a row started its name 12 from the same edge,
 * and the six dp is visible down a column of settings.
 *
 * A row draws no boundary, so it pays the boundary's width itself: `space.md`
 * is the inset a bounded control keeps and `border.meaningful` is the boundary a
 * row does not have. That is the captain's own reading of the cause said as
 * arithmetic, and it is derived from the two figures the cards already publish
 * rather than chosen to match a picture.
 *
 * The departure is staged in
 * `docs/design-requests/2026-09-05-a-row-in-line-with-the-controls-beside-it.md`.
 */
export const PICK_ROW_INSET = tokens.space.md + tokens.border.meaningful;

/**
 * How far the heading over a group of rows stands from the same edge, in dp.
 *
 * The card draws the heading a little left of the names it labels, so it reads
 * as a division of the list rather than as the first row of it, and it draws
 * that step as four. Four is `space.2xs`, and the step is what the card states
 * rather than the two insets, so it is taken off the row's own figure and the
 * two move together.
 */
export const PICK_ROW_HEADING_INSET = PICK_ROW_INSET - tokens.space['2xs'];

/**
 * How big the chevron at the end of a row is, in dp.
 *
 * The card draws 18. The icon scale's smallest step is 20 and there is nothing
 * below it, so the step is taken rather than the card's own figure: two dp on a
 * mark this quiet is inside the drift a hand-lifted stylesheet carries, and the
 * scale is the thing the system actually declares.
 */
const CHEVRON_SIZE = tokens.icon.size.sm;

/**
 * How big the tick on the answer that stands is, in dp.
 *
 * `.pickrow .tick` is 24 by 24, which is the icon scale's own `md` step, and
 * `screens-daily-message.html` names the figure again in prose. It is larger
 * than the chevron beside it on purpose: a chevron says a row leads somewhere
 * and a tick says this is the answer, and only one of the two is what the
 * gardener came to the list to read.
 */
const TICK_SIZE = tokens.icon.size.md;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The name and its sentence, which take whatever width is left once the
    // answer or the chevron beside them has had its own.
    body: {
      flexGrow: 1,
      flexShrink: 1,
    },
    caption: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // A group of rows under one heading. No gap, because the rows are flush and
    // the hairline between them is what divides them.
    group: {
      alignSelf: 'stretch',
    },
    // The heading over a group: `labelSmall`, which is uppercase by definition,
    // in the quiet ink. `component-surfaces.html` draws all three of the You
    // tab's own headings at 12 over 15 at weight 700 and 0.9 tracking, which is
    // that step exactly, and `screens-daily-message.html` names the step in
    // prose: "the smallest supporting words, never the sentence a surface exists
    // to say". It was `label`, one step up, until 2026-08-18.
    //
    // Inset less than the rows are, which is the card's own drawing. See
    // `PICK_ROW_HEADING_INSET`, which is where that step is derived and kept.
    groupLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingBottom: tokens.space['2xs'],
      paddingHorizontal: PICK_ROW_HEADING_INSET,
    },
    label: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    // One row. The control height rather than the 48dp floor every target has to
    // clear, because the card draws it at 56 and that clears the floor as well.
    row: {
      alignItems: 'center',
      borderRadius: tokens.radius.sm,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingHorizontal: PICK_ROW_INSET,
      paddingVertical: tokens.space.xs,
    },
    // The hairline between two rows of the same group, and only between them,
    // which is why it sits on the second row rather than on every row.
    rowDivided: {
      borderRadius: SQUARED_CORNER,
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
    },
    // Pressed is a step along the ink ramp rather than a change of opacity,
    // which would drop the row's contrast at the moment it is being read.
    rowPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // The row whose answer stands. The same one step along the paper ramp a
    // press takes, which is deliberate on both sides: `screens-daily-message`
    // measures `bg.sunken` against `bg.canvas` at 1.11 in light and 1.06 in
    // dark, so it "is a reinforcement a reader sees when they are looking at the
    // list and it carries nothing on its own". The tick is what marks the
    // answer, and neither may be dropped: without the fill the tick has no row
    // to sit in.
    rowSelected: {
      backgroundColor: color('bg.sunken', scheme),
    },
    // The current answer, at the far end of the row. It never shrinks: the name
    // beside it wraps first, because the answer is the half a gardener came to
    // this screen to read.
    value: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexShrink: 0,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/** One row of a settings list. */
export interface PickRowProps {
  /** The name of the thing, which is the row's own heading. */
  readonly label: string;
  /** What it is, under the name. Absent on a row whose answer stands on the right. */
  readonly caption?: string;
  /** The current answer, in words, at the far end of the row. */
  readonly value?: string;
  /** What pressing it does. Absent on a row that leads nowhere and states a fact. */
  readonly onPress?: () => void;
  /** What a press will do, for a screen reader. */
  readonly hint?: string;
  /** Whether a hairline separates it from the row above. `PickGroup` decides this. */
  readonly divided?: boolean;
  /**
   * Whether this is the answer that stands, on a row that is one of a list of
   * answers. Absent on every other row, which is what tells a list of answers
   * from a list of destinations: a row that could stand and does not is still a
   * row in that list, and a row that is not in one has no mark at all.
   */
  readonly selected?: boolean;
}

/**
 * What a screen reader says in place of the row.
 *
 * The name first and then whatever the row shows beside it, in the order a
 * sighted reader takes them in. Written out rather than left to React Native's
 * own composition, so a row that gains a chevron does not gain a word.
 *
 * @param row - The row.
 * @returns The row, as one phrase.
 */
function accessibleName({ label, value, caption }: PickRowProps): string {
  return [label, value, caption].filter((part) => part !== undefined).join(', ');
}

/**
 * The tick on the answer that stands, in a list of answers.
 *
 * Drawn in `text.primary`, which is what `.pickrow .tick` sets. Never a hue:
 * chrome carries none in this system, and an hour is not a status.
 *
 * @param props.selected - Whether this is the answer that stands.
 */
function StandingMark({ selected }: { readonly selected: boolean }): React.JSX.Element | null {
  const scheme = useScheme();
  return selected ? <CheckIcon color={color('text.primary', scheme)} size={TICK_SIZE} /> : null;
}

/**
 * The chevron on a row that leads somewhere.
 *
 * @param props.leads - Whether there is a screen behind the row.
 */
function DestinationMark({ leads }: { readonly leads: boolean }): React.JSX.Element | null {
  const scheme = useScheme();
  return leads ? <ChevronIcon color={color('text.muted', scheme)} size={CHEVRON_SIZE} /> : null;
}

/**
 * One row of a settings list, in whichever of its three shapes the caller asked
 * for.
 *
 * @param props - The row. See `PickRowProps`.
 */
export function PickRow(props: PickRowProps): React.JSX.Element {
  const { label, caption, value, onPress, hint, divided = false, selected } = props;
  const styles = useThemed(THEMES);

  const content = (
    <>
      <View style={styles.body}>
        <Text style={styles.label}>{label}</Text>
        {caption === undefined ? null : <Text style={styles.caption}>{caption}</Text>}
      </View>
      {value === undefined ? null : <Text style={styles.value}>{value}</Text>}
      {/* One mark at the far end, and which one is what the row is: a tick where
          the row is one of a list of answers, and otherwise a chevron, which
          follows the destination and never the shape. A row whose answer is on
          the right has nowhere to go, and a row with no handler carries none. */}
      {selected === undefined ? (
        <DestinationMark leads={value === undefined && onPress !== undefined} />
      ) : (
        <StandingMark selected={selected} />
      )}
    </>
  );

  const box = [styles.row, divided && styles.rowDivided, selected === true && styles.rowSelected];

  if (onPress === undefined) {
    return <View style={box}>{content}</View>;
  }

  return (
    <Pressable
      accessibilityHint={hint}
      accessibilityLabel={accessibleName(props)}
      accessibilityRole="button"
      // Announced as well as drawn, which `screens-daily-message.html` asks for
      // by name: "so the answer that stands is announced and not only seen".
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [...box, pressed && styles.rowPressed]}
    >
      {content}
    </Pressable>
  );
}

/**
 * A heading and the rows it labels.
 *
 * The rows are given as data rather than as children so that the group decides
 * the hairlines itself. `.pickrow + .pickrow` is a rule about position, and a
 * caller passing a `divided` flag by hand is a rule about position that somebody
 * has to remember: adding a row to the head of a group would leave two rows
 * undivided and one divided that should not be.
 *
 * @param props.label - The heading, which the system draws as an uppercase kicker.
 * @param props.rows - The rows, in the order they are drawn.
 */
export function PickGroup({
  label,
  rows,
}: {
  readonly label: string;
  readonly rows: readonly PickRowProps[];
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.group}>
      <Text style={styles.groupLabel}>{label}</Text>
      {rows.map((row, index) => (
        // Keyed on the name, which is the row's own identity: no two rows of one
        // group are called the same thing, and an index would key them by
        // position in a list that can gain a row at its head.
        <PickRow key={row.label} {...row} divided={index > 0} />
      ))}
    </View>
  );
}
