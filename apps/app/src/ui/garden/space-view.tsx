import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { RESTING_BAND } from '../../band';
import { ADD_A_CONTAINER, ADD_A_PLANT } from '../../garden/copy';
import type { SpaceView } from '../../garden/screen';
import type { SetupCall } from '../../garden/setup';
import { textStyle, useThemed } from '../../theme';
import { Band } from '../band';
import { OutlineButton } from '../controls';
import { PROSE_MEASURE } from '../prose';
import { NothingPlanted } from './nothing-planted';
import { PlantsList } from './plants-list';

/**
 * One space, opened: what is growing in it, and the few things a gardener does
 * from here.
 *
 * The screen opened on a drawing of the bed until 3 September 2026, with the
 * chips under it, the jobs under those, two folded panels of containers the
 * picture was not showing, and a card per plant saying what it needed to grow
 * in. The captain's playtest of that day refused all of it: the tab was "very
 * hard to read and very hard to navigate", the drawings "take up too much space
 * and do not match our current design system", and "we just have too much
 * information shown at once".
 *
 * So the space is a list of its plants, and each of them opens the plant. That
 * is the whole of what a gardener chooses between here. What each plant is and
 * how it is doing is a tap away rather than on this screen, which is the second
 * half of what the captain asked for, and what a plant needs to grow in is
 * behind one control rather than in a list of cards, which is the third.
 *
 * **Every answer the gardener wrote left this screen on 11 September 2026**, on
 * the captain's playtest of the opened space: "Remove the 'This space', and put
 * all of those options into a settings view, and show a gear icon in the top
 * right corner that opens the settings for that garden space." So the block at
 * the foot is gone, along with the heading that counted the containers over it,
 * and what is left on the screen is what the bed is doing and the acts that
 * change it. The name is the one of those answers that keeps a door of its own,
 * and that door is the title itself: "have the title editable by having an edit
 * icon next to the header as well". Both controls are in the bar rather than on
 * this body, so nothing here draws a row at all.
 *
 * **Nothing here is drawn.** A plant glyph, a bed, a pot and the ground the
 * whole scene stood on are gone from this tab, and `react-native-svg` is still
 * in the app because the icon set, the app mark and the window bar all render
 * through it. `garden-plot.html` and `garden-scale.html` both still draw the
 * scene, and the whole of what each card now draws that the app does not is the
 * `Design system catch-up` list in
 * `docs/design-requests/2026-09-03-a-space-a-gardener-can-read.md`.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // Everything on this screen is words now, so everything takes the screen's
    // own column: the drawing was the one thing that reached further out than
    // the gutter, and the band and the caption that framed it went with it.
    body: {
      gap: tokens.space.lg,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.layout.screenGutter,
    },
    // The one setup control and the line under it. The line is what the control
    // is for rather than what it is, so it sits under the control at the step
    // this system puts between a thing and the note about it.
    setup: {
      gap: tokens.space.xs,
    },
    setupCaption: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.muted', scheme),
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Every plant in the space, as a list of cards, or what a bare space says
 * instead.
 *
 * One card per plant and never a chip or a glyph. The chips this replaced said
 * the same thing in a shape that wrapped over five rows on a full bed and could
 * not carry a date, and the drawing above them said it a third time.
 *
 * `PlantsList` is that list, and it is a component of its own from 11 September
 * 2026 because the add-a-plant view asks the same question and was answering it
 * in a shape of its own. What is left here is the one thing this screen decides
 * and that one does not, which is what a bed nobody has chosen anything for says
 * instead: an empty list draws nothing at all, and an empty bed has a sentence.
 *
 * @param props.space - The space being drawn.
 * @param props.onOpenPlant - What tapping a card does, or null where nothing has
 *        wired the plant screen behind it.
 */
