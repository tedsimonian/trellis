import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';

import { dayOfMonth, longDate, shortWeekdayName } from '../day/calendar';
import { FROST_WORD } from '../day/copy';
import { markFreezing } from '../day/frost';
import { CHANGED_LABEL, FIRST_OF_THE_YEAR, TODAY_LABEL } from '../diary/copy';
import type { DiaryEntry, DiaryFailureEntry } from '../diary/book';
import { textStyle, useScheme, useThemed } from '../theme';
import { FrostMarkedText, FrostTag } from './frost';
import { LeafIcon } from './icons';
import { PROSE_MEASURE } from './prose';

/**
 * The four things the diary lane draws: a chapter, an entry, the mark for today,
 * and an entry in the product's second voice.
 *
 * The entry is a date in the margin, a line, one sentence and where it happened.
 * The place is the last and quietest of the four on purpose: it is a line under
 * the note and never the scope of the screen, because one book for the whole
 * garden is the decision this surface exists to hold.
 *
 * The system sets all three headings in its serif, because the diary narrates,
 * and the serif is bundled now: see `bundled-fonts.tsx`. All three take
 * `displaySmall`, read whole from the token document, whose stated use is the
 * diary itself: its month, its dates and an entry heading. Version 2.2.0 named
 * the three of them in that one line and brought the cards onto the step, so the
 * lane and the card now agree at 20.
 *
 * **The second voice is the failure entry**, and it is one entry drawn twice
 * rather than two components: the same date, the same margin, the same note, the
 * same place. What changes is the ink on the headline and a block under the note
 * naming the rule that changed, which is what the design system says makes the
 * surface a diary rather than a log. Everything else stays put so that two
 * entries a day apart still read as one lane.
 *
 * **The first-of-the-year badge sits over the headline**, in the growth ink,
 * and it is a mark on an ordinary entry rather than a variant of one. Both of
 * the two rows the prototype draws that this file does not are absent on
 * purpose: the weather line has no observation history behind it, and the photo
 * plate has nowhere to keep a photograph.
 */

/**
 * The leaf beside the first-of-the-year badge, in dp.
 *
 * The icon scale's floor, which is the captain's answer of 2026-08-11: there is
 * no step below 20, and an inline mark beside text is drawn at 20. The diary
 * entry card draws `.first svg` at 13px, and the rule outranks it, in the same
 * way the scale already outranks the season glyph's 19px.
 */
const BADGE_GLYPH_SIZE = tokens.icon.size.sm;

/**
 * The gap between the date margin and the note, in dp.
 *
 * `timeline-diary-entry.html` draws `.diary .de { gap: 16px }`, which is
 * `space.md`. The lane drew `space.sm` until 2026-08-12 and started every note
 * 4dp short of where the system puts it.
 *
 * Exported because the standing-in rows in `skeleton.tsx` have to start their
 * lines at the same place: a skeleton whose whole job is that nothing steps
 * sideways when the entries arrive cannot hold its own copy of this number.
 */
export const DIARY_ROW_GAP = tokens.space.md;

/**
 * The width of the date margin, in dp.
 *
 * `.diary .dt { flex: 0 0 32px }` on the same card, which is `space.xl`. With
 * the gap above it, an entry's note starts 48dp in. Exported for the skeleton,
 * for the reason the gap is.
 *
 * That 48 and the screen's own gutter make the 68dp spine gutter, which is the
 * same lane measured from the edge of the screen rather than from the edge of
 * the reading column. `screens-at-every-width.html` states it from that side
 * and `layout/width.test.ts` holds the two together, because the lane travels
 * with the block rather than staying at the panel edge: pinned to the screen at
 * 707dp it would leave the date 108dp of empty canvas from the entry it dates.
 */
