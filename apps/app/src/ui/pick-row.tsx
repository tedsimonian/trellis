import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { textStyle, useScheme, useThemed } from '../theme';
import { CheckIcon, ChevronIcon } from './icons';
import { PICK_ROW_HEADING_INSET, PICK_ROW_INSET } from './pick-row-inset';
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
 * One component rather than five, because the card draws one box and varies
 * only what stands in it:
 *
 *   a name over a sentence, with a chevron, which leads somewhere;
 *   a name with its current answer and a chevron, which opens the answers;
 *   a name alone with its current answer on the right, which changes on a press;
 *   a name over a sentence with nothing on the right, which states a fact;
 *   a name alone in a list of answers, with a tick on the one that stands.
 *
 * The second is the settings row every other product draws, and it arrived on
 * 6 September 2026: a row could carry an answer or a chevron and never both, so
 * a value a gardener reads far more often than they change had to be either
 * unreadable without a press or unchangeable without one. The captain's
 * playtest asked for fewer presses on this surface, and this box is what pays
 * for them: the answer is on the row and the answers are one press behind it.
 *
 * The fifth is the same box in `scenario-late-completion.html`'s day picker,
 * which `screens-daily-message.html` takes for its list of hours and describes
 * as "the day picker's drawing, unchanged": `bg.sunken` under the row that
 * stands and a 24dp tick at the far end. That card also rules out the other
 * reading of the same list, which is a control per answer: "fourteen 56dp boxes
 * each carrying a 2dp boundary... reads as fourteen decisions rather than as one
 * list". A choice control is for answers a gardener weighs against each other,
 * and a list is for targets a gardener finds.
 *
 * The fourth is not a shape of its own but the first without its destination,
 * and it is the honest form of a row the product cannot yet lead anywhere from.
 * The rule is the one `CountedLine` already holds in `controls.tsx`: a target
 * that answers nothing is worse than a line that simply states it. So a row
 * with no handler is a `View` rather than a `Pressable`: it cannot be focused,
 * cannot be pressed, and says nothing to a screen reader about being a button.
 *
 * **The chevron follows the handler and never a flag**, which is the rule that
 * kept a promise of a destination from being made by a row that had none. There
 * are two handlers rather than one now, and which one a row carries is what says
 * whether there is anywhere to go: `onOpen` is a screen or a sheet behind the
 * row and draws the chevron, and `onPress` is a press that is itself the whole
 * change and draws none. A row carries one of them or neither, never both, and
 * a mark still cannot be asked for without the handler that answers it. That
 * last sentence is a union rather than a convention: `PickRowAct` below is what
 * refuses the pair, because a row given both would silently lose its press.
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