function PlantsView({
  space,
  onOpenPlant,
}: {
  readonly space: SpaceView;
  readonly onOpenPlant: ((plantingId: string) => void) | null;
}): React.JSX.Element {
  if (space.empty) return <NothingPlanted />;
  return <PlantsList onOpenPlant={onOpenPlant} plants={space.plants} />;
}

/**
 * The one control on a bed at rest, and nothing at all on a bed being tended.
 *
 * It is drawn only where something is wired behind it, which is the rule every
 * other control on this screen keeps: a control that promises a destination is
 * drawn only where the destination exists.
 */
function RestingControl({
  space,
  onStartAgain,
}: {
  readonly space: SpaceView;
  readonly onStartAgain: (() => void) | null;
}): React.JSX.Element | null {
  const resting = space.resting;
  if (resting === null || onStartAgain === null) return null;
  return <OutlineButton label={resting.control} onPress={onStartAgain} />;
}

/**
 * The control that adds one plant to this space, or nothing where none is wired.
 *
 * The outlined control, which `component-controls.html` gives one meaning: this
 * is worth doing on its own. Not the primary, because one ink fill here would
 * outrank the job the space is actually asking for; not the quiet control, which
 * means a way out.
 *
 * Drawn at every plant count, including none. It is the same reasoning that
 * draws the add card from one space up: an empty space is a place whose only
 * missing thing is a plant, so a way in that arrived once something was growing
 * would leave that space with nothing to press.
 *
 * @param props.onAddPlanting - What it opens, or null where nothing has wired
 *        the flow behind it.
 */
function AddPlantingControl({
  onAddPlanting,
}: {
  readonly onAddPlanting: (() => void) | null;
}): React.JSX.Element | null {
  if (onAddPlanting === null) return null;
  return <OutlineButton label={ADD_A_PLANT} onPress={onAddPlanting} />;
}

/**
 * The control that adds one container to this space, or nothing where none is
 * wired.
 *
 * The same outlined control the act already wears at the foot of the list of
 * what a bed holds, because one act drawn two ways reads as two acts. It stands
 * under the control that adds a plant rather than over it: the plant is what a
 * gardener opened the bed to do, and describing something to plant in is the
 * step they reach for only when the bed has nowhere left to put one.
 *
 * It is drawn at every container count, including a bed that already holds
 * several, for the reason the plant control is: a ceiling is asked at the door
 * of the flow rather than by withholding the door.
 *
 * @param props.onAddContainer - What it opens, or null where nothing has wired
 *        the flow behind it.
 */
function AddContainerControl({
  onAddContainer,
}: {
  readonly onAddContainer: (() => void) | null;
}): React.JSX.Element | null {
  if (onAddContainer === null) return null;
  return <OutlineButton label={ADD_A_CONTAINER} onPress={onAddContainer} />;
}

/**
 * The one control that leads to setting the space up, and nothing where there is
 * nothing outstanding.
 *
 * One control and never a list, in the captain's own words of 3 September 2026:
 * "just have simple CTA's that will say let's go to setup instead of showing a
 * huge list of things that they need to do". The list is the screen behind it,
 * so what is outstanding is named once, where it can be acted on.
 *
 * The line under it says that setting up is unfinished and names none of what is
 * waiting, because the screen one tap behind the control is where each thing
 * waiting is named. It carried a count until firstmate's decision of 4 September
 * 2026, and the figure went for the captain's own instruction of 3 September
 * 2026: a simple call to action saying let's go to setup rather than a list of
 * everything outstanding. Nothing is lost with it, because the number previewed
 * what that screen states in full.
 *
 * It sits under the control rather than over it, which is where
 * `garden/setup.ts` writes it: a failure's reason goes above the control that
 * retries it because the reason is what the press answers, and nothing here has
 * gone wrong.
 *
 * @param props.setup - The control and its line, or null where nothing is
 *        outstanding.
 * @param props.onOpenSetup - What it opens, or null where nothing has wired the
 *        screen behind it.
 */
