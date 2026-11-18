import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useRef } from 'react';
import { useShortWindow, useTextScale } from '../../layout/use-width';
import { ScrollView, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { StepProgress } from './onboarding-flow';
import { GlyphControl } from '../../ui/app-bar';
import { BackIcon } from '../../ui/icons';
import { BACK } from '../../ui/copy';
import { textStyle, useThemed } from '../../ui/theme';
import { useFootPadding } from '../../ui/screen-edges';
import { ContentBlock } from '../../ui/block';
import { ChoiceButton } from '../../ui/controls';
import { KeyboardClear } from '../../ui/keyboard-clear';
import { StandingFailure } from '../../ui/failure-card';
import { share } from '../../ui/share';
import { ScrollEdge, useScrollEdges } from '../../ui/scroll-edge';
import { useKeyboardShown } from '../../ui/use-keyboard-shown';

const SCROLLING_STRIP_TEXT_SCALE = 1.3;

const STEP_TRACK_HEIGHT = tokens.space['2xs'];

const SEGMENT_WEIGHT = 1;

export const WIZARD_GUTTER = tokens.layout.screenGutter;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    backSlot: {
      height: tokens.icon.size.md,
      width: tokens.icon.size.md,
    },
    foot: {
      gap: tokens.space.sm,
      paddingTop: tokens.space.sm,
      paddingHorizontal: WIZARD_GUTTER,
    },
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    column: {
      flex: 1,
    },
    scroll: {
      flex: 1,
    },
    stage: {
      flexGrow: 1,
      paddingBottom: tokens.space.xl,
      paddingHorizontal: WIZARD_GUTTER,
      paddingTop: tokens.space['2xl'],
    },
    stageFill: {
      flexGrow: 1,
    },
    scrollContent: {
      flexGrow: 1,
    },
    stageShort: {
      paddingTop: tokens.space.lg,
    },
    stageList: {
      flexGrow: 1,
      paddingHorizontal: WIZARD_GUTTER,
      paddingVertical: tokens.space.lg,
    },
    steps: {
      gap: tokens.space.xs,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: WIZARD_GUTTER,
      paddingTop: tokens.space.xs,
    },
    stepsLine: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    stepsLineTrack: {
      flex: 1,
    },
    stepsProgress: {
      alignItems: 'center',
      flex: 1,
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    stepsHead: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: tokens.space.xs,
    },
    stepsCount: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    stepsPhase: {
      ...textStyle('label'),
      color: color('text.primary', scheme),
      flexShrink: 1,
    },
    stepsSegments: {
      flexDirection: 'row',
      gap: tokens.space['2xs'],
    },
    track: {
      backgroundColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      height: STEP_TRACK_HEIGHT,
      overflow: 'hidden',
    },
    trackFill: {
      backgroundColor: color('status.growth.base', scheme),
      borderRadius: tokens.radius.pill,
      height: '100%',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function Segments({ steps }: { readonly steps: StepProgress }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.stepsSegments}>
      {Array.from({ length: steps.total }, (_, index) => (
        <View key={index} style={[styles.track, { flexGrow: SEGMENT_WEIGHT }]}>
          <View style={[styles.trackFill, { width: share(index < steps.filled ? 1 : 0) }]} />
        </View>
      ))}
    </View>
  );
}

function progressValue(steps: StepProgress): {
  readonly min: number;
  readonly max: number;
  readonly now: number;
  readonly text: string;
} {
  return { min: 0, max: steps.total, now: steps.filled, text: steps.count };
}

function BackSlot({ onBack }: { readonly onBack: (() => void) | null }): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (onBack === null) return <View style={styles.backSlot} />;
  return <GlyphControl glyph={BackIcon} label={BACK} onPress={onBack} />;
}

