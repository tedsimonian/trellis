import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import {
  addPlantLabel,
  removePlantLabel,
  SPAN_FILL_LEGEND,
  SPAN_TRACK_LEGEND,
} from './onboarding-copy';
import type { SeasonSpan } from './span';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { elevation } from '../ui/elevation';
import { useBottomInset, useFootPadding } from '../ui/screen-edges';
import { BACK } from '../ui/copy';
import { BACK_TARGET_INSET } from '../ui/app-bar';
import { ContentBlock } from '../ui/block';
import { ChoiceButton } from '../ui/controls';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { KeyboardClear } from '../ui/keyboard-clear';
import { Pressable } from '../ui/pressable';
import { StandingFailure } from '../message/statements';
import { WINDOW_BAR_TRACK_HEIGHT } from '../day/window-bar';
import { PROSE_MEASURE } from '../ui/prose';

const STEP_TRACK_HEIGHT = tokens.space.xs;

const BAR_MIN_HEIGHT = tokens.icon.size.md + tokens.space['2xs'] + tokens.space.xs;

const PICK_MARK_SIZE = tokens.icon.size.md;

const PICK_CHOSEN_BORDER = tokens.border.meaningful;

const PICK_CHOSEN_PADDING = tokens.space.sm - (tokens.border.meaningful - tokens.border.hairline);

const PICK_CONTROL_GLYPH = tokens.icon.size.sm;

const PICK_CONTROL_REACH = (tokens.touch.min - PICK_MARK_SIZE) / 2;

const SPAN_HEIGHT = WINDOW_BAR_TRACK_HEIGHT;

