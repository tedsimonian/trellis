import { color, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  ADD_A_CONTAINER,
  ADD_A_PLANT,
  ADD_TO_THIS_SPACE,
  CLOSE_THIS_MENU,
  EDIT_NOT_SAVED_HEADING,
  EDIT_NOT_SAVED_SENTENCE,
  SETTINGS_FOR_THIS_SPACE,
  UP_TO_GARDEN,
} from '../garden/copy';
import { useEditRefused } from '../garden/edit-refusal';
import type { NameTarget } from '../garden/naming';
import type { GardenScreenModel, SpaceView } from '../garden/garden-screen-model';
import { useGarden, type GardenHandle } from '../garden/use-garden';
import { useThemed } from '../ui/theme';
import { ActionSheet } from '../ui/action-sheet';
import {
  BarActions,
  GlyphControl,
  PinnedBar,
  ScrollTitle,
  UpPill,
  useTitleCollapse,
} from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { SpaceIndex } from '../garden/space-index';
import { SpaceViewBody } from '../garden/space-view';
import { ScrollToShownProvider, type ShownKey } from '../garden/scroll-to-shown';
import { BackIcon, EditIcon, GearIcon, PlusIcon } from '../ui/icons';
import { StandingFailure } from '../message/statements';
import { useTabBottomInset } from '../ui/screen-edges';
import { ScrollEdge, useScrollEdges } from '../ui/scroll-edge';
import { useSnackbarClearance } from '../ui/snackbar';
import { useHardwareBack } from '../ui/use-hardware-back';

