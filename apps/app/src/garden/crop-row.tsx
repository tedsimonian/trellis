import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { StandingFailure } from '../message/statements';
import { WINDOW_BAR_TRACK_HEIGHT } from '../day/window-bar';
import { StepTarget } from '../ui/counted-field';
import { CrossIcon, ChevronIcon, MinusIcon, PlusIcon } from '../ui/icons';
import { Pressable } from '../ui/pressable';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { CONDITION_SHAPE_SIZE, CONDITION_SHAPE_TO_WORD_GAP } from './condition-appearance';
import type { Problem } from './conditions';
import { CropIcon, type CropLook } from './crop-icon';
import { share } from './setup/onboarding-frame';
import {
  addPlantLabel,
  CANNOT_PLAN_THIS_ONE,
  removePlantLabel,
  SPAN_CAPTION,
  SPAN_END_LEGEND,
  SPAN_START_LEGEND,
} from './setup/onboarding-copy';
import type { SeasonSpan } from './timeline/season-span';

const CHEVRON_SIZE = tokens.icon.size.sm;

const CROP_ICON_SIZE = tokens.icon.size.lg;

const OPEN_TURN = '90deg';

const MONTH_LABEL_HEIGHT = 16;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    row: {
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.sm,
      borderWidth: tokens.border.hairline,
      marginBottom: tokens.space.xs,
      paddingHorizontal: tokens.space.sm,
      paddingVertical: tokens.space.xs,
    },
    rowChosen: {
      borderColor: color('action.primaryFill', scheme),
    },
    head: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    summary: {
      alignItems: 'center',
      flexDirection: 'row',
      flexGrow: 1,
      flexShrink: 1,
      gap: tokens.space.xs,
      minHeight: tokens.touch.control,
    },
    words: {
      flexGrow: 1,
      flexShrink: 1,
    },
    name: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
    },
    verdict: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    details: {
      gap: tokens.space.xs,
      paddingBottom: tokens.space.xs,
    },
    problem: {
      alignItems: 'flex-start',
      flexDirection: 'row',
      gap: CONDITION_SHAPE_TO_WORD_GAP,
    },
    sentence: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexShrink: 1,
    },
    problemLead: {
      color: color('status.late.ink', scheme),
      fontWeight: tokens.type.scale.titleSmall.weight,
    },
    room: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    caption: {
      ...textStyle('legend'),
      color: color('text.muted', scheme),
    },
    span: {
      alignSelf: 'stretch',
      backgroundColor: color('status.growth.base', scheme),
      borderRadius: tokens.radius.pill,
    },
    months: {
      height: MONTH_LABEL_HEIGHT,
      marginTop: tokens.space['2xs'],
    },
    month: {
      ...textStyle('legend'),
      color: color('text.muted', scheme),
      position: 'absolute',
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
      color: color('text.muted', scheme),
      flexShrink: 1,
    },
    spanTrack: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
      borderRadius: tokens.radius.pill,
      borderWidth: tokens.border.hairline,
      flexDirection: 'row',
      height: WINDOW_BAR_TRACK_HEIGHT,
      marginTop: tokens.space['2xs'],
      overflow: 'hidden',
    },
    turned: {
      transform: [{ rotate: OPEN_TURN }],
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function SeasonSpanBar({ span }: { readonly span: SeasonSpan }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View>
      <Text style={styles.caption}>{SPAN_CAPTION}</Text>
      <View style={styles.spanTrack}>
        <View style={{ width: share(span.start) }} />
        <View style={[styles.span, { width: share(span.length) }]} />
      </View>
      <View style={styles.months}>
        {span.months.map((mark) => (
          <Text key={mark.name} style={[styles.month, { left: share(mark.at) }]}>
            {mark.name}
          </Text>
        ))}
      </View>
      <View style={styles.spanLegend}>
        <Text style={styles.spanLegendEnd}>{SPAN_START_LEGEND}</Text>
        <Text style={styles.spanLegendEnd}>{SPAN_END_LEGEND}</Text>
      </View>
    </View>
  );
}

function ProblemLine({ problem }: { readonly problem: Problem }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  return (
    <View style={styles.problem}>
      <CrossIcon color={color('status.late.ink', scheme)} size={CONDITION_SHAPE_SIZE} />
      <Text style={styles.sentence}>
        <Text style={styles.problemLead}>{problem.label}.</Text> {problem.reason}
      </Text>
    </View>
  );
}

export interface Refusal {
  readonly sentence: string;
}

