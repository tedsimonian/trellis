import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { dayOfMonth, longDate, shortWeekdayName } from '../day/calendar';
import { FROST_WORD } from '../day/copy';
import { markFreezing } from '../day/frost';
import { TODAY_LABEL } from '../diary/copy';
import type { DiaryEntry } from '../diary/book';
import { textStyle, useThemed } from '../theme';
import { FrostMarkedText, FrostTag } from './frost';

/**
 * The three things the diary lane draws: a chapter, an entry and the mark for
 * today.
 *
 * The entry is a date in the margin, a line, one sentence and where it happened.
 * The place is the last and quietest of the four on purpose: it is a line under
 * the note and never the scope of the screen, because one book for the whole
 * garden is the decision this surface exists to hold.
 *
 * The system sets all three headings in its serif, because the diary narrates,
 * and the serif is bundled now: see `display-font.tsx`. All three take
 * `displaySmall`, whose stated use is a diary entry heading, read whole from the
 * token document and at the size the three were already drawn at. The cards draw
 * each of them a point or two off that step; `date-header.tsx` says why nothing
 * here follows the card instead.
 */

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
    // The entry itself. A hairline under each one is what separates two days
    // without drawing a card around either.
    entry: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.sm,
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
    entryNote: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      paddingTop: tokens.space['2xs'],
    },
    // The date margin. A fixed width so every line in the lane starts at the
    // same place, which is what makes the book scannable by date.
    margin: {
      alignItems: 'flex-end',
      width: tokens.space.xl,
    },
    marginDay: {
      ...textStyle('displaySmall'),
      color: color('text.primary', scheme),
    },
    // The lane's small uppercase text is the smaller of the two label steps.
    // The system draws the weekday, the place and the chapter count at 10.5 to
    // 12px on 0.8 to 0.9 tracking, which is `labelSmall`; `label` is a kicker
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
 */
export function DiaryChapter({
  name,
  count,
}: {
  readonly name: string;
  readonly count: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.chapter}>
      <Text style={styles.chapterName}>{name}</Text>
      <View style={styles.chapterRule} />
      <Text style={styles.chapterCount}>{count}</Text>
    </View>
  );
}

/**
 * One dated entry.
 *
 * An entry whose note states a figure below freezing carries the pair the icon
 * set asks for: the figure in the frost colour where it stands in the sentence,
 * and the glyph beside its word underneath. That statusline under a card's own
 * prose is the shape the design system already draws, and a reader a season
 * later needs the mark more than a reader on the night does, because by then the
 * only thing left of that night is this line.
 *
 * @param props.entry - The entry, already written in the gardener's own units.
 */
export function DiaryEntryRow({ entry }: { readonly entry: DiaryEntry }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.entry}>
      <View style={styles.margin}>
        <Text style={styles.marginDay}>{dayOfMonth(entry.date)}</Text>
        <Text style={styles.marginWeekday}>{shortWeekdayName(entry.date)}</Text>
      </View>
      <View style={styles.entryBody}>
        <Text style={styles.entryHeadline}>{entry.headline}</Text>
        <FrostMarkedText runs={markFreezing(entry.note, entry.freezing)} style={styles.entryNote} />
        {entry.freezing.length === 0 ? null : (
          <View style={styles.entryFrost}>
            <FrostTag word={FROST_WORD} />
          </View>
        )}
        {entry.place === null ? null : <Text style={styles.place}>{entry.place}</Text>}
      </View>
    </View>
  );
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