export interface GardenWaysOut {
  readonly onOpenSpace: (spaceId: string) => void;
  readonly onOpenContainer: (spaceId: string, containerId: string) => void;
  readonly onOpenPlant: (spaceId: string, plantingId: string) => void;
  readonly onOpenName: (target: NameTarget) => void;
  readonly onOpenSettings: (spaceId: string) => void;
  readonly onAddSpace: () => void;
  readonly onAddPlanting: (spaceId: string, containerId?: string) => void;
  readonly onAddContainer: (spaceId: string) => void;
  readonly onResume: (spaceId: string) => void;
  readonly onOpenSetup: (spaceId: string) => void;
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

type Addition = 'plant' | 'container';

function AddControl({
  waysOut,
  spaceId,
}: {
  readonly waysOut: GardenWaysOut;
  readonly spaceId: string;
}): React.JSX.Element {
  const [choosing, setChoosing] = useState(false);
  const add = (which: Addition): void => {
    setChoosing(false);
    if (which === 'plant') waysOut.onAddPlanting(spaceId);
    else waysOut.onAddContainer(spaceId);
  };
  return (
    <>
      <GlyphControl
        glyph={PlusIcon}
        label={ADD_TO_THIS_SPACE}
        onPress={() => {
          setChoosing(true);
        }}
      />
      {choosing ? (
        <ActionSheet
          actions={[
            { action: 'plant', label: ADD_A_PLANT },
            { action: 'container', label: ADD_A_CONTAINER },
          ]}
          dismissLabel={CLOSE_THIS_MENU}
          heading={ADD_TO_THIS_SPACE}
          onDismiss={() => {
            setChoosing(false);
          }}
          onPick={add}
        />
      ) : null}
    </>
  );
}

function OpenSpace({
  space,
  waysOut,
  onUp,
  show,
}: {
  readonly space: SpaceView;
  readonly waysOut: GardenWaysOut;
  readonly onUp: () => void;
  readonly show: ShownKey | null;
}): React.JSX.Element {
  const {
    onAddPlanting,
    onOpenContainer,
    onOpenPlant,
    onOpenName,
    onOpenSettings,
    onOpenSetup,
    onResume,
  } = waysOut;
  const styles = useThemed(THEMES);
  const tabInset = useTabBottomInset();
  const edges = useScrollEdges();
  const refused = useEditRefused();
  const scroll = useRef<ScrollView>(null);
  const content = useRef<View>(null);
  const [edgeInWindow, setEdgeInWindow] = useState<number | null>(null);
  const clearance = useSnackbarClearance(edgeInWindow);
  const { collapsed, onScroll, onTitleLayout } = useTitleCollapse();
  const onViewport = useCallback(() => {
    scroll.current?.getNativeScrollRef()?.measureInWindow((_x, y, _width, height) => {
      setEdgeInWindow(y + height);
    });
  }, []);
  const scrollTarget = useMemo(
    () => (show === null ? null : { scroll, content, shown: show, clearance }),
    [show, clearance],
  );
  return (
    <View style={[styles.page, { paddingBottom: tabInset }]}>
      <ContentBlock style={styles.block}>
        <PinnedBar
          collapsed={collapsed}
          leading={<UpPill glyph={BackIcon} iconAtLargeText label={UP_TO_GARDEN} onPress={onUp} />}
          title={space.name}
          trailing={
            <BarActions>
              <AddControl spaceId={space.spaceId} waysOut={waysOut} />
              <GlyphControl
                glyph={GearIcon}
                label={SETTINGS_FOR_THIS_SPACE}
                onPress={() => {
                  onOpenSettings(space.spaceId);
                }}
              />
            </BarActions>
          }
        />
        <ScrollEdge shown={edges.above} />
        <ScrollView
          {...edges.scrollProps}
          onLayout={(event) => {
            edges.scrollProps.onLayout(event);
            onViewport();
          }}
          onScroll={(event) => {
            edges.scrollProps.onScroll(event);
            onScroll(event);
          }}
          ref={scroll}
        >
          <ScrollToShownProvider value={scrollTarget}>
            <View collapsable={false} ref={content}>
              <ScrollTitle
                meta={space.meta}
                onLayout={onTitleLayout}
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
              />
              {refused.has(space.spaceId) ? (
                <View accessibilityLiveRegion="polite">
                  <StandingFailure
                    heading={EDIT_NOT_SAVED_HEADING}
                    sentence={EDIT_NOT_SAVED_SENTENCE}
                  />
                </View>
              ) : null}
              <SpaceViewBody
                onOpenContainer={(containerId) => {
                  onOpenContainer(space.spaceId, containerId);
                }}
                onAddPlant={(containerId) => {
                  onAddPlanting(space.spaceId, containerId);
                }}
                onOpenSetup={onOpenSetup}
                onOpenPlant={(plantingId) => {
                  onOpenPlant(space.spaceId, plantingId);
                }}
                onStartAgain={() => {
                  onResume(space.spaceId);
                }}
                space={space}
              />
            </View>
            <View style={{ height: clearance }} />
          </ScrollToShownProvider>
        </ScrollView>
      </ContentBlock>
    </View>
  );
}

function Shown({
  garden,
  screen,
  onLeave,
  waysOut,
  show,
}: {
  readonly garden: GardenHandle;
  readonly screen: GardenScreenModel;
  readonly onLeave: (() => void) | null;
  readonly waysOut: GardenWaysOut;
  readonly show: ShownKey | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (screen.index !== null) {
    return (
      <SpaceIndex
        index={screen.index}
        onAdd={waysOut.onAddSpace}
        onFind={garden.find}
        onOpen={waysOut.onOpenSpace}
        plants={garden.plants}
        search={screen.search}
      />
    );
  }
  if (screen.space === null) return <View style={styles.page} />;
  return (
    <OpenSpace
      onUp={onLeave ?? garden.openIndex}
      show={show}
      space={screen.space}
      waysOut={waysOut}
    />
  );
}

export function GardenScreen({
  units,
  openSpaceId,
  show = null,
  onLeave,
  ...waysOut
}: {
  readonly units: UnitPreferences;
  readonly openSpaceId: string | null;
  readonly show?: ShownKey | null;
  readonly onLeave: (() => void) | null;
} & GardenWaysOut): React.JSX.Element {
  const styles = useThemed(THEMES);
  const garden = useGarden(units, openSpaceId);
  const screen: GardenScreenModel | null = garden.screen;
  const showsSpace = screen !== null && screen.index === null && screen.space !== null;
  useHardwareBack(onLeave ?? (showsSpace ? garden.openIndex : null));

  if (screen === null) return <View style={styles.page} />;
  return <Shown garden={garden} onLeave={onLeave} screen={screen} show={show} waysOut={waysOut} />;
}