/** Everything a row carries besides the handler that says what a press means. */
export interface PickRowFields {
  /** The name of the thing, which is the row's own heading. */
  readonly label: string;
  /** What it is, under the name. Absent on a row whose answer stands on the right. */
  readonly caption?: string;
  /** The current answer, in words, at the far end of the row. */
  readonly value?: string;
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
 * Which handler a row carries, and the compiler's own reading of "one of them
 * or neither, never both".
 *
 * It is a union rather than two optional props beside each other because the
 * component cannot honour both: `act` takes `onOpen` where a row has one, so a
 * row written with the pair would draw the chevron, open the destination, and
 * drop the press-in-place handler with nothing anywhere erroring. Two optionals
 * make that a convention somebody has to keep, and this makes it a shape the
 * compiler holds up.
 */
export type PickRowAct =
  | {
      /**
       * What pressing it does, where the press is itself the whole change.
       *
       * A row carrying this draws no chevron, because there is nowhere to go:
       * the answer moves on the row the gardener pressed. Absent on a row that
       * states a fact and leads nowhere.
       */
      readonly onPress?: () => void;
      readonly onOpen?: undefined;
    }
  | {
      /**
       * What pressing it opens, where there is a screen or a sheet behind the
       * row.
       *
       * A row carrying this draws the chevron. It is a second handler rather
       * than a flag beside the first so that the promise and the thing that
       * answers it cannot be separated: a chevron cannot be asked for without a
       * destination, and a destination cannot be given without the chevron that
       * says so.
       */
      readonly onOpen: () => void;
      readonly onPress?: undefined;
    };

/** One row of a settings list. */
export type PickRowProps = PickRowFields & PickRowAct;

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
 * The one mark at the far end of a row, and which of the two it is.
 *
 * A tick where the row is one of a list of answers, and otherwise a chevron
 * where the row opens something. One component rather than two, because which
 * mark a row carries is one decision and two components asking half of it each
 * is two places for them to come to disagree.
 *
 * The tick is drawn in `text.primary`, which is what `.pickrow .tick` sets, and
 * the chevron in `text.muted`. Neither is a hue: chrome carries none in this
 * system, and an hour is not a status.
 *
 * @param props.selected - Whether this is the answer that stands, on a row that
 *        is one of a list of answers, and absent on every other row.
 * @param props.leads - Whether there is a screen or a sheet behind the row.
 */
function RowMark({
  selected,
  leads,
}: {
  readonly selected: boolean | undefined;
  readonly leads: boolean;
}): React.JSX.Element | null {
  const scheme = useScheme();
  if (selected !== undefined) {
    return selected ? <CheckIcon color={color('text.primary', scheme)} size={TICK_SIZE} /> : null;
  }
  return leads ? <ChevronIcon color={color('text.muted', scheme)} size={CHEVRON_SIZE} /> : null;
}

/**
 * One row of a settings list, in whichever of its five shapes the caller asked
 * for.
 *
 * @param props - The row. See `PickRowProps`.
 */
export function PickRow(props: PickRowProps): React.JSX.Element {
  const { label, caption, value, onPress, onOpen, hint, divided = false, selected } = props;
  const styles = useThemed(THEMES);
  // One handler underneath, whichever of the two the caller gave: they differ in
  // what the press means rather than in what it does, and only the mark reads
  // the difference.
  const act = onOpen ?? onPress;

  const content = (
    <>
      <View style={styles.body}>
        <Text style={styles.label}>{label}</Text>
        {caption === undefined ? null : <Text style={styles.caption}>{caption}</Text>}
      </View>
      {value === undefined ? null : <Text style={styles.value}>{value}</Text>}
      <RowMark leads={onOpen !== undefined} selected={selected} />
    </>
  );

  const box = [styles.row, divided && styles.rowDivided, selected === true && styles.rowSelected];

  if (act === undefined) {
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
      onPress={act}
      style={({ pressed }) => [...box, pressed && styles.rowPressed]}
    >
      {content}
    </Pressable>
  );
}

/**
 * A heading and the rows it labels, or the rows on their own.
 *
 * The rows are given as data rather than as children so that the group decides
 * the hairlines itself. `.pickrow + .pickrow` is a rule about position, and a
 * caller passing a `divided` flag by hand is a rule about position that somebody
 * has to remember: adding a row to the head of a group would leave two rows
 * undivided and one divided that should not be.
 *
 * **A group may have no heading, and that arrived on 6 September 2026.** The
 * screen behind the account row opens on the rows that name the account, under
 * a bar already titled `Account`, so a heading over them would be the screen
 * saying its own name twice and the captain's playtest of 5 September asked
 * for the opposite. The word is left out rather than replaced, because a
 * heading is what tells one group from the next and the first group has
 * nothing above it to be told apart from. It is a departure from
 * `component-surfaces.html`, which heads every group it draws, and it is staged
 * in `docs/design-requests/2026-09-06-settings-that-read-like-settings.md`.
 *
 * @param props.label - The heading, which the system draws as an uppercase
 *        kicker, or absent where the group is the first thing under a bar that
 *        has already named it.
 * @param props.rows - The rows, in the order they are drawn.
 */
export function PickGroup({
  label,
  rows,
}: {
  readonly label?: string;
  readonly rows: readonly PickRowProps[];
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.group}>
      {label === undefined ? null : <Text style={styles.groupLabel}>{label}</Text>}
      {rows.map((row, index) => (
        // Keyed on the name, which is the row's own identity: no two rows of one
        // group are called the same thing, and an index would key them by
        // position in a list that can gain a row at its head.
        <PickRow key={row.label} {...row} divided={index > 0} />
      ))}
    </View>
  );
}