const AS_PERCENT = 100;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    bar: {
      alignItems: 'flex-start',
      minHeight: BAR_MIN_HEIGHT,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    backButton: {
      alignItems: 'center',
      justifyContent: 'center',
      margin: -BACK_TARGET_INSET,
      minHeight: tokens.touch.min,
      minWidth: tokens.touch.min,
    },
    backPressed: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
    },
    body: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
    card: {
      ...elevation('raised'),
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.hairline,
      paddingBottom: tokens.space.md,
      paddingHorizontal: tokens.space.md,
      paddingTop: tokens.space.sm,
    },
    cardTaken: {
      ...elevation('flat'),
      backgroundColor: color('bg.sunken', scheme),
    },
    cardGrowth: {
      borderLeftColor: color('status.growth.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardDue: {
      borderLeftColor: color('status.due.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardLate: {
      borderLeftColor: color('status.late.base', scheme),
      borderLeftWidth: tokens.border.heavy,
    },
    cardBody: {
      ...textStyle('bodyMedium'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space['2xs'],
    },
    cardHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    cardAnswer: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },
    count: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    foot: {
      gap: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    note: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      marginTop: tokens.space.md,
    },
    block: {
      flex: 1,
    },
    page: {
      backgroundColor: color('bg.canvas', scheme),
      flex: 1,
    },
    // `KeyboardAvoidingView` composes its lift after the style it is given, so the column sits inside
    // the page's own strip rather than around it.
    column: {
      flex: 1,
    },
    pick: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      marginBottom: tokens.space.xs,
      padding: tokens.space.sm,
    },
    pickChoose: {
      alignItems: 'center',
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.xs,
      borderWidth: tokens.border.hairline,
      height: PICK_MARK_SIZE,
      justifyContent: 'center',
      width: PICK_MARK_SIZE,
    },
    pickChoosePressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    pickChosen: {
      borderColor: color('action.primaryFill', scheme),
      borderWidth: PICK_CHOSEN_BORDER,
      padding: PICK_CHOSEN_PADDING,
    },
    pickHead: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'space-between',
    },
    pickName: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      flexShrink: 1,
    },
    pickRoom: {
      ...textStyle('labelSmall'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space.xs,
    },
    scroll: {
      flex: 1,
    },
    stage: {
      flexGrow: 1,
      justifyContent: 'center',
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.lg,
    },
    stageList: {
      flexGrow: 1,
      paddingHorizontal: tokens.layout.screenGutter,
      paddingVertical: tokens.space.md,
    },
    steps: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
      paddingBottom: tokens.space.xs,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    span: {
      alignSelf: 'stretch',
      backgroundColor: color('status.growth.base', scheme),
      borderRadius: tokens.radius.pill,
    },
    spanLegend: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.xs,
      justifyContent: 'space-between',
      marginTop: tokens.space['2xs'],
    },
    spanLegendEnd: {
      ...textStyle('legend'),
      color: color('status.growth.ink', scheme),
      flexShrink: 1,
    },
    spanTrack: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.hairline,
      flexDirection: 'row',
      height: SPAN_HEIGHT,
      marginTop: tokens.space['2xs'],
      overflow: 'hidden',
    },
    title: {
      ...textStyle('actionTitle'),
      color: color('text.primary', scheme),
    },
    track: {
      backgroundColor: color('bg.sunken', scheme),
      borderRadius: tokens.radius.pill,
      flexGrow: 1,
      height: STEP_TRACK_HEIGHT,
      overflow: 'hidden',
    },
    trackFill: {
      backgroundColor: color('text.primary', scheme),
      borderRadius: tokens.radius.pill,
      height: '100%',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function share(fraction: number): `${number}%` {
  return `${fraction * AS_PERCENT}%`;
}

function StepBar({
  progress,
  count,
}: {
  readonly progress: number;
  readonly count: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View accessibilityRole="progressbar" style={styles.steps}>
      <View style={styles.track}>
        <View style={[styles.trackFill, { width: share(progress) }]} />
      </View>
      <Text style={styles.count}>{count}</Text>
    </View>
  );
}

const ONBOARDING_PAGE_ID = 'onboarding-page';

const ONBOARDING_COLUMN_ID = 'onboarding-column';

export function OnboardingFrame({
  progress,
  count,
  onBack,
  children,
  foot = null,
  listed = false,
}: {
  readonly progress: number | null;
  readonly count: string | null;
  readonly onBack: (() => void) | null;
  readonly children: React.ReactNode;
  readonly foot?: React.ReactNode;
  readonly listed?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();

  const footPadding = useFootPadding(tokens.space.md);

  const bottomInset = useBottomInset();
  return (
    <View
      style={[styles.page, foot === null && { paddingBottom: bottomInset }]}
      testID={ONBOARDING_PAGE_ID}
    >
      <KeyboardClear style={styles.column} testID={ONBOARDING_COLUMN_ID}>
        <ContentBlock style={styles.block}>
          <View style={styles.bar}>
            {onBack === null ? null : (
              <Pressable
                accessibilityLabel={BACK}
                accessibilityRole="button"
                onPress={onBack}
                style={({ pressed }) => [styles.backButton, pressed && styles.backPressed]}
              >
                <BackChevron colour={color('text.primary', scheme)} />
              </Pressable>
            )}
          </View>
          {count === null || progress === null ? null : (
            <StepBar count={count} progress={progress} />
          )}
          <ScrollView
            contentContainerStyle={listed ? styles.stageList : styles.stage}
            style={styles.scroll}
          >
            {children}
          </ScrollView>
          {foot === null ? null : (
            <View style={[styles.foot, { paddingBottom: footPadding }]}>{foot}</View>
          )}
        </ContentBlock>
      </KeyboardClear>
    </View>
  );
}

function BackChevron({ colour }: { readonly colour: string }): React.JSX.Element {
  return (
    <Svg height={tokens.icon.size.md} viewBox="0 0 24 24" width={tokens.icon.size.md}>
      <Path
        d="M15 5l-7 7 7 7"
        fill="none"
        stroke={colour}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={tokens.icon.stroke}
      />
    </Svg>
  );
}

export type QuestionLeadIn = 'nothing' | 'glyph' | 'label';

const TITLE_GAP_ABOVE: Record<QuestionLeadIn, number> = {
  nothing: 0,
  glyph: tokens.space.sm,
  label: tokens.space.xs,
};

export function Question({
  title,
  body = null,
  above = 'nothing',
}: {
  readonly title: string;
  readonly body?: string | null;
  readonly above?: QuestionLeadIn;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <Text style={[styles.title, { marginTop: TITLE_GAP_ABOVE[above] }]}>{title}</Text>
      {body === null ? null : <Text style={styles.body}>{body}</Text>}
    </>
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

export function Note({ children }: { readonly children: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return <Text style={styles.note}>{children}</Text>;
}

export type CardRule = 'growth' | 'due' | 'late';

const RULE_STYLE: Readonly<Record<CardRule, 'cardGrowth' | 'cardDue' | 'cardLate'>> = {
  growth: 'cardGrowth',
  due: 'cardDue',
  late: 'cardLate',
};

export function Card({
  heading,
  body = null,
  rule = null,
  taken = false,
  children = null,
}: {
  readonly heading: string;
  readonly body?: string | null;
  readonly rule?: CardRule | null;
  readonly taken?: boolean;
  readonly children?: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View
      style={[
        styles.card,
        rule === null ? null : styles[RULE_STYLE[rule]],
        taken && styles.cardTaken,
      ]}
    >
      <CardTitle body={body} heading={heading} />
      {children}
    </View>
  );
}

function CardTitle({
  heading,
  body,
}: {
  readonly heading: string;
  readonly body: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  if (body === null) return <Text style={styles.cardAnswer}>{heading}</Text>;
  return (
    <>
      <Text style={styles.cardHeading}>{heading}</Text>
      <Text style={styles.cardBody}>{body}</Text>
    </>
  );
}

function SeasonSpanBar({ span }: { readonly span: SeasonSpan }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View>
      <View style={styles.spanTrack}>
        <View style={{ width: share(span.start) }} />
        <View style={[styles.span, { width: share(span.length) }]} />
      </View>
      <View style={styles.spanLegend}>
        <Text style={styles.spanLegendEnd}>{SPAN_FILL_LEGEND}</Text>
        <Text style={styles.spanLegendEnd}>{SPAN_TRACK_LEGEND}</Text>
      </View>
    </View>
  );
}

export function CropPick({
  name,
  span,
  chosen,
  onToggle,
  room = null,
  children,
}: {
  readonly name: string;
  readonly span: SeasonSpan | null;
  readonly chosen: boolean;
  readonly onToggle: () => void;
  readonly room?: string | null;
  readonly children: React.ReactNode;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View style={[styles.pick, chosen && styles.pickChosen]}>
      <View style={styles.pickHead}>
        <Text style={styles.pickName}>{name}</Text>
        <Pressable
          accessibilityLabel={chosen ? removePlantLabel(name) : addPlantLabel(name)}
          accessibilityRole="button"
          hitSlop={PICK_CONTROL_REACH}
          onPress={onToggle}
          style={({ pressed }) => [styles.pickChoose, pressed && styles.pickChoosePressed]}
        >
          {chosen ? (
            <MinusIcon color={color('text.primary', scheme)} size={PICK_CONTROL_GLYPH} />
          ) : (
            <PlusIcon color={color('text.primary', scheme)} size={PICK_CONTROL_GLYPH} />
          )}
        </Pressable>
      </View>
      {room === null ? null : <Text style={styles.pickRoom}>{room}</Text>}
      {span === null ? null : <SeasonSpanBar span={span} />}
      {children}
    </View>
  );
}
