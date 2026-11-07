import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useCallback, useRef, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

import { textStyle, useScheme, useThemed } from './theme';
import { BackIcon, type IconProps } from './icons';
import { Pressable } from './pressable';

export const BACK_TARGET_INSET = (tokens.touch.min - tokens.icon.size.md) / 2;

const ACTIONS_GAP = BACK_TARGET_INSET * 2;

const UP_ICON_GAP = 6;

const UP_ICON_SIZE = 13;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    actions: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: ACTIONS_GAP,
    },
    back: {
      alignItems: 'center',
      height: tokens.touch.min,
      justifyContent: 'center',
      margin: -BACK_TARGET_INSET,
      width: tokens.touch.min,
    },
    backPressed: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.sm,
    },
    bar: {
      backgroundColor: color('bg.canvas', scheme),
      gap: tokens.space.xs,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    barTopRow: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    barSpacer: {
      flexGrow: 1,
    },
    pinnedBar: {
      alignItems: 'center',
      backgroundColor: color('bg.canvas', scheme),
      flexDirection: 'row',
      gap: tokens.space.sm,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    pinnedTitle: {
      ...textStyle('titleSmall'),
      color: color('text.primary', scheme),
      flexGrow: 1,
      flexShrink: 1,
    },
    scrollTitle: {
      paddingBottom: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    meta: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
    },
    titles: {
      flexGrow: 1,
      flexShrink: 1,
    },
    titleLine: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
    },
    titleShrinks: {
      flexShrink: 1,
    },
    title: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
    },
    up: {
      alignItems: 'center',
      borderColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.meaningful,
      flexDirection: 'row',
      flexShrink: 0,
      gap: UP_ICON_GAP,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.sm,
    },
    upLabel: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    upPlain: {
      alignItems: 'center',
      flexDirection: 'row',
      flexShrink: 0,
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.sm,
    },
    upPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

export interface UpPillProps {
  readonly label: string;
  readonly glyph: (props: IconProps) => React.JSX.Element;
  readonly onPress: () => void;
}

export function UpLabel({ label }: { readonly label: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.upPlain}>
      <Text style={styles.upLabel}>{label}</Text>
    </View>
  );
}

function UpBody({ label, glyph: Glyph }: Omit<UpPillProps, 'onPress'>): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <>
      <Glyph color={color('text.muted', scheme)} size={UP_ICON_SIZE} />
      <Text style={styles.upLabel}>{label}</Text>
    </>
  );
}

export function UpPill({ label, glyph, onPress }: UpPillProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.up, pressed && styles.upPressed]}
    >
      <UpBody glyph={glyph} label={label} />
    </Pressable>
  );
}

function TitleBlock({
  title,
  meta,
  titleControl,
}: {
  readonly title: string;
  readonly meta: string | null | undefined;
  readonly titleControl?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.titles}>
      <View style={styles.titleLine}>
        <Text accessibilityRole="header" style={[styles.title, styles.titleShrinks]}>
          {title}
        </Text>
        {titleControl}
      </View>
      {meta === null || meta === undefined ? null : <Text style={styles.meta}>{meta}</Text>}
    </View>
  );
}

export function AppBar({
  title,
  meta,
  leading,
  titleControl,
  trailing,
}: {
  readonly title: string;
  readonly meta: string;
  readonly leading: React.ReactNode;
  readonly titleControl: React.ReactNode;
  readonly trailing: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.bar}>
      <View style={styles.barTopRow}>
        {leading}
        <View style={styles.barSpacer} />
        {trailing}
      </View>
      <TitleBlock meta={meta} title={title} titleControl={titleControl} />
    </View>
  );
}

export interface TitleCollapse {
  readonly collapsed: boolean;
  readonly onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  readonly onTitleLayout: (event: LayoutChangeEvent) => void;
}

export const TITLE_SCROLL_MILLISECONDS = 16;

export function useTitleCollapse(): TitleCollapse {
  const [collapsed, setCollapsed] = useState(false);
  const titleBottom = useRef(Number.POSITIVE_INFINITY);
  const onTitleLayout = useCallback((event: LayoutChangeEvent) => {
    const { y, height } = event.nativeEvent.layout;
    titleBottom.current = y + height;
  }, []);
  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setCollapsed(event.nativeEvent.contentOffset.y >= titleBottom.current);
  }, []);
  return { collapsed, onScroll, onTitleLayout };
}

function PinnedTitle({
  title,
  collapsed,
}: {
  readonly title: string;
  readonly collapsed: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (!collapsed) return <View style={styles.barSpacer} />;
  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      numberOfLines={1}
      style={styles.pinnedTitle}
    >
      {title}
    </Text>
  );
}

export function PinnedBar({
  title,
  collapsed,
  leading,
  trailing,
}: {
  readonly title: string;
  readonly collapsed: boolean;
  readonly leading: React.ReactNode;
  readonly trailing?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.pinnedBar}>
      {leading}
      <PinnedTitle collapsed={collapsed} title={title} />
      {trailing}
    </View>
  );
}

export function ScrollTitle({
  title,
  meta,
  titleControl,
  onLayout,
}: {
  readonly title: string;
  readonly meta?: string | null | undefined;
  readonly titleControl?: React.ReactNode;
  readonly onLayout: (event: LayoutChangeEvent) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View onLayout={onLayout} style={styles.scrollTitle}>
      <TitleBlock meta={meta} title={title} titleControl={titleControl} />
    </View>
  );
}

export function GlyphControl({
  glyph: Glyph,
  label,
  onPress,
}: {
  readonly glyph: (props: IconProps) => React.JSX.Element;
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={label}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.back, pressed && styles.backPressed]}
    >
      <Glyph color={color('text.primary', scheme)} size={tokens.icon.size.md} />
    </Pressable>
  );
}

export function BarActions({
  children,
}: {
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <View style={styles.actions}>{children}</View>;
}

export function BackControl({
  label,
  onPress,
}: {
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  return <GlyphControl glyph={BackIcon} label={label} onPress={onPress} />;
}

export function BackBar({
  title,
  backLabel,
  onBack,
  collapsed,
  trailing,
}: {
  readonly title: string;
  readonly backLabel: string;
  readonly onBack: () => void;
  readonly collapsed: boolean;
  readonly trailing?: React.ReactNode;
}): React.JSX.Element {
  return (
    <PinnedBar
      collapsed={collapsed}
      leading={<BackControl label={backLabel} onPress={onBack} />}
      title={title}
      trailing={trailing}
    />
  );
}