export const DIARY_DATE_MARGIN_WIDTH = tokens.space.xl;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The chapter heading: a month, a rule across the rest of the line, and how
    // much of the month is in.
    chapter: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingTop: tokens.space.md,
    },
    chapterCount: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    chapterName: {
      ...textStyle('displaySmall'),
      color: color('text.primary', scheme),
    },
    chapterRule: {
      backgroundColor: color('border.hairline', scheme),
      flexGrow: 1,
      flexShrink: 1,
      height: tokens.border.hairline,
    },
    // The rule that changed, under the note of the entry that changed it. A
    // block quoted off a left rule in the late colour, which is the one place in
    // the lane anything is ruled: an entry is otherwise separated by a hairline
    // under it and nothing else.
    //
    // The rule is drawn at `border.heavy`, which is 4. That was an open
    // disagreement while the scale still carried a 3dp `border.strong`; version
    // 3.0.0 of the design system settled it by removing 3 and naming 4 as the
    // heavy weight, which is the weight for a line that carries state. This one
    // does.
    changed: {
      borderLeftColor: color('status.late.line', scheme),
      borderLeftWidth: tokens.border.heavy,
      marginTop: tokens.space.xs,
      paddingLeft: tokens.space.sm,
    },
    changedLabel: {
      ...textStyle('labelSmall'),
      color: color('status.late.ink', scheme),
    },
    changedRule: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    // The entry itself. A hairline under each one is what separates two days
    // without drawing a card around either.
    entry: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: DIARY_ROW_GAP,
      paddingVertical: tokens.space.sm,
    },
    entryBody: {
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
    },
    // The frost statusline, which sits under the note it belongs to and only on
    // an entry whose note states a figure below freezing.
    entryFrost: {
      alignSelf: 'flex-start',
      paddingTop: tokens.space['2xs'],
    },
    entryHeadline: {
      ...textStyle('displaySmall'),
      color: color('text.primary', scheme),
    },
    // The failure headline. The same step and the same serif as every other
    // headline in the lane, in the late ink. Nothing about a failure is drawn
    // larger: the colour is the whole of the difference, because a bigger
    // headline would rank the day the radishes did not come up above the day
    // they did.
    entryHeadlineFailed: {
      color: color('status.late.ink', scheme),
    },
    entryNote: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      paddingTop: tokens.space['2xs'],
    },
    // The first-of-the-year badge, over the headline it belongs to. Growth ink,
    // which is the scarcest colour in the palette and is spent here because this
    // is the one thing in the lane that is about a plant growing.
    first: {
      alignItems: 'center',
      alignSelf: 'flex-start',
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      paddingBottom: tokens.space['2xs'],
    },
    firstLabel: {
      ...textStyle('labelSmall'),
      color: color('status.growth.ink', scheme),
    },
    // The date margin. A fixed width so every line in the lane starts at the
    // same place, which is what makes the book scannable by date.
    margin: {
      alignItems: 'flex-end',
      width: DIARY_DATE_MARGIN_WIDTH,
    },
    marginDay: {
      ...textStyle('displaySmall'),
      color: color('text.primary', scheme),
    },
    // The lane's small uppercase text is the smaller of the two label steps.
    // The system draws the weekday, the place and the chapter count at 12,
    // which is `labelSmall` and is also the type floor; `label` is a kicker
    // step and nothing in this lane is a kicker.
    marginWeekday: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    place: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      paddingTop: tokens.space['2xs'],
    },
    // The mark for today: heavier than a chapter rule, because it is the line
    // between what happened and the day the gardener is standing in.
    today: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingTop: tokens.space.lg,
    },
    todayDate: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    todayLabel: {
      ...textStyle('label'),
      color: color('text.primary', scheme),
    },
    todayRule: {
      backgroundColor: color('text.primary', scheme),
      flexGrow: 1,
      flexShrink: 1,
      height: tokens.border.meaningful,
    },
    // What the book says where there is nothing to draw. A statement, never an
    // apology and never an illustration.
    quiet: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.muted', scheme),
      paddingTop: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * A month of the book.
 *
 * @param props.name - The month, spelled out.
 * @param props.count - How much of it is in, as the diary's own copy states it.
 * @param props.onLayout - Where the heading came to rest in the lane, which is
 *   what a chip on the strip scrolls the book to. It is on the heading's own
 *   root rather than on a wrapper around it, so nothing about the lane's layout
 *   moves for it.
 */