export function StepBar({
  steps,
  gutter = WIZARD_GUTTER,
  onBack,
}: {
  readonly steps: StepProgress;
  readonly gutter?: number;
  readonly onBack?: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (steps.name === null) {
    return (
      <View style={[styles.steps, styles.stepsLine, { paddingHorizontal: gutter }]}>
        {onBack === undefined ? null : <BackSlot onBack={onBack} />}
        <View
          accessibilityRole="progressbar"
          accessibilityValue={progressValue(steps)}
          style={styles.stepsProgress}
        >
          <View style={styles.stepsLineTrack}>
            <Segments steps={steps} />
          </View>
          <Text style={styles.stepsCount}>{steps.count}</Text>
        </View>
      </View>
    );
  }
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={progressValue(steps)}
      style={[styles.steps, { paddingHorizontal: gutter }]}
    >
      <View style={styles.stepsHead}>
        <Text style={styles.stepsPhase}>{steps.name}</Text>
        <Text style={styles.stepsCount}>{steps.count}</Text>
      </View>
      <Segments steps={steps} />
    </View>
  );
}

type FrameStyles = ReturnType<typeof createStyles>;

function stageStyleOf(
  styles: FrameStyles,
  { listed, shortWindow }: { readonly listed: boolean; readonly shortWindow: boolean },
): StyleProp<ViewStyle> {
  if (listed) return styles.stageList;
  return shortWindow ? [styles.stage, styles.stageShort] : styles.stage;
}

function useStripSlots(
  steps: StepProgress,
  preview: React.ReactNode,
): { readonly pinned: React.ReactNode; readonly scrolled: React.ReactNode } {
  const textScale = useTextScale();
  const shortWindow = useShortWindow();
  const strip = steps.filled > 1 ? preview : null;
  const scrolls = textScale >= SCROLLING_STRIP_TEXT_SCALE || shortWindow;
  return scrolls ? { pinned: null, scrolled: strip } : { pinned: strip, scrolled: null };
}

const ONBOARDING_PAGE_ID = 'onboarding-page';

const ONBOARDING_COLUMN_ID = 'onboarding-column';

export function OnboardingFrame({
  steps,
  foot,
  children,
  listed = false,
  footStaysOnKeyboard = false,
  preview = null,
  onBack = null,
  stepKey,
}: {
  readonly steps: StepProgress;
  readonly stepKey: string;
  readonly onBack?: (() => void) | null;
  readonly foot: React.ReactNode;
  readonly children: React.ReactNode;
  readonly listed?: boolean;
  readonly footStaysOnKeyboard?: boolean;
  readonly preview?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  const footPadding = useFootPadding(tokens.space.lg);
  const shortWindow = useShortWindow();
  const strip = useStripSlots(steps, preview);
  const edges = useScrollEdges(stepKey);
  const keyboardShown = useKeyboardShown();
  const scroll = useRef<ScrollView>(null);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [stepKey]);
  return (
    <View style={styles.page} testID={ONBOARDING_PAGE_ID}>
      <KeyboardClear style={styles.column} testID={ONBOARDING_COLUMN_ID}>
        <ContentBlock gutter={WIZARD_GUTTER} style={styles.block}>
          <StepBar onBack={onBack} steps={steps} />
          {strip.pinned}
          <ScrollEdge shown={edges.above} />
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            ref={scroll}
            {...edges.scrollProps}
            style={styles.scroll}
          >
            {strip.scrolled}
            <View style={[styles.stageFill, stageStyleOf(styles, { listed, shortWindow })]}>
              {children}
            </View>
          </ScrollView>
          {keyboardShown && !footStaysOnKeyboard ? null : (
            <>
              <ScrollEdge shown={edges.below} />
              <View style={[styles.foot, { paddingBottom: footPadding }]}>{foot}</View>
            </>
          )}
        </ContentBlock>
      </KeyboardClear>
    </View>
  );
}

export function MissingAnswer({
  heading,
  sentence,
  action,
  onAction,
}: {
  readonly heading: string;
  readonly sentence: string;
  readonly action: string;
  readonly onAction: () => void;
}): React.JSX.Element {
  return (
    <StandingFailure heading={heading} sentence={sentence}>
      <ChoiceButton label={action} onPress={onAction} />
    </StandingFailure>
  );
}