export interface CropRowProps {
  readonly name: string;
  readonly look: CropLook;
  readonly verdict: string;
  readonly starts: string | null;
  readonly chosen: boolean;
  readonly here?: string | null;
  readonly onToggle: () => void;
  readonly problems: readonly Problem[];
  readonly span: SeasonSpan | null;
  readonly room: string | null;
  readonly refusal: Refusal | null;
}

function Words({
  name,
  verdict,
  starts,
  here,
}: Pick<CropRowProps, 'name' | 'verdict' | 'starts'> & {
  readonly here: string | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.words}>
      <Text style={styles.name}>{name}</Text>
      {verdict === '' ? null : (
        <Text numberOfLines={1} style={styles.verdict}>
          {verdict}
        </Text>
      )}
      {starts === null ? null : (
        <Text numberOfLines={1} style={styles.verdict}>
          {starts}
        </Text>
      )}
      {here === null ? null : <Text style={styles.caption}>{here}</Text>}
    </View>
  );
}

function Summary({
  name,
  look,
  verdict,
  starts,
  here,
  open,
  onOpen,
}: Pick<CropRowProps, 'name' | 'look' | 'verdict' | 'starts'> & {
  readonly here: string | null;
  readonly open: boolean;
  readonly onOpen: (() => void) | null;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  if (onOpen === null) {
    return (
      <View style={styles.summary}>
        <CropIcon look={look} size={CROP_ICON_SIZE} />
        <Words here={here} name={name} starts={starts} verdict={verdict} />
      </View>
    );
  }
  return (
    <Pressable
      accessibilityLabel={[name, verdict, starts, here]
        .filter((part) => part !== null && part !== '')
        .join('. ')}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      onPress={onOpen}
      style={styles.summary}
    >
      <CropIcon look={look} size={CROP_ICON_SIZE} />
      <Words here={here} name={name} starts={starts} verdict={verdict} />
      <View style={open ? styles.turned : null}>
        <ChevronIcon color={color('text.muted', scheme)} size={CHEVRON_SIZE} />
      </View>
    </Pressable>
  );
}

function Details({
  problems,
  span,
  room,
  refusal,
}: Pick<CropRowProps, 'problems' | 'span' | 'room' | 'refusal'>): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.details}>
      {refusal === null ? null : (
        <StandingFailure heading={CANNOT_PLAN_THIS_ONE} sentence={refusal.sentence} />
      )}
      {problems.map((problem) => (
        <ProblemLine key={problem.label} problem={problem} />
      ))}
      {room === null ? null : <Text style={styles.room}>{room}</Text>}
      {span === null ? null : <SeasonSpanBar span={span} />}
    </View>
  );
}

function hasDetailsIn({ problems, span, room, refusal }: CropRowProps): boolean {
  return problems.length > 0 || span !== null || room !== null || refusal !== null;
}

function useOpening(props: CropRowProps): {
  readonly open: boolean;
  readonly onOpen: (() => void) | null;
} {
  const [opened, setOpened] = useState(false);
  const [shownRefusal, setShownRefusal] = useState<Refusal | null>(null);
  if (props.refusal !== shownRefusal) {
    setShownRefusal(props.refusal);
    if (props.refusal !== null) setOpened(true);
  }
  if (!hasDetailsIn(props)) return { open: false, onOpen: null };
  return {
    open: opened,
    onOpen: () => {
      setOpened(!opened);
    },
  };
}

function Toggle({
  name,
  chosen,
  onToggle,
}: Pick<CropRowProps, 'name' | 'chosen' | 'onToggle'>): React.JSX.Element {
  return (
    <StepTarget
      glyph={chosen ? MinusIcon : PlusIcon}
      label={chosen ? removePlantLabel(name) : addPlantLabel(name)}
      onPress={onToggle}
    />
  );
}

export function CropRow(props: CropRowProps): React.JSX.Element {
  const { name, look, verdict, starts, chosen, onToggle, problems, span, room, refusal } = props;
  const here = props.here ?? null;
  const styles = useThemed(THEMES);
  const { open, onOpen } = useOpening(props);
  return (
    <View style={[styles.row, chosen && styles.rowChosen]}>
      <View style={styles.head}>
        <Summary
          here={here}
          look={look}
          name={name}
          onOpen={onOpen}
          open={open}
          starts={starts}
          verdict={verdict}
        />
        <Toggle chosen={chosen} name={name} onToggle={onToggle} />
      </View>
      {open ? <Details problems={problems} refusal={refusal} room={room} span={span} /> : null}
    </View>
  );
}
