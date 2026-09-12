import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Modal, StyleSheet, Text, View } from 'react-native';

import { useRailInset } from '../layout/use-width';
import { textStyle, useThemed } from '../theme';
import { ContentBlock } from './block';
import { elevation } from './elevation';
import { useFootPadding } from './screen-edges';
import { Pressable } from './pressable';

/**
 * A bottom sheet: the surface itself, the handle at the top of one, and the
 * head a sheet that asks one question off a list is opened by.
 *
 * `component-surfaces.html` names the sheet as one of the product's three
 * surfaces: it "rises from the bottom for a detail that should not lose its
 * place", and "on Garden it keeps the space you are in named above the sheet".
 *
 * **There is no close control on any sheet in this product, and that is the
 * design rather than an oversight.** The scrim is how a sheet goes away, because
 * a button on the sheet would compete with the answers on it for the one thing
 * the gardener is looking at. Android's own back gesture reaches the same
 * handler, so nothing is trapped.
 *
 * The shell is one component rather than one per sheet, because a copy of a
 * scrim and a raised box per sheet is how sheets come to be dimmed to different
 * depths. The season sheet keeps its own surface, and only its own: it measures
 * its height and animates its arrival by hand, which is a behaviour rather than
 * a drawing, and folding that into this shell would put an animation nobody
 * asked for on every sheet.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // Where a list stops, and why. `bodyMedium` in the secondary ink, with the
    // 8dp it leaves over the first row. One pair rather than two that agree: the
    // completion picker and the settings sheet each used to state it, and each
    // named the other as the reason its own figures were what they were.
    boundary: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      paddingBottom: tokens.space.xs,
    },
    // The handle at the top of a bottom sheet. It is decoration and not a
    // control: no sheet here is dragged, and a sheet is dismissed by its scrim.
    // So it carries no target, no label and no role, and a screen reader is not
    // told about it at all.
    //
    // `screens-season-today.html` draws it 44 by 5. Neither figure is on a scale
    // the system declares, its width sitting under the 48dp touch floor and its
    // height between the two smallest spacing steps, so it takes the nearest
    // thing the system does declare in each direction.
    grab: {
      alignSelf: 'center',
      backgroundColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      height: tokens.space['2xs'],
      marginBottom: tokens.space.sm,
      width: tokens.touch.min,
    },
    // `displayHeader`, whose stated use is a sheet's title: serif at 22 inside
    // the sheet's own head. `scenario-late-completion.html` draws the completion
    // picker's question in it and `screens-daily-message.html` takes the same
    // step for its own list. The step arrived with version 2.2.0 of the token
    // document; the heading was `titleLarge` while the scale had nothing between
    // 20 and 25 to put it on.
    heading: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
    },
    // The 8dp over the first row on a sheet that states no bound, which is the
    // gap the boundary sentence carries on a sheet that does. The gap belongs to
    // the list rather than to whichever line happens to stand above it, so a
    // sheet with nothing to say about its own bound is not drawn flush.
    headingAlone: {
      paddingBottom: tokens.space.xs,
    },
    // The surface behind the sheet, which is also how the sheet is dismissed
    // without a control that competes with the answers. It is a target and
    // draws nothing itself, so its focus ring is drawn at full strength.
    scrim: {
      flexGrow: 1,
      flexShrink: 1,
    },
    // The dimming, on its own view inside that target rather than on the target.
    // `opacity` fades everything a view draws, the focus ring included, and a
    // ring at the scrim's own opacity is not an indicator. The values are the
    // system's own scrim token: ink in both themes, so it darkens rather than
    // washes out.
    scrimFill: {
      backgroundColor: tokens.scrim.color,
      flexGrow: 1,
      opacity: tokens.scrim.opacity,
    },
    // The only upward shadow in the product, which is what the system says a
    // bottom sheet carries.
    sheet: {
      backgroundColor: color('bg.raised', scheme),
      borderTopColor: color('border.hairline', scheme),
      borderTopLeftRadius: tokens.radius.xl,
      borderTopRightRadius: tokens.radius.xl,
      borderTopWidth: tokens.border.hairline,
      flexShrink: 1,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.xs,
      // The half of the sheet token this platform reads. See `elevation`.
      ...elevation('sheet'),
    },
    surface: {
      flex: 1,
      justifyContent: 'flex-end',
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * How a test finds the raised box every sheet is drawn in.
 *
 * It carries the gap under whatever the sheet holds, which is the figure that
 * has to grow by whatever the phone reserved, and it has no label and no role
 * of its own.
 */
