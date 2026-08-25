import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, View } from 'react-native';

import { UP_TO_GARDEN } from '../garden/copy';
import { groupNamed } from '../garden/group';
import type { NameTarget } from '../garden/naming';
import type { SpaceRung } from '../garden/scale';
import type { GardenScreen as GardenScreenValue, SpaceView } from '../garden/screen';
import { useGarden, type GardenHandle } from '../garden/use-garden';
import { useThemed } from '../theme';
import { AppBar, UpPill } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { useTabBottomInset } from '../ui/screen-edges';
import { BackIcon } from '../ui/icons';
import { SpaceCarousel } from '../ui/garden/space-carousel';
import { SpaceIndex } from '../ui/garden/space-index';
import { GroupCountSheet } from '../ui/garden/group-count-sheet';
import { SpaceViewBody } from '../ui/garden/space-view';

/**
 * The Garden tab: the gardener's own place, drawn.
 *
 * It answers what have I got and never what should I do next, which is the
 * Tasks screen's question. Two shapes, and which one the tab opens on is a count
 * rather than a preference: below four spaces the tab opens on a space, with the
 * carousel underneath it where there is more than one; from four upward it opens
 * on the garden index, because three cards and the add card fill the carousel
 * row exactly and a space you have to scroll to find is a space you forget you
 * have.
 *
 * Both shapes carry the way in to adding a space, and that is the one thing
 * neither may drop: the row holds the add card and the index holds the outlined
 * control at its foot. Which shape is drawn is not the rung alone, because a
 * garden whose open space cannot be found falls to the index on any rung, so
 * neither surface may lean on the other for it.
 */

/**
 * Every screen this tab can push, as one value.
 *
 * The tab and the space it opens hand on exactly the same set, so it is stated
 * once and passed on whole: two lists of the same five callbacks are two places
 * for the next one to be added to only one of them.
 */
export interface GardenWaysOut {
  /** What the purpose row in the block at the foot of a space opens. */
  readonly onOpenPurpose: (spaceId: string) => void;
  /** What a naming row in the same block opens. */
  readonly onOpenName: (target: NameTarget) => void;
  /**
   * What the last row of the same block opens, which is what this bed is.
   *
   * The confirmation that takes a bed out is reached from there rather than from
   * here as of 24 August 2026: `garden-space-settings.html` draws the block with
   * this row last and no delete row on it, and puts deleting in that screen's
   * own `Resting and removing` group, so the act has one door.
   */
  readonly onOpenSettings: (spaceId: string) => void;
  /**
   * What the last card in the row under the plot opens, and what the control at
   * the foot of the index opens.
   */
  readonly onAddSpace: () => void;
  /** What the control under the roll call opens. */
  readonly onAddPlanting: (spaceId: string) => void;
}

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one block the tab is drawn in: the bar, the drawing, the words under
    // it and the carousel all take the same left edge and the same width. The
    // drawing is the one thing inside it that runs wider than the prose, and it
    // takes its own inset rather than a gutter; see `plot-scene.tsx`.
    block: {
      flex: 1,
    },
    carousel: {
      borderTopColor: color('border.hairline', scheme),
      borderTopWidth: tokens.border.hairline,
      paddingVertical: tokens.space.sm,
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
 * Whether a space was arrived at from the index and can therefore be left for it.
 *
 * The two bottom rungs have no index to step back up to, because the tab opens
 * on the space itself.
 */
function steppable(rung: SpaceRung): boolean {
  return rung === 'index' || rung === 'largeIndex';
}

/**
 * The counted field over one space, or nothing while none is open.
 *
 * Its own component rather than two more branches on the space, because what it
 * is deciding is a different question: the space asks which shape of the ladder
 * it is on, and this asks whether a group is being counted. Naming the second
 * question keeps each one legible on its own.
 *
 * The group is looked up again on every render rather than held, so a sheet left
 * open across a rebuilt garden closes itself instead of standing over a planting
 * the season no longer holds.
 *
 * @param props.space - The space the sheet is over, which is where the group is found.
 * @param props.garden - Which group is open, and what a press of the field does.
 */
function CountedFieldSheet({
  space,
  garden,
}: {
  readonly space: SpaceView;
  readonly garden: GardenHandle;
}): React.JSX.Element | null {
  const counted = garden.counting === null ? null : groupNamed(space.groups, garden.counting);
  if (counted === null) return null;
  return (
    <GroupCountSheet
      group={counted}
      onCount={(plantingId, step) => {
        garden.count(space.spaceId, plantingId, step);
      }}
      onDismiss={garden.closeCount}
    />
  );
}

/**
 * One space, with whatever way out of it the ladder gives.
 *
 * @param props.screen - The whole screen, for the rung and the carousel.
 * @param props.space - The space being looked at.
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 * @param props.garden - The three ways the gardener can change any of it.
 * @param props.waysOut - Every screen this tab can push, carried as one value
 *        rather than as five props, because the tab and the space it opens hand
 *        on exactly the same set and two lists of them would drift apart.
 */
function OpenSpace({
  screen,
  space,
  units,
  garden,
  waysOut,
}: {
  readonly screen: GardenScreenValue;
  readonly space: SpaceView;
  readonly units: UnitPreferences;
  readonly garden: GardenHandle;
  readonly waysOut: GardenWaysOut;
}): React.JSX.Element {
  const { onOpenPurpose, onOpenName, onOpenSettings, onAddSpace, onAddPlanting } = waysOut;
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <AppBar
          leading={
            steppable(screen.rung) ? (
              <UpPill glyph={BackIcon} label={UP_TO_GARDEN} onPress={garden.openIndex} />
            ) : null
          }
          meta={space.shortlist ?? space.meta}
          title={space.name}
          trailing={null}
        />
        <ScrollView>
          <SpaceViewBody
            at={screen.at}
            onAddPlanting={() => {
              onAddPlanting(space.spaceId);
            }}
            // The card names the plant and this names the bed it stands in,
            // because the mark is written onto the planting in the gardener's
            // own garden rather than into a store of this tab's own.
            onMark={(plantingId, current) => {
              garden.mark(space.spaceId, plantingId, current);
            }}
            onOpenGroup={garden.openCount}
            onOpenName={onOpenName}
            onOpenPurpose={() => {
              onOpenPurpose(space.spaceId);
            }}
            onOpenSettings={() => {
              onOpenSettings(space.spaceId);
            }}
            onStartAgain={() => {
              garden.startAgain(space.spaceId);
            }}
            space={space}
            units={units}
          />
        </ScrollView>
        {screen.carousel === null ? null : (
          <View style={styles.carousel}>
            <SpaceCarousel cards={screen.carousel} onAdd={onAddSpace} onOpen={garden.open} />
          </View>
        )}
      </ContentBlock>
      <CountedFieldSheet garden={garden} space={space} />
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
  const screen = garden.screen;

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
  return (
    <OpenSpace
      garden={garden}
      screen={screen}
      space={screen.space}
      units={units}
      waysOut={waysOut}
    />
  );
}
