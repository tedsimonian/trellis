import { color, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, View } from 'react-native';

import { SETTINGS_FOR_THIS_SPACE, UP_TO_GARDEN } from '../garden/copy';
import type { NameTarget } from '../garden/naming';
import type { GardenScreen as GardenScreenValue, SpaceView } from '../garden/screen';
import { useGarden, type GardenHandle } from '../garden/use-garden';
import { useThemed } from '../theme';
import { AppBar, GlyphControl, UpPill } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { SpaceIndex } from '../ui/garden/space-index';
import { SpaceViewBody } from '../ui/garden/space-view';
import { BackIcon, EditIcon, GearIcon } from '../ui/icons';
import { useTabBottomInset } from '../ui/screen-edges';

/**
 * The Garden tab: the gardener's own place, drawn.
 *
 * It answers what have I got and never what should I do next, which is the
 * Tasks screen's question. Two shapes, and which one the tab opens on is a count
 * rather than a preference: a garden of one space opens on that space, and every
 * garden above it opens on the overview, which is a card per space. That is the
 * captain's playtest of 11 September 2026, and the single-space case is routed
 * rather than drawn as a list of one, so nobody pays a click to reach the only
 * bed they have.
 *
 * **The overview is the one way in to adding a space**, from the same playtest:
 * "remove '+ add a space' button since we are now showing that add a space
 * button on the garden overview section". So the row under a space is gone, the
 * overview holds the card that adds one among the cards that open one, and the
 * up control in a space's bar is drawn at every count rather than only where the
 * tab opened on the overview. A garden of one is the count that turns on: it
 * opens on its bed, and without a way up from that bed it would be a garden that
 * could never grow. `opensOnIndex` in `garden/screen.ts` is the other half of
 * it.
 */

/**
 * Every screen this tab can push, as one value.
 *
 * The tab and the space it opens hand on exactly the same set, so it is stated
 * once and passed on whole: two lists of the same callbacks are two places for
 * the next one to be added to only one of them.
 */
export interface GardenWaysOut {
  /**
   * What a card of the list of what is growing here opens.
   *
   * The plant, on a screen of its own. It is a route rather than a sheet over
   * the bed, because what it answers is what this plant is and how it is doing
   * rather than one figure: see `screens/plant-screen.tsx`.
   */
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
  /** What the one control that leads to setting a space up opens. */
  readonly onOpenSetup: (spaceId: string) => void;
  /**
   * What the pencil beside a space's own title opens.
   *
   * The captain asked for it there on 11 September 2026: "have the title
   * editable by having an edit icon next to the header as well". It is the one
   * answer about a bed that keeps a door outside the settings screen, because
   * the title is the answer and a control beside it is what says so.
   */
  readonly onOpenName: (target: NameTarget) => void;
  /**
   * What the gear at the end of a space's bar opens, which is everything the
   * gardener wrote about this bed.
   *
   * The captain asked for the gear on 11 September 2026: "Remove the 'This
   * space', and put all of those options into a settings view, and show a gear
   * icon in the top right corner that opens the settings for that garden space."
   *
   * The confirmation that takes a bed out is reached from there rather than from
   * here as of 24 August 2026: `garden-space-settings.html` draws the block with
   * this row last and no delete row on it, and puts deleting in that screen's
   * own `Resting and removing` group, so the act has one door.
   */
  readonly onOpenSettings: (spaceId: string) => void;
  /** What the card that adds a space, on the overview, opens. */
  readonly onAddSpace: () => void;
  /** What the control at the foot of a space opens. */
  readonly onAddPlanting: (spaceId: string) => void;
  /**
   * What the control under that one opens, which describes a new container.
   *
   * It is the same flow the list of what a bed holds opens, reached from the bed
   * itself because the captain found the act three presses deep on 11 September
   * 2026; `ADD_A_CONTAINER` in `garden/copy.ts` carries the whole of that.
   */
  readonly onAddContainer: (spaceId: string) => void;
}

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one block the tab is drawn in: the bar, the list of plants and the
    // controls under it all take the same left edge and the same width. Nothing
    // on the tab reaches past the gutter any more; the drawn scene was the one
    // thing that did, and it went on 3 September 2026.
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * One space, with the way back up to the overview and the two controls that act
 * on the bed itself.
 *
 * @param props.space - The space being looked at.
 * @param props.garden - The ways the gardener can change any of it.
 * @param props.waysOut - Every screen this tab can push, carried as one value
 *        rather than as one prop each, because the tab and the space it opens
 *        hand on exactly the same set and two lists of them would drift apart.
 */
function OpenSpace({
  space,
  garden,
  waysOut,
}: {
  readonly space: SpaceView;
  readonly garden: GardenHandle;
  readonly waysOut: GardenWaysOut;
}): React.JSX.Element {
  const { onOpenPlant, onOpenSetup, onOpenName, onOpenSettings, onAddPlanting, onAddContainer } =
    waysOut;
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <AppBar
          // Drawn at every count, including the garden of one that the tab opens
          // straight onto: the overview is where a space is added from, so a
          // bed with no way up from it is a garden that can never grow.
          leading={<UpPill glyph={BackIcon} label={UP_TO_GARDEN} onPress={garden.openIndex} />}
          meta={space.meta}
          title={space.name}
          titleControl={
            <GlyphControl
              glyph={EditIcon}
              label={space.nameRow.hint}
              onPress={() => {
                onOpenName(space.nameRow.target);
              }}
            />
          }
          trailing={
            <GlyphControl
              glyph={GearIcon}
              label={SETTINGS_FOR_THIS_SPACE}
              onPress={() => {
                onOpenSettings(space.spaceId);
              }}
            />
          }
        />
        <ScrollView>
          <SpaceViewBody
            onAddContainer={() => {
              onAddContainer(space.spaceId);
            }}
            onAddPlanting={() => {
              onAddPlanting(space.spaceId);
            }}
            // The card names the plant and this names the bed it stands in,
            // because a plant is reached through the space that holds it: the
            // route carries both, exactly as every other write about a planting
            // does.
            onOpenPlant={(plantingId) => {
              onOpenPlant(space.spaceId, plantingId);
            }}
            onOpenSetup={() => {
              onOpenSetup(space.spaceId);
            }}
            onStartAgain={() => {
              garden.startAgain(space.spaceId);
            }}
            space={space}
          />
        </ScrollView>
      </ContentBlock>
    </View>
  );
}

/**
 * The Garden tab.
 *
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 * @param props - Every way out of the tab besides the units, which is
 *        `GardenWaysOut`: each one is a screen pushed over this tab rather than
 *        a further shape of it, except the confirmation, which is pushed over
 *        the whole shell.
 */
export function GardenScreen({
  units,
  ...waysOut
}: {
  readonly units: UnitPreferences;
} & GardenWaysOut): React.JSX.Element {
  const styles = useThemed(THEMES);
  const garden = useGarden(units);
  const screen: GardenScreenValue | null = garden.screen;

  // No skeleton, ever. The garden is a bundled module, so the only read is what
  // the gardener has marked, and it takes a frame.
  if (screen === null) return <View style={styles.page} />;

  if (screen.index !== null) {
    return (
      <SpaceIndex
        index={screen.index}
        onAdd={waysOut.onAddSpace}
        onFind={garden.find}
        onOpen={garden.open}
        plantings={garden.plantings}
        search={screen.search}
      />
    );
  }
  if (screen.space === null) return <View style={styles.page} />;
  return <OpenSpace garden={garden} space={screen.space} waysOut={waysOut} />;
}
