import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { RESTING_BAND } from '../../band';
import {
  ADD_A_CONTAINER,
  ADD_A_PLANT,
  CHANGE_WHAT_THIS_BED_IS_FOR,
  THIS_SPACE,
} from '../../garden/copy';
import type { NameRow, NameTarget } from '../../garden/naming';
import type { SpaceView } from '../../garden/screen';
import type { SetupCall } from '../../garden/setup';
import { textStyle, useThemed } from '../../theme';
import { Band } from '../band';
import { OutlineButton } from '../controls';
import { PickRow } from '../pick-row';
import { PICK_ROW_HEADING_INSET } from '../pick-row-inset';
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
 * So the space is a list of its plants, and each row of it opens the plant. That
 * is the whole of what a gardener chooses between here, and it is the same row
 * the index draws one level up: `GardenRow` carries the name, the one line under
 * it, and the one word saying whether it wants anything. What each plant is and
 * how it is doing is a tap away rather than on this screen, which is the second
 * half of what the captain asked for, and what a plant needs to grow in is
 * behind one control rather than in a list of cards, which is the third.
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
    // `labelSmall`, which is what `garden-scale.html` draws a group heading on
    // the garden at and is the type floor.
    groupHeadingLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    // The heading over the block at the foot, which states what is in the space
    // at the right of it rather than taking a rule: `garden-plot.html` draws it
    // that way, and a count and a rule cannot both have the rest of the line.
    //
    // Inset as the heading over a list of rows is, because the rows under it are
    // those rows: `PickRow` draws all three of them. It reads
    // `PICK_ROW_HEADING_INSET` rather than restating a figure, so the step
    // between a heading and the names it labels is held in one place and the two
    // move together.
    blockHeading: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'space-between',
      paddingBottom: tokens.space['2xs'],
      paddingHorizontal: PICK_ROW_HEADING_INSET,
    },
    // The figure beside that heading. `counted` and not `label`, because the
    // label step is upper case by definition and this is a number rather than a
    // kicker: `garden-scale.html` draws it in mixed case, on no case transform
    // at all. It is the one step the token document names for a count.
    blockHeadingCount: {
      ...textStyle('counted'),
      color: color('text.muted', scheme),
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
 * Every plant in the space, as a plain list, or what a bare space says instead.
 *
 * One row per plant and never a chip, a glyph or a count of them. The chips this
 * replaced said the same thing in a shape that wrapped over five rows on a full
 * bed and could not carry a date, and the drawing above them said it a third
 * time. A row says it once, in the order the gardener planted them, and opens
 * the plant.
 *
 * `PlantsList` is that list, and it is a component of its own from 11 September
 * 2026 because the add-a-plant view asks the same question and was answering it
 * in a shape of its own. What is left here is the one thing this screen decides
 * and that one does not, which is what a bed nobody has chosen anything for says
 * instead: an empty list draws nothing at all, and an empty bed has a sentence.
 *
 * @param props.space - The space being drawn.
 * @param props.onOpenPlant - What tapping a row does, or null where nothing has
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
 * means a way out; and not a chevron row, because the block below it holds what
 * the gardener wrote about this bed and an act is not an answer.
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
 * One naming row, drawn exactly as the purpose row under it.
 *
 * The same rule as every other row in this block: the chevron and the hint
 * follow the handler, so a row that leads nowhere is drawn as the statement it
 * is.
 *
 * @param props.row - What it is called, what that answers, and where it leads.
 * @param props.onOpenName - What tapping it does, or null.
 */
function NameRowView({
  row,
  onOpenName,
}: {
  readonly row: NameRow;
  readonly onOpenName: ((target: NameTarget) => void) | null;
}): React.JSX.Element {
  const open = onOpenName;
  const destination =
    open === null
      ? {}
      : {
          hint: row.hint,
          onOpen: () => {
            open(row.target);
          },
        };
  return <PickRow caption={row.caption} label={row.label} {...destination} />;
}

/**
 * Every line on a space the gardener wrote rather than the agent worked out.
 *
 * Last on the screen and under a heading of its own, which is
 * `garden-plot.html`'s own argument for where it goes: "everything above it is
 * what the space is doing and this is the only line on the screen the gardener
 * wrote".
 *
 * **One naming row and not one per container**, from 3 September 2026. The
 * naming card puts a row here for the bed and a row for every container in it,
 * and a bed of fifteen containers therefore put fifteen rows of one question on
 * one screen, which is most of what the captain's playtest meant by too much
 * shown at once. Each container is still named, from its own settings screen,
 * which `garden-containers.html` already draws a door to; see the `Design system
 * catch-up` note.
 *
 * **The heading also states what is in the space**, which is where the fourth
 * fact of the app bar went on 20 August 2026: four facts beside a 98dp back
 * control wrapped the bar and pushed every row of this screen down with them.
 *
 * @param props.space - The space, as a value.
 * @param props.onOpenPurpose - What tapping the purpose row does, or null.
 * @param props.onOpenName - What tapping the naming row does, or null.
 * @param props.onOpenSettings - What tapping the last row does, or null. Same
 *        rule again.
 */
function SpaceBlockView({
  space,
  onOpenPurpose,
  onOpenName,
  onOpenSettings,
}: {
  readonly space: SpaceView;
  readonly onOpenPurpose: (() => void) | null;
  readonly onOpenName: ((target: NameTarget) => void) | null;
  readonly onOpenSettings: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  // The chevron and the hint both follow the destination rather than the shape,
  // so a row nothing has wired yet is drawn as the statement it is. `PickRow`
  // holds that rule; this is only how a row with no destination says so.
  const changePurpose =
    onOpenPurpose === null ? {} : { hint: CHANGE_WHAT_THIS_BED_IS_FOR, onOpen: onOpenPurpose };
  const openSettings =
    onOpenSettings === null ? {} : { hint: space.settings.hint, onOpen: onOpenSettings };
  return (
    <View>
      <View style={styles.blockHeading}>
        <Text style={styles.groupHeadingLabel}>{THIS_SPACE}</Text>
        <Text style={styles.blockHeadingCount}>{space.containers}</Text>
      </View>
      <NameRowView onOpenName={onOpenName} row={space.nameRow} />
      {space.purpose === null ? null : (
        <PickRow caption={space.purpose.caption} label={space.purpose.label} {...changePurpose} />
      )}
      {/* Last of the block, which is where `garden-space-settings.html` puts
          it and why: the rows above are the answers the gardener wrote, and this
          one is what the product worked out. Which city this bed is in, how it
          goes, and what every container in it is called are all on the screen
          this row opens, so each of them has one place to be read and one
          door. */}
      <PickRow caption={space.settings.caption} label={space.meta} {...openSettings} />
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
 * The two acts come under the list they act on, and what the gardener wrote
 * about the bed is last, because everything above it is what the bed is doing.
 *
 * @param props.space - The space, as a value.
 * @param props.onOpenPlant - What tapping a plant does, or null where nothing
 *        has wired the plant screen behind it.
 * @param props.onOpenSetup - What the setup control does, or null. Same rule.
 * @param props.onOpenPurpose - What tapping the purpose row does, or null.
 * @param props.onOpenName - What tapping the naming row does, or null.
 * @param props.onAddPlanting - What the control under the list does, or null.
 * @param props.onAddContainer - What the control under that one does, or null.
 * @param props.onOpenSettings - What tapping the last row of the block does, or
 *        null.
 * @param props.onStartAgain - What the control on a resting bed does, or null.
 */
export function SpaceViewBody({
  space,
  onOpenPlant = null,
  onOpenSetup = null,
  onOpenPurpose = null,
  onOpenName = null,
  onAddPlanting = null,
  onAddContainer = null,
  onOpenSettings = null,
  onStartAgain = null,
}: {
  readonly space: SpaceView;
  readonly onOpenPlant?: ((plantingId: string) => void) | null;
  readonly onOpenSetup?: (() => void) | null;
  readonly onOpenPurpose?: (() => void) | null;
  readonly onOpenName?: ((target: NameTarget) => void) | null;
  readonly onAddPlanting?: (() => void) | null;
  readonly onAddContainer?: (() => void) | null;
  readonly onOpenSettings?: (() => void) | null;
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
      {/*
        The way in to adding a plant, under the list of what is growing here
        because that list is what it adds to.
      */}
      <AddPlantingControl onAddPlanting={onAddPlanting} />
      {/*
        And the way in to describing something to plant in, under it. The
        captain met this act three presses deep on 11 September 2026, which is
        `ADD_A_CONTAINER`'s own docblock, and this is the second of the two
        places it is now drawn.
      */}
      <AddContainerControl onAddContainer={onAddContainer} />
      <SetupControl onOpenSetup={onOpenSetup} setup={space.setup} />
      <SpaceBlockView
        onOpenName={onOpenName}
        onOpenPurpose={onOpenPurpose}
        onOpenSettings={onOpenSettings}
        space={space}
      />
    </View>
  );
}
