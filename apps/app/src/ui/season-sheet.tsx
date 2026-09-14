import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';

import { STATUS_BASE_ROLE, type StatusRole } from '../day/card';
import { useRailInset } from '../layout/use-width';
import { ARRIVING, LEAVING, motionDuration } from '../motion';
import { CLOSE_THE_SEASON } from '../season/copy';
import type { SeasonSheet, SeasonSheetGroup, SeasonSheetRow } from '../season/sheet';
import { textStyle, useThemed } from '../theme';
import { useReducedMotion } from '../use-reduced-motion';
import { ContentBlock } from './block';
import { elevation } from './elevation';
import { useFootPadding } from './screen-edges';
import { Pressable } from './pressable';
import { SheetGrab } from './sheet';

/**
 * The whole season, on one scrollable surface over the day.
 *
 * It draws what `season/sheet` decided and decides nothing itself: the groups,
 * their headings, their counts, every when-label and every dimmed row arrive
 * worked out.
 *
 * **There is no close control, and that is the design rather than an
 * oversight.** The scrim is how the sheet goes away, because a button on the
 * sheet would compete with the answers on it for the one thing the gardener is
 * looking at. The system says so where it states the scrim token. Android's own
 * back gesture reaches the same handler, so nothing is trapped.
 *
 * The shadow is the only upward one in the product, which is what the system
 * says a bottom sheet carries, and the height is capped so that the day is never
 * completely covered by the season it belongs to.
 */

/**
 * How a test finds the sheet itself.
 *
 * The sheet measures its own height to know how far it has to travel, so a test
 * that wants to see it move has to be the layout pass. There is nothing else
 * about the surface to hold on to: it carries no label of its own, and its title
 * is a `Text` several levels inside it.
 */
export const SEASON_SHEET_ID = 'season-sheet';

/**
 * How a test finds the scrolling body inside it.
 *
 * The body carries the gap under the last row of the season, which is the one
 * figure that has to grow by whatever the phone reserved. It is a `ScrollView`
 * several levels inside the sheet with no label and no role of its own, so it
 * is named here for the same reason the sheet itself is.
 */
export const SEASON_SHEET_BODY_ID = 'season-sheet-body';

/** A whole share, for turning the fraction below into the form a style reads. */
const PERCENT = 100;

/**
 * How much of the screen the sheet may cover, as a share of one.
 *
 * The rest is the day showing through above it, which is what keeps the sheet a
 * sheet over the day rather than a screen that replaced it.
 */
const SHEET_MAX_HEIGHT_SHARE = 0.82;

/** The same share, as the percentage a style reads. */
const SHEET_MAX_HEIGHT: `${number}%` = `${SHEET_MAX_HEIGHT_SHARE * PERCENT}%`;

/**
 * How far the three parts of a row stand apart, in dp.
 *
 * `.srow` and `.mon` in `screens-season-today.html` both draw 10, which falls
 * between the 8 and the 12 of the spacing scale. It is taken as the card draws
 * it, the same way the primary control's own 10dp icon gap is.
 */
const SHEET_ROW_GAP = 10;

/**
 * How far a month heading stands off the rows above it, in dp.
 *
 * `.mon` draws `padding: 14px 0 4px`. Fourteen sits between the 12 and the 16 of
 * the spacing scale, so it stands as the card draws it; the four beneath it is
 * the scale's own smallest step and is read from there.
 */
const MONTH_HEADING_TOP = 14;

/**
 * How far a row's status mark hangs below the top of its row, in dp.
 *
 * `.srow i` draws `margin-top: 6px`, which is what sets an 8dp dot against the
 * first line of a sentence that may wrap onto a second. Six is off the spacing
 * scale and is taken as drawn.
 */
const MARK_TOP = 6;

/**
 * How far the place line is inset from the left of a row, in dp.
 *
 * Derived rather than measured, because it has one job: to start the place
 * under the first letter of the headline above it. That is the status mark's own
 * width plus the gap after it, so the two can never drift apart if either moves.
 */
const PLACE_INSET = tokens.space.xs + SHEET_ROW_GAP;

/**
 * How much clear space the body keeps under its last row, in dp.
 *
 * `.sbody` draws `padding: 4px var(--gutter) 22px`. Twenty-two sits between the
 * 16 and the 24 of the spacing scale and stands as drawn, so the last job of a
 * season never sits against the bottom edge of the phone.
 */
export const SHEET_BODY_BOTTOM = 22;

/** The five status hues as colours, for one palette. */
function statusColours(scheme: ColorScheme): Readonly<Record<StatusRole, string>> {
  return {
    late: color(STATUS_BASE_ROLE.late, scheme),
    cold: color(STATUS_BASE_ROLE.cold, scheme),
    due: color(STATUS_BASE_ROLE.due, scheme),
    growth: color(STATUS_BASE_ROLE.growth, scheme),
    rest: color(STATUS_BASE_ROLE.rest, scheme),
  };
}

