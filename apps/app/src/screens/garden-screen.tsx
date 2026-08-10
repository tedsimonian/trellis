import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { GARDEN_HEADING } from '../garden/copy';
import type { SpaceRung } from '../garden/scale';
import type { GardenScreen as GardenScreenValue, SpaceView } from '../garden/screen';
import { useGarden, type GardenHandle } from '../garden/use-garden';
import { textStyle, useScheme, useThemed } from '../theme';
import { BackIcon } from '../ui/icons';
import { Pressable } from '../ui/pressable';
import { SpaceCarousel } from '../ui/garden/space-carousel';
import { SpaceIndex } from '../ui/garden/space-index';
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
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The one step-up in this product. Every other destination is a tab, which
    // is arrived at rather than returned from.
    back: {
      alignItems: 'center',
      alignSelf: 'flex-start',
      flexDirection: 'row',
      gap: tokens.space['2xs'],
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    backLabel: {
      ...textStyle('bodyLarge'),
      color: color('action.quietLabel', scheme),
    },
    backPressed: {
      backgroundColor: color('bg.sunken', scheme),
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

/** The way back up to the index, drawn only where there is an index to go to. */
function BackToIndex({ onPress }: { readonly onPress: () => void }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
    >
      <BackIcon color={color('action.quietLabel', scheme)} size={tokens.icon.size.md} />
      <Text style={styles.backLabel}>{GARDEN_HEADING}</Text>
    </Pressable>
  );
}

/**
 * Whether a space was arrived at from the index and can therefore be left for it.
 *
 * The two bottom rungs have no index to step back up to, because the tab opens
 * on the space itself.
 */
function steppable(rung: SpaceRung): boolean {
  return rung === 'index' || rung === 'searchableIndex';
}

/**
 * One space, with whatever way out of it the ladder gives.
 *
 * @param props.screen - The whole screen, for the rung and the carousel.
 * @param props.space - The space being looked at.
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 * @param props.garden - The three ways the gardener can change any of it.
 */
function OpenSpace({
  screen,
  space,
  units,
  garden,
}: {
  readonly screen: GardenScreenValue;
  readonly space: SpaceView;
  readonly units: UnitPreferences;
  readonly garden: GardenHandle;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.page}>
      <ScrollView>
        {steppable(screen.rung) ? <BackToIndex onPress={garden.openIndex} /> : null}
        <SpaceViewBody at={screen.at} onMark={garden.mark} space={space} units={units} />
      </ScrollView>
      {screen.carousel === null ? null : (
        <View style={styles.carousel}>
          <SpaceCarousel cards={screen.carousel} onOpen={garden.open} />
        </View>
      )}
    </View>
  );
}

/**
 * The Garden tab.
 *
 * @param props.units - The gardener's two unit settings, which every figure is written in.
 */
export function GardenScreen({ units }: { readonly units: UnitPreferences }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const garden = useGarden(units);
  const screen = garden.screen;

  // No skeleton, ever. The garden is a bundled module, so the only read is what
  // the gardener has marked, and it takes a frame.
  if (screen === null) return <View style={styles.page} />;

  if (screen.index !== null) {
    return <SpaceIndex index={screen.index} onOpen={garden.open} plantings={garden.plantings} />;
  }
  if (screen.space === null) return <View style={styles.page} />;
  return <OpenSpace garden={garden} screen={screen} space={screen.space} units={units} />;
}
