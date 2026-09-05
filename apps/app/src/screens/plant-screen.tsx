import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { StyleSheet, Text, View } from 'react-native';

import {
  ASKING_TODAY,
  BACK_FROM_PLANT,
  NOTHING_ASKING_FOR_THIS_PLANT,
  ONE_FEWER,
  ONE_MORE,
  plantStandsIn,
} from '../garden/copy';
import { GROUP_STEP, stepIsSpent } from '../garden/group';
import type { PlantDetail } from '../garden/plant';
import { HOW_MANY } from '../onboarding/copy';
import { textStyle, useThemed } from '../theme';
import { CountedField } from '../ui/counted-field';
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
 * The order is an argument rather than a layout. Where the plant stands comes
 * first, because a pushed screen has to stand on its own. What is asking today
 * comes next, because it is what a gardener who tapped a plant came to read.
 * What the calendar is holding the sowing for follows it, because it is the same
 * question answered by the almanac rather than by the day. The count is last,
 * because it is the one thing on the screen the gardener changes rather than
 * reads, and every reading it might change their mind with is above it.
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
    // The question over the counted field. `titleMedium`, whose stated use is a
    // heading inside something else, and deliberately not the `displayHeader`
    // the sheet drew it at: that step is a surface's own header, and the bar
    // over this screen is already carrying one.
    question: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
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
      <Text style={styles.heading}>{ASKING_TODAY}</Text>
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
 * How many plants stand in this group, and the one press that moves it.
 *
 * The question is the one the product already asks about a count, setting up's
 * own `How many`, and the crop names itself under the number, so nothing here is
 * a second wording of a settled question. It read `How many of them?` until the
 * captain's playtest of 5 September 2026 took the question mark off every label
 * in setting up, and this label is imported from `onboarding/copy.ts` rather
 * than written again, so it moved with it.
 *
 * @param props.plant - The plant, for the count and the crop's own name.
 * @param props.onCount - How far a press moves it, handed on as a step.
 */
function CountView({
  plant,
  onCount,
}: {
  readonly plant: PlantDetail;
  readonly onCount: (step: number) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.group}>
      <Text style={styles.question}>{HOW_MANY}</Text>
      <CountedField
        fewerDisabled={stepIsSpent(plant.count, -GROUP_STEP)}
        fewerLabel={ONE_FEWER}
        moreLabel={ONE_MORE}
        noun={plant.cropName}
        onFewer={() => {
          onCount(-GROUP_STEP);
        }}
        onMore={() => {
          onCount(GROUP_STEP);
        }}
        value={plant.count}
      />
    </View>
  );
}

/**
 * The screen a plant row opens.
 *
 * @param props.plant - The plant, as a value.
 * @param props.at - The instant every window state on it is derived at.
 * @param props.units - The gardener's two unit settings, which every figure is
 *        written in.
 * @param props.onCount - How far one press of the counted field moves the count.
 * @param props.onBack - The way back to the bed.
 */
export function PlantScreen({
  plant,
  at,
  units,
  onCount,
  onBack,
}: {
  readonly plant: PlantDetail;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onCount: (step: number) => void;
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
        <Text style={styles.stands}>{plantStandsIn(plant.spaceName, plant.where)}</Text>
        <AskingView at={at} plant={plant} units={units} />
        {plant.waiting === null ? null : (
          <Text style={styles.sentence}>{plant.waiting.sentence}</Text>
        )}
        <CountView onCount={onCount} plant={plant} />
      </View>
    </PushedScreen>
  );
}