/** Both palettes, built once at module load. */
const STATUS_COLOURS = { light: statusColours('light'), dark: statusColours('dark') } as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The reading block inside the sheet's own frame. It shrinks with the sheet
    // rather than filling it, because the sheet is as tall as its rows up to
    // its own ceiling.
    block: {
      flexShrink: 1,
    },
    body: {
      flexShrink: 1,
    },
    // The bottom gap is not here, because it is the card's own 22 plus whatever
    // the phone reserved for its navigation. See `useFootPadding`.
    bodyContent: {
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    head: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      paddingBottom: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    // The dot that carries a job's status. It has a colour of its own only
    // while the job is under some kind of pressure; a job already answered
    // keeps the mark and lets it say nothing, which is what stops a finished
    // row reading as a row with no job on it.
    mark: {
      alignSelf: 'flex-start',
      backgroundColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      height: tokens.space.xs,
      marginTop: MARK_TOP,
      width: tokens.space.xs,
    },
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    // A month heading: its name, a rule across the gap and the count of what
    // falls under it. All three are set at one step of the scale, so centring
    // them and sitting them on a shared baseline are the same thing.
    month: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: SHEET_ROW_GAP,
      paddingBottom: tokens.space['2xs'],
      paddingTop: MONTH_HEADING_TOP,
    },
    monthCount: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    monthName: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    // The month the gardener is standing in comes up to the primary ink and its
    // rule to the meaningful weight, which is the one place the sheet says
    // "here" rather than "then".
    monthNameNow: {
      color: color('text.primary', scheme),
    },
    monthRule: {
      backgroundColor: color('border.hairline', scheme),
      flexGrow: 1,
      flexShrink: 1,
      height: tokens.border.hairline,
    },
    monthRuleNow: {
      backgroundColor: color('text.primary', scheme),
      height: tokens.border.meaningful,
    },
    // A row is a stack of two: the job on one baseline, and where it is under
    // it. The place is drawn outside the baseline line rather than beside the
    // headline inside it, so the mark and the when-label keep sitting on the
    // headline's own first line however many lines the headline wraps to.
    row: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      // The card draws seven. Seven is under the smallest step the spacing
      // scale declares, so the step wins, which is the standing rule wherever a
      // hand-lifted card and the scale disagree.
      paddingVertical: tokens.space.xs,
    },
    rowLine: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: SHEET_ROW_GAP,
    },
    // Where the job is. The diary's own place line, at the same step and the
    // same ink: `labelSmall` in `text.muted`, `space.2xs` clear of the line
    // above it. It is the quietest thing on the row on purpose, because it says
    // where and never how the season is filed.
    place: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginLeft: PLACE_INSET,
      paddingTop: tokens.space['2xs'],
    },
    // Drawn back with the sentence above it, so a finished row fades whole
    // rather than leaving its place line standing at full strength.
    placeDim: {
      color: color('text.disabled', scheme),
    },
    // The tap target that takes the sheet away. It draws nothing itself, so its
    // focus ring is drawn at full strength rather than through the dimming.
    scrim: {
      flexGrow: 1,
      flexShrink: 1,
    },
    // The dimming, on its own view inside that target. `opacity` fades
    // everything a view draws, a focus ring included, and a ring at the scrim's
    // own opacity is not an indicator.
    scrimFill: {
      backgroundColor: tokens.scrim.color,
      flexGrow: 1,
    },
    sentence: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexGrow: 1,
      flexShrink: 1,
    },
    // Far enough behind the gardener to be drawn back rather than read. The row
    // stays; the design system is explicit that nothing in a season disappears.
    sentenceDim: {
      color: color('text.disabled', scheme),
    },
    // The one row the day under the sheet is about. The card sets it at a
    // weight the type scale does not declare, so the primary ink is what tells
    // it apart, which is the same step every other surface uses to say the same
    // thing.
    sentenceToday: {
      color: color('text.primary', scheme),
    },
    // The only upward shadow in the product, which is what the system says a
    // bottom sheet carries.
    sheet: {
      backgroundColor: color('bg.raised', scheme),
      borderTopLeftRadius: tokens.radius.xl,
      borderTopRightRadius: tokens.radius.xl,
      flexShrink: 1,
      maxHeight: SHEET_MAX_HEIGHT,
      paddingTop: tokens.space.xs,
      ...elevation('sheet'),
    },
    surface: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    title: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
    },
    when: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      flexShrink: 0,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * One job: a status mark, the job's own sentence, when it is wanted, and where.
 *
 * The place is a line under the headline rather than a fourth thing on it, which
 * is the shape `timeline-diary-entry.html` draws and the captain's decision of
 * 13 August 2026. It is the label and it does not read at a glance; that cost
 * was weighed and taken, so nothing here adds a second signal to recover it.
 */
