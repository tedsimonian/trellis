import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  ADD_MORE,
  BACK_FROM_PLANT,
  CONTAINER,
  NOTHING_ASKING_FOR_THIS_PLANT,
  PLANTS,
  plantStandsIn,
  SEE_WHAT_THIS_CONTAINER_IS,
  TASKS,
} from '../garden/copy';
import type { PlantDetail } from '../garden/plant';
import { textStyle, useThemed } from '../theme';
import { OutlineButton } from '../ui/controls';
import { PickGroup } from '../ui/pick-row';
import { PROSE_MEASURE } from '../ui/prose';
import { PushedScreen } from '../ui/pushed-screen';
import { TaskCard } from '../ui/task-card';

/**
 * One plant, opened.
 *
 * The second half of what the captain asked for on 3 September 2026: "make it so
 * it's easier for the user to navigate and click on a plant again with more
 * information". The space is a list of its plants now, and this is what a row of
 * that list opens.
 *
 * **It is a pushed screen and not a sheet**, which is where it parts from the
 * counted field it replaces. A sheet is for "a detail that should not lose its
 * place", and a count really was one: the gardener was looking at the bed and had
 * to go on looking at it. This screen answers what the plant is and how it is
 * doing, which is more than a bed can carry over the top of itself, and the bar
 * gives it a title and a way back that a scrim cannot.
 *
 * The order is an argument rather than a layout, and the captain's playtest of
 * 11 September 2026 settled the two ends of it: "it is hard to read what
 * container it is in and what garden space it is apart of", and the list of what
 * the screen should hold, in order. So where the plant stands comes first, as
 * one line naming the bed and the thing in the bed, because that is the question
 * the playtest found unanswered and because a pushed screen has to stand on its
 * own. What is asking comes next, because it is what a gardener who tapped a
 * plant came to read. What the calendar is holding the sowing for follows it,
 * because it is the same question answered by the almanac rather than by the
 * day. Then the two settings blocks: how many plants stand here with the way to
 * add more under them, and the container's own row, which opens the settings
 * that already exist rather than a second copy of them.
 *
 * **The count is a stated answer and no longer a stepper.** The captain asked
 * for "a button to 'add more' instead of a plus and minus", and for that button
 * to open a form that says whether adding will fit before it commits, so the
 * number is read here and changed one screen along; `garden/add-more.ts` is what
 * the form decides and `add-more-screen.tsx` draws it.
 *
 * This file draws and decides nothing. `garden/plant.ts` answers what the plant
 * is, and every sentence on the screen comes from a copy module.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      gap: tokens.space.lg,
      paddingBottom: tokens.layout.screenGutter,
    },
    // A block and its heading, at the step the space's own list puts between a
    // heading and the first row under it.
    group: {
      gap: tokens.space.xs,
    },
    // The heading over the jobs. `labelSmall`, which is what the space and the
    // index both draw a group heading at and is the type floor.
    heading: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    // The stated count and the act under it, at the step this system puts
    // between a thing and the control that changes it. It is one block rather
    // than two children of the body, because the control is what that row's
    // answer is changed by and the body's own step would read it as a third
    // block of the screen.
    plants: {
      gap: tokens.space.sm,
    },
    // What the screen says rather than lists: the sentence where nothing is
    // asking, and the two days a sowing is waiting on.
    sentence: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    // Where the plant stands, under the bar that names the plant. The bed is
    // named even though the gardener arrived from it; `plantStandsIn` says why.
    stands: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
    },
    // The cards under the heading, at the gap the day stacks its own at.
    tasks: {
      gap: tokens.space.sm,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * What is open on this plant today, or the sentence saying nothing is.
 *
 * Every job rather than the day's first few, because this screen does not pace
 * the work: the Tasks screen is what decides how much a gardener is asked for in
 * a morning, and this is where they came to find out what one plant wants.
 *
 * **The cards are read here and answered on the Tasks tab**, so none of them
 * carries a press. The task detail view is pushed over the day rather than over
 * this tab, and `day/use-answering.ts` is the one path an answer takes; a second
 * door into it from here would be a second answer path to keep in step.
 *
 * @param props.plant - The plant, as a value.
 * @param props.at - The instant every window state on the cards is derived at.
 * @param props.units - The gardener's two unit settings.
 */