export function DiaryChapter({
  name,
  count,
  onLayout,
}: {
  readonly name: string;
  readonly count: string;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View onLayout={onLayout} style={styles.chapter}>
      <Text style={styles.chapterName}>{name}</Text>
      <View style={styles.chapterRule} />
      <Text style={styles.chapterCount}>{count}</Text>
    </View>
  );
}

/**
 * One dated entry, in whichever of the product's two voices it was written in.
 *
 * An entry whose note states a figure below freezing carries the pair the icon
 * set asks for: the figure in the frost colour where it stands in the sentence,
 * and the glyph beside its word underneath. That statusline under a card's own
 * prose is the shape the design system already draws, and a reader a season
 * later needs the mark more than a reader on the night does, because by then the
 * only thing left of that night is this line.
 *
 * The changed block sits under that statusline and above the place, which is the
 * order the design card draws: what happened, why, what we changed, and where.
 *
 * @param props.entry - The entry, already written in the gardener's own units.
 * @param props.changed - The rule that changed, or null on an ordinary record.
 */
function EntryRow({
  entry,
  changed,
}: {
  readonly entry: DiaryEntry;
  readonly changed: string | null;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <View style={styles.entry}>
      <View style={styles.margin}>
        <Text style={styles.marginDay}>{dayOfMonth(entry.date)}</Text>
        <Text style={styles.marginWeekday}>{shortWeekdayName(entry.date)}</Text>
      </View>
      <View style={styles.entryBody}>
        {entry.firstOfYear ? (
          <View style={styles.first}>
            <LeafIcon color={color('status.growth.ink', scheme)} size={BADGE_GLYPH_SIZE} />
            <Text style={styles.firstLabel}>{FIRST_OF_THE_YEAR}</Text>
          </View>
        ) : null}
        <Text style={[styles.entryHeadline, changed !== null && styles.entryHeadlineFailed]}>
          {entry.headline}
        </Text>
        <FrostMarkedText runs={markFreezing(entry.note, entry.freezing)} style={styles.entryNote} />
        {entry.freezing.length === 0 ? null : (
          <View style={styles.entryFrost}>
            <FrostTag word={FROST_WORD} />
          </View>
        )}
        {changed === null ? null : (
          <View style={styles.changed}>
            <Text style={styles.changedLabel}>{CHANGED_LABEL}</Text>
            <Text style={styles.changedRule}>{changed}</Text>
          </View>
        )}
        {entry.place === null ? null : <Text style={styles.place}>{entry.place}</Text>}
      </View>
    </View>
  );
}

/**
 * One dated entry: something the gardener did, reported back to them.
 *
 * @param props.entry - The entry, already written in the gardener's own units.
 */
export function DiaryEntryRow({ entry }: { readonly entry: DiaryEntry }): React.JSX.Element {
  return <EntryRow changed={null} entry={entry} />;
}

/**
 * One dated entry in the product's second voice: something went wrong, and this
 * is the rule that changed because of it.
 *
 * The headline takes the late ink and nothing else moves. That restraint is the
 * design system's: a failure is one entry among the season's entries, and
 * drawing it larger, boxing it or tinting its surface would make the book harder
 * to read back for the sake of a day the gardener already knows about.
 *
 * @param props.entry - The entry, with the rule that changed on it.
 */
export function DiaryFailureRow({
  entry,
}: {
  readonly entry: DiaryFailureEntry;
}): React.JSX.Element {
  return <EntryRow changed={entry.changed} entry={entry} />;
}

/**
 * The mark that separates what happened from the day the gardener is in.
 *
 * @param props.date - Today, in `YYYY-MM-DD` form.
 */
export function DiaryTodayMark({ date }: { readonly date: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.today}>
      <Text style={styles.todayLabel}>{TODAY_LABEL}</Text>
      <View style={styles.todayRule} />
      <Text style={styles.todayDate}>{longDate(date)}</Text>
    </View>
  );
}

/**
 * What the book says where there is nothing filed.
 *
 * @param props.sentence - The statement, which the book chose.
 */
export function DiaryQuietLine({ sentence }: { readonly sentence: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.quiet}>{sentence}</Text>;
}