function JobRow({ row }: { readonly row: SeasonSheetRow }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const hues = useThemed(STATUS_COLOURS);
  const mark =
    row.status === null ? styles.mark : [styles.mark, { backgroundColor: hues[row.status] }];

  return (
    <View style={styles.row}>
      <View style={styles.rowLine}>
        <View style={mark} />
        <Text
          style={[
            styles.sentence,
            row.today && styles.sentenceToday,
            row.dim && styles.sentenceDim,
          ]}
        >
          {row.sentence}
        </Text>
        <Text style={styles.when}>{row.when}</Text>
      </View>
      {row.place === null ? null : (
        <Text style={[styles.place, row.dim && styles.placeDim]}>{row.place}</Text>
      )}
    </View>
  );
}

/** One month, or one stretch of thin ones, and everything under it. */
function MonthGroup({ group }: { readonly group: SeasonSheetGroup }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View>
      <View style={styles.month}>
        <Text style={[styles.monthName, group.now && styles.monthNameNow]}>{group.heading}</Text>
        <View style={[styles.monthRule, group.now && styles.monthRuleNow]} />
        <Text style={styles.monthCount}>{String(group.count)}</Text>
      </View>
      {group.rows.map((row) => (
        <JobRow key={row.id} row={row} />
      ))}
    </View>
  );
}

/**
 * The sheet, over whatever surface asked for it.
 *
 * Rendered only while it is up, and it takes itself away: the scrim and the
 * phone's own back gesture both run the leaving animation first and call
 * `onDismiss` once it has finished, so the surface underneath never appears
 * before the sheet has gone.
 *
 * @param props.sheet - The season, grouped and labelled.
 * @param props.onDismiss - What to do once it has left the screen.
 */
export function SeasonSheetView({
  sheet,
  onDismiss,
}: {
  readonly sheet: SeasonSheet;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const reduced = useReducedMotion();
  const footPadding = useFootPadding(SHEET_BODY_BOTTOM);
  // Where a rail is beside the content, the sheet and its scrim start after it
  // rather than at the screen edge. See `useRailInset`.
  const railInset = useRailInset();
  // Held in state with a lazy initialiser rather than in a ref, because it is
  // read while rendering. It is never replaced.
  const [travel] = useState(() => new Animated.Value(0));
  // How far the sheet has to come, which is its own height. Measured rather
  // than guessed: travelling the height of the screen would make a short sheet
  // arrive late under a curve that is meant to settle exactly as it lands.
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    if (height === null) return;
    Animated.timing(travel, {
      toValue: 1,
      duration: motionDuration(tokens.motion.duration.sheet, reduced),
      easing: ARRIVING,
      useNativeDriver: true,
    }).start();
  }, [height, reduced, travel]);

  const leave = (): void => {
    Animated.timing(travel, {
      toValue: 0,
      duration: motionDuration(tokens.motion.duration.sheet, reduced),
      easing: LEAVING,
      useNativeDriver: true,
    }).start(() => {
      onDismiss();
    });
  };

  const measure = (event: LayoutChangeEvent): void => {
    setHeight(event.nativeEvent.layout.height);
  };

  const travelling = {
    // Invisible until it has been measured, which is one frame. Drawing it at
    // rest before the first frame of the animation would be the sheet arriving
    // without moving.
    opacity: height === null ? 0 : 1,
    transform: [
      {
        translateY: travel.interpolate({ inputRange: [0, 1], outputRange: [height ?? 0, 0] }),
      },
    ],
  };

  return (
    <Modal animationType="none" onRequestClose={leave} transparent visible>
      <View style={[styles.surface, { paddingLeft: railInset }]}>
        <Pressable
          accessibilityLabel={CLOSE_THE_SEASON}
          accessibilityRole="button"
          onPress={leave}
          style={styles.scrim}
        >
          <Animated.View
            style={[
              styles.scrimFill,
              {
                opacity: travel.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, tokens.scrim.opacity],
                }),
              },
            ]}
          />
        </Pressable>
        <Animated.View
          onLayout={measure}
          style={[styles.sheet, travelling]}
          testID={SEASON_SHEET_ID}
        >
          <SheetGrab />
          {/*
            The frame is the screen and the block inside it fills, so the
            heading, the month rules and every row take the same left edge and
            the same width as the day underneath. A row is a name and a
            when-label at opposite ends of the container, which the block held
            to 372 at every width until 17 August 2026; a container fills now,
            so on the captain's unfolded panel the pair stands 587 apart. The
            row is not prose and no measure caps it: `garden-scale.html`'s
            sibling question, how a two-ended row reads on a wide screen, is one
            the design system owes an answer to rather than one this file may
            settle.
          */}
          <ContentBlock style={styles.block}>
            <View style={styles.head}>
              <Text style={styles.title}>{sheet.title}</Text>
              <Text style={styles.meta}>{sheet.meta}</Text>
            </View>
            <ScrollView
              contentContainerStyle={[styles.bodyContent, { paddingBottom: footPadding }]}
              style={styles.body}
              testID={SEASON_SHEET_BODY_ID}
            >
              {sheet.groups.map((group) => (
                <MonthGroup group={group} key={group.heading} />
              ))}
            </ScrollView>
          </ContentBlock>
        </Animated.View>
      </View>
    </Modal>
  );
}
