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
 * @param props.onOpenPurpose - What the purpose row in the block at the foot opens.
 * @param props.onOpenName - What a naming row in the same block opens.
 * @param props.onRemoveSpace - What the last row of the same block opens.
 * @param props.onAddSpace - What the last card in the row opens.
 * @param props.onAddPlanting - What the control under the roll call opens.
 */
function OpenSpace({
  screen,
  space,
  units,
  garden,
  onOpenPurpose,
  onOpenName,
  onRemoveSpace,
  onAddSpace,
  onAddPlanting,
}: {
  readonly screen: GardenScreenValue;
  readonly space: SpaceView;
  readonly units: UnitPreferences;
  readonly garden: GardenHandle;
  readonly onOpenPurpose: (spaceId: string) => void;
  readonly onOpenName: (target: NameTarget) => void;
  readonly onRemoveSpace: (spaceId: string) => void;
  readonly onAddSpace: () => void;
  readonly onAddPlanting: (spaceId: string) => void;
}): React.JSX.Element {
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
            onRemove={() => {
              onRemoveSpace(space.spaceId);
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
 * @param props.onOpenPurpose - What the last row of the block at the foot of a
 *        space opens, which is a screen pushed over this tab rather than a
 *        fourth shape of it.
 * @param props.onOpenName - What a naming row in the same block opens, which is
 *        a screen pushed over this tab for the same reason.
 * @param props.onRemoveSpace - What the last row of the same block opens, which
 *        is the confirmation, and it is pushed over the whole shell rather than
 *        over this tab: `component-confirm-destructive.html` gives it the screen
 *        with nothing else on it, so it has to cover the bar and the rail too.
 * @param props.onAddSpace - What the last card in the row under the plot opens,
 *        and what the control at the foot of the index opens, which is a screen
 *        pushed over this tab for the same reason.
 * @param props.onAddPlanting - What the control under the roll call opens, which
 *        is a screen pushed over this tab for the same reason again.
 */
export function GardenScreen({
  units,
  onOpenPurpose,
  onOpenName,
  onRemoveSpace,
  onAddSpace,
  onAddPlanting,
}: {
  readonly units: UnitPreferences;
  readonly onOpenPurpose: (spaceId: string) => void;
  readonly onOpenName: (target: NameTarget) => void;
  readonly onRemoveSpace: (spaceId: string) => void;
  readonly onAddSpace: () => void;
  readonly onAddPlanting: (spaceId: string) => void;
}): React.JSX.Element {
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
        onAdd={onAddSpace}
        onOpen={garden.open}
        plantings={garden.plantings}
      />
    );
  }
  if (screen.space === null) return <View style={styles.page} />;
  return (
    <OpenSpace
      garden={garden}
      onAddPlanting={onAddPlanting}
      onAddSpace={onAddSpace}
      onOpenName={onOpenName}
      onOpenPurpose={onOpenPurpose}
      onRemoveSpace={onRemoveSpace}
      screen={screen}
      space={screen.space}
      units={units}
    />
  );
}
