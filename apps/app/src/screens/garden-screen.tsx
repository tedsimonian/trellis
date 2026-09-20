import { color, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  EDIT_NOT_SAVED_HEADING,
  EDIT_NOT_SAVED_SENTENCE,
  SETTINGS_FOR_THIS_SPACE,
  UP_TO_GARDEN,
} from '../garden/copy';
import { useEditRefused } from '../garden/edit-refusal';
import type { NameTarget } from '../garden/naming';
import type { GardenScreen as GardenScreenValue, SpaceView } from '../garden/screen';
import { useGarden, type GardenHandle } from '../garden/use-garden';
import { useThemed } from '../ui/theme';
import { AppBar, GlyphControl, UpPill } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { SpaceIndex } from '../ui/garden/space-index';
import { SpaceViewBody } from '../ui/garden/space-view';
import { BackIcon, EditIcon, GearIcon } from '../ui/icons';
import { StandingFailure } from '../ui/statements';
import { useTabBottomInset } from '../ui/screen-edges';

export interface GardenWaysOut {
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
  readonly onOpenSetup: (spaceId: string) => void;
  readonly onOpenName: (target: NameTarget) => void;
  readonly onOpenSettings: (spaceId: string) => void;
  readonly onAddSpace: () => void;
  readonly onAddPlanting: (spaceId: string) => void;
  readonly onAddContainer: (spaceId: string) => void;
}

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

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
  const refused = useEditRefused();
  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <AppBar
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
          {refused.has(space.spaceId) ? (
            <View accessibilityLiveRegion="polite">
              <StandingFailure
                heading={EDIT_NOT_SAVED_HEADING}
                sentence={EDIT_NOT_SAVED_SENTENCE}
              />
            </View>
          ) : null}
          <SpaceViewBody
            onAddContainer={() => {
              onAddContainer(space.spaceId);
            }}
            onAddPlanting={() => {
              onAddPlanting(space.spaceId);
            }}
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

export function GardenScreen({
  units,
  ...waysOut
}: {
  readonly units: UnitPreferences;
} & GardenWaysOut): React.JSX.Element {
  const styles = useThemed(THEMES);
  const garden = useGarden(units);
  const screen: GardenScreenValue | null = garden.screen;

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