export const SHEET_SURFACE_ID = 'sheet-surface';

/** The handle that says a surface is a sheet. */
export function SheetGrab(): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={styles.grab}
    />
  );
}

/**
 * The head of a sheet that asks one question off a list: what it asks, and
 * where the list stops.
 *
 * Two sheets draw this pair and they are the two that ask a closed question:
 * the late completion's list of days in `ui/day-picker.tsx`, and the settings
 * sheet in `ui/pick-sheet.tsx`. Each draws its own rows, which is where they
 * genuinely differ, and each drew this same head, which is what this is.
 *
 * It is one component rather than the same two styles written twice because the
 * two files had already declared they must agree: each named the other in its
 * own comment as the reason its figures were what they were, and a rule kept by
 * two comments pointing at each other is a rule nothing holds up. It stands in
 * this module rather than one of theirs because a sheet's head belongs beside
 * the sheet's own surface and its handle, which is the rest of the shell.
 *
 * It draws no view of its own, so the two lines are children of the sheet's
 * block exactly as they were when each sheet wrote them out.
 *
 * @param props.heading - What the sheet asks, which is its own title.
 * @param props.boundary - Where the list stops and why, on a list that offers
 *        less than the whole of something. Absent where the list is the whole
 *        vocabulary and there is nothing left out to explain. It is written as
 *        an absence a caller may also state, because a sheet that takes the
 *        answer as its own optional prop has one to hand on.
 * @returns The title, and the sentence under it where there is one.
 */
export function SheetHead({
  heading,
  boundary,
}: {
  readonly heading: string;
  readonly boundary?: string | undefined;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      {/*
        The gap over the first row falls to the title where there is no sentence
        to carry it. It is written as the two cases rather than as a style the
        second one switches off, because a sheet's head is either a title alone
        or a title over a sentence and there is no third shape.
      */}
      <Text style={boundary === undefined ? [styles.heading, styles.headingAlone] : styles.heading}>
        {heading}
      </Text>
      {boundary === undefined ? null : <Text style={styles.boundary}>{boundary}</Text>}
    </>
  );
}

/**
 * The sheet itself, over whatever surface asked for it.
 *
 * @param props.onDismiss - What the scrim and the phone's own back gesture both
 *        do, which is to close the sheet and change nothing.
 * @param props.dismissLabel - What pressing the scrim does, said in the caller's
 *        own words. The scrim is the only way off a sheet that carries no close
 *        control, so a gardener who cannot see the sheet edge has this sentence
 *        and nothing else. The caller states it because only the caller knows
 *        what is being left unanswered.
 * @param props.children - What the sheet holds, under its handle.
 */
export function SheetSurface({
  onDismiss,
  dismissLabel,
  children,
}: {
  readonly onDismiss: () => void;
  readonly dismissLabel: string;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The sheet stands on the bottom of the glass, so it and not the tab bar owes
  // the phone whatever it reserved there. See `useFootPadding`.
  const footPadding = useFootPadding(tokens.space.md);
  // Where a rail is beside the content, the sheet and its scrim start after it
  // rather than at the screen edge. See `useRailInset`.
  const railInset = useRailInset();
  return (
    <Modal animationType="slide" onRequestClose={onDismiss} transparent visible>
      <View style={[styles.surface, { paddingLeft: railInset }]}>
        <Pressable
          accessibilityLabel={dismissLabel}
          accessibilityRole="button"
          onPress={onDismiss}
          style={styles.scrim}
        >
          <View style={styles.scrimFill} />
        </Pressable>
        <View style={[styles.sheet, { paddingBottom: footPadding }]} testID={SHEET_SURFACE_ID}>
          <SheetGrab />
          {/*
            The frame is the screen and the block inside it fills, which is
            `foundations-screen-size.html`'s answer for every sheet in the
            product. A sheet rises from the bottom edge, so its frame has to be
            the full width or it stops reading as the screen's own drawer. The
            sheet has already spent `space.md` each side by here and its
            children spend nothing more, so the block is the container itself
            and its floor is measured with no gutter inside it.
          */}
          <ContentBlock gutter={0}>{children}</ContentBlock>
        </View>
      </View>
    </Modal>
  );
}