function AskingView({
  plant,
  at,
  units,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.group}>
      <Text style={styles.heading}>{TASKS}</Text>
      {plant.tasks.length === 0 ? (
        <Text style={styles.sentence}>{NOTHING_ASKING_FOR_THIS_PLANT}</Text>
      ) : (
        <View style={styles.tasks}>
          {plant.tasks.map((task) => (
            <TaskCard at={at} key={task.id} task={task} units={units} />
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * How many plants stand in this group, and the one way to add to them.
 *
 * A name and its answer, which is the shape every settings row in this product
 * takes since 6 September 2026: the crop names itself and the number stands
 * beside it, so the count is read at a glance rather than counted off a pair of
 * targets. The row opens nothing, because the answer is changed by the control
 * under it rather than by pressing the statement of it.
 *
 * @param props.plant - The plant, for the crop's own name and the count.
 * @param props.onAddMore - What the control opens, which is the form that says
 *        whether that many more will fit before it commits.
 */
function PlantsView({
  plant,
  onAddMore,
}: {
  readonly plant: PlantDetail;
  readonly onAddMore: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.plants}>
      <PickGroup label={PLANTS} rows={[{ label: plant.cropName, value: String(plant.count) }]} />
      <OutlineButton label={ADD_MORE} onPress={onAddMore} />
    </View>
  );
}

/**
 * The thing in the bed this plant stands in, and the way into its own settings.
 *
 * The captain asked for container settings on this view and firstmate settled
 * how: reach the routes that already exist rather than building a second
 * surface. So it is one row carrying the chevron into the container's own
 * screen, and what it says about the container is what the bed's own list of
 * containers says about it; `containerRowFor` is where that caption is written.
 *
 * Absent rather than empty where the bed does not hold the container, which is a
 * garden `gardenSpaceSchema` has already refused: a row promising a destination
 * is drawn only where the destination exists.
 *
 * @param props.plant - The plant, for the container it names.
 * @param props.onOpenContainer - What the row opens.
 */
function ContainerView({
  plant,
  onOpenContainer,
}: {
  readonly plant: PlantDetail;
  readonly onOpenContainer: (containerId: string) => void;
}): React.JSX.Element | null {
  const container = plant.container;
  if (container === null) return null;
  return (
    <PickGroup
      label={CONTAINER}
      rows={[
        {
          label: container.label,
          caption: container.caption,
          hint: SEE_WHAT_THIS_CONTAINER_IS,
          onOpen: () => {
            onOpenContainer(container.containerId);
          },
        },
      ]}
    />
  );
}

/**
 * The screen a plant row opens.
 *
 * @param props.plant - The plant, as a value.
 * @param props.at - The instant every window state on it is derived at.
 * @param props.units - The gardener's two unit settings, which every figure is
 *        written in.
 * @param props.onAddMore - Opens the form that adds more of this plant.
 * @param props.onOpenContainer - Opens the settings of the container it stands in.
 * @param props.onBack - The way back to the bed.
 */
export function PlantScreen({
  plant,
  at,
  units,
  onAddMore,
  onOpenContainer,
  onBack,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onAddMore: () => void;
  readonly onOpenContainer: (containerId: string) => void;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    // The plant's own words from the row that opened it, and never the crop's
    // name a second time: a gardener who tapped a row reading `Radish, 12` and
    // met a screen headed something else would be reading two claims about one
    // plant. See `PlantDetail.label`.
    <PushedScreen backLabel={BACK_FROM_PLANT} listed onBack={onBack} title={plant.label}>
      <View style={styles.body}>
        <Text style={styles.stands}>
          {plantStandsIn(plant.spaceName, plant.container?.label ?? null)}
        </Text>
        <AskingView at={at} plant={plant} units={units} />
        {plant.waiting === null ? null : (
          <Text style={styles.sentence}>{plant.waiting.sentence}</Text>
        )}
        <PlantsView onAddMore={onAddMore} plant={plant} />
        <ContainerView onOpenContainer={onOpenContainer} plant={plant} />
      </View>
    </PushedScreen>
  );
}
