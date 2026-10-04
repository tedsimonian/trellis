import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  addPlantLabel,
  removePlantLabel,
  SPAN_FILL_LEGEND,
  SPAN_TRACK_LEGEND,
} from './onboarding-copy';
import type { StepProgress } from './flow';
import type { SeasonSpan } from './span';
import { textStyle, useThemed } from '../ui/theme';
import { cardSurface } from '../ui/card-surface';
import { elevation } from '../ui/elevation';
import { useFootPadding } from '../ui/screen-edges';
import { ContentBlock } from '../ui/block';
import { ChoiceButton } from '../ui/controls';
import { StepTarget } from '../ui/counted-field';
import { MinusIcon, PlusIcon } from '../ui/icons';
import { KeyboardClear } from '../ui/keyboard-clear';
import { StandingFailure } from '../message/statements';
import { WINDOW_BAR_TRACK_HEIGHT } from '../day/window-bar';
import { PROSE_MEASURE } from '../ui/prose';

const STEP_TRACK_HEIGHT = tokens.space['2xs'];

export const WIZARD_GUTTER = tokens.space.lg;

const PICK_CHOSEN_BORDER = tokens.border.meaningful;

const PICK_CHOSEN_PADDING = tokens.space.sm - (tokens.border.meaningful - tokens.border.hairline);

const SPAN_HEIGHT = WINDOW_BAR_TRACK_HEIGHT;

const AS_PERCENT = 100;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    body: {
      ...textStyle('bodyLarge'),
      ...PROSE_MEASURE,
      color: color('text.secondary', scheme),
      marginTop: tokens.space.sm,
    },
    card: {
      ...cardSurface(scheme),
      ...elevation('raised'),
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
    },
    cardHeading: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    cardAnswer: {
      ...textStyle('titleLarge'),
      color: color('text.primary', scheme),
    },

    foot: {
      gap: tokens.space.sm,
      paddingHorizontal: WIZARD_GUTTER,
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
      paddingBottom: tokens.space.xl,
      paddingHorizontal: WIZARD_GUTTER,
      paddingTop: tokens.space['2xl'],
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

function share(fraction: number): `${number}%` {
  return `${fraction * AS_PERCENT}%`;
}

function StepBar({ steps }: { readonly steps: StepProgress }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View accessibilityRole="progressbar" style={styles.steps}>
      <View style={styles.stepsHead}>
        <Text style={styles.stepsPhase}>{steps.name}</Text>
        <Text style={styles.stepsCount}>{steps.count}</Text>
      </View>
      <View style={styles.stepsSegments}>
        {steps.segments.map((segment) => (
          <View key={segment.name} style={[styles.track, { flexGrow: segment.weight }]}>
            <View style={[styles.trackFill, { width: share(segment.fill) }]} />
          </View>
        ))}
      </View>
    </View>
  );
}

const ONBOARDING_PAGE_ID = 'onboarding-page';

const ONBOARDING_COLUMN_ID = 'onboarding-column';

export function OnboardingFrame({
  steps,
  foot,
  children,
  listed = false,
}: {
  readonly steps: StepProgress;
  readonly foot: React.ReactNode;
  readonly children: React.ReactNode;
  readonly listed?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);

  const footPadding = useFootPadding(tokens.space.lg);
  return (
    <View style={styles.page} testID={ONBOARDING_PAGE_ID}>
      <KeyboardClear style={styles.column} testID={ONBOARDING_COLUMN_ID}>
        <ContentBlock gutter={WIZARD_GUTTER} style={styles.block}>
          <StepBar steps={steps} />
          <ScrollView
            contentContainerStyle={listed ? styles.stageList : styles.stage}
            style={styles.scroll}
          >
            {children}
          </ScrollView>
          <View style={[styles.foot, { paddingBottom: footPadding }]}>{foot}</View>
        </ContentBlock>
      </KeyboardClear>
    </View>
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
  readonly body?: React.ReactNode;
  readonly above?: QuestionLeadIn;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <>
      <Text
        accessibilityRole="header"
        style={[styles.title, { marginTop: TITLE_GAP_ABOVE[above] }]}
      >
        {title}
      </Text>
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
  return (
    <View style={[styles.pick, chosen && styles.pickChosen]}>
      <View style={styles.pickHead}>
        <Text style={styles.pickName}>{name}</Text>
        <StepTarget
          glyph={chosen ? MinusIcon : PlusIcon}
          label={chosen ? removePlantLabel(name) : addPlantLabel(name)}
          onPress={onToggle}
        />
      </View>
      {room === null ? null : <Text style={styles.pickRoom}>{room}</Text>}
      {span === null ? null : <SeasonSpanBar span={span} />}
      {children}
    </View>
  );
}