function SetupControl({
  setup,
  onOpenSetup,
}: {
  readonly setup: SetupCall | null;
  readonly onOpenSetup: (() => void) | null;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (setup === null || onOpenSetup === null) return null;
  return (
    <View style={styles.setup}>
      <OutlineButton label={setup.label} onPress={onOpenSetup} />
      <Text style={styles.setupCaption}>{setup.caption}</Text>
    </View>
  );
}

/**
 * Draws one opened space.
 *
 * The order is an argument rather than a layout. The band comes first because it
 * is about the whole bed, and the control that ends the rest stands under it
 * where the work would otherwise be. What is growing here follows, because it is
 * what the gardener came to this screen to read and what they choose between.
 *
 * **Adding a plant is at the bottom**, on the captain's playtest of 11 September
 * 2026: "Move the 'add a plant' button to the bottom". It stood directly under
 * the list until that day, where the block of answers at the foot was what the
 * screen ended on; that block is behind the gear now, so the bottom of the
 * screen is where the acts are and the first of them is the one a gardener comes
 * back to a bed to make. Setting the bed up stays above it, because it is drawn
 * only while something is outstanding and a control that comes and goes cannot
 * be one of the two the screen ends on.
 *
 * **Describing something to plant in is under it**, from the same day's
 * container work: the plant is what a gardener opened the bed to do, and a
 * container is the step they reach for only when the bed has nowhere left to put
 * one. `AddContainerControl` above carries the whole of that reasoning.
 *
 * @param props.space - The space, as a value.
 * @param props.onOpenPlant - What tapping a plant does, or null where nothing
 *        has wired the plant screen behind it.
 * @param props.onOpenSetup - What the setup control does, or null. Same rule.
 * @param props.onAddPlanting - What the first control at the foot does, or null.
 * @param props.onAddContainer - What the control under that one does, or null.
 * @param props.onStartAgain - What the control on a resting bed does, or null.
 */
export function SpaceViewBody({
  space,
  onOpenPlant = null,
  onOpenSetup = null,
  onAddPlanting = null,
  onAddContainer = null,
  onStartAgain = null,
}: {
  readonly space: SpaceView;
  readonly onOpenPlant?: ((plantingId: string) => void) | null;
  readonly onOpenSetup?: (() => void) | null;
  readonly onAddPlanting?: (() => void) | null;
  readonly onAddContainer?: (() => void) | null;
  readonly onStartAgain?: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  return (
    <View style={styles.body}>
      {/*
        The band states it and the control below changes it, which is two jobs
        and two components. It stands first because it is about the whole bed
        rather than about anything under it.
      */}
      {space.resting === null ? null : (
        <Band hue={RESTING_BAND.hue} mark={RESTING_BAND.mark} sentence={space.resting.line} />
      )}
      {/*
        `garden-paused-space.html`: "Under the drawing is where a bed says what
        it is asking of the gardener, and on a resting bed that region is empty
        for exactly one reason. So it holds the one control that changes that
        reason."

        The outlined control and never the filled one: starting again is a way
        back into the product rather than the answer the screen exists to
        collect, and it is not urgent, because a bed the gardener rested is
        resting because they wanted it to.
      */}
      <RestingControl onStartAgain={onStartAgain} space={space} />
      <PlantsView onOpenPlant={onOpenPlant} space={space} />
      <SetupControl onOpenSetup={onOpenSetup} setup={space.setup} />
      {/*
        The way in to adding a plant, at the foot of the screen because the
        captain asked for it there and because everything above it is what the
        bed already holds.
      */}
      <AddPlantingControl onAddPlanting={onAddPlanting} />
      {/*
        And the way in to describing something to plant in, under it. The
        captain met this act three presses deep on 11 September 2026, which is
        `ADD_A_CONTAINER`'s own docblock, and this is the second of the two
        places it is now drawn.
      */}
      <AddContainerControl onAddContainer={onAddContainer} />
    </View>
  );
}
