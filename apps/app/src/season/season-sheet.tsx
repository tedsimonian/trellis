import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import type { UnitPreferences } from '@trellis/domain';
import { useEffect, useState } from 'react';
import {
  Animated,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';

import { STATUS_BASE_ROLE, type StatusRole } from '../day/card';
import { ARRIVING, LEAVING, motionDuration } from '../ui/motion';
import { BACK_TO_THE_SEASON, CLOSE_THE_SEASON, FOOD_COMING } from './copy';
import type { SeasonSheet, SeasonSheetFood, SeasonSheetGroup, SeasonSheetRow } from './sheet';
import { textStyle, useScheme, useThemed } from '../ui/theme';
import { BackControl } from '../ui/app-bar';
import { ChevronIcon } from '../ui/icons';
import { TaskCard } from '../day/task-card';
import { useReducedMotion } from '../ui/use-reduced-motion';
import { ContentBlock } from '../ui/block';
import { elevation } from '../ui/elevation';
import { useFootPadding } from '../ui/screen-edges';
import { Pressable } from '../ui/pressable';
import { SheetGrab } from '../ui/sheet';
import { BodyText } from '../ui/body-text';

const SEASON_SHEET_ID = 'season-sheet';

const SEASON_SHEET_BODY_ID = 'season-sheet-body';

const PERCENT = 100;

const SHEET_MAX_HEIGHT_SHARE = 0.82;

const SHEET_MAX_HEIGHT: `${number}%` = `${SHEET_MAX_HEIGHT_SHARE * PERCENT}%`;

const SHEET_ROW_GAP = 10;

const MONTH_HEADING_TOP = 14;

const MARK_TOP = 6;

const PLACE_INSET = tokens.space.xs + SHEET_ROW_GAP;

const SHEET_BODY_BOTTOM = 22;

const ROW_CHEVRON_SIZE = tokens.icon.size.sm;

function statusColours(scheme: ColorScheme): Readonly<Record<StatusRole, string>> {
  return {
    late: color(STATUS_BASE_ROLE.late, scheme),
    cold: color(STATUS_BASE_ROLE.cold, scheme),
    due: color(STATUS_BASE_ROLE.due, scheme),
    growth: color(STATUS_BASE_ROLE.growth, scheme),
    rest: color(STATUS_BASE_ROLE.rest, scheme),
  };
}

const STATUS_COLOURS = { light: statusColours('light'), dark: statusColours('dark') } as const;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    block: {
      flexShrink: 1,
    },
    body: {
      flexShrink: 1,
    },
    bodyContent: {
      paddingHorizontal: tokens.layout.screenGutter,
      paddingTop: tokens.space['2xs'],
    },
    head: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      paddingBottom: tokens.space.sm,
      paddingHorizontal: tokens.layout.screenGutter,
    },
    mark: {
      alignSelf: 'flex-start',
      backgroundColor: color('border.strong', scheme),
      borderRadius: tokens.radius.pill,
      height: tokens.space.xs,
      marginTop: MARK_TOP,
      width: tokens.space.xs,
    },
    meta: {
      marginTop: tokens.space['2xs'],
    },
    month: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: SHEET_ROW_GAP,
      paddingBottom: tokens.space['2xs'],
      paddingTop: MONTH_HEADING_TOP,
    },
    monthCount: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    monthName: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    monthNameNow: {
      color: color('text.primary', scheme),
    },
    monthRule: {
      backgroundColor: color('border.hairline', scheme),
      flexGrow: 1,
      flexShrink: 1,
      height: tokens.border.hairline,
    },
    monthRuleNow: {
      backgroundColor: color('text.primary', scheme),
      height: tokens.border.meaningful,
    },
    preview: {
      gap: tokens.space.sm,
      paddingTop: tokens.space.sm,
    },
    previewBar: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    previewWhen: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
    },
    row: {
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingVertical: tokens.space.xs,
    },
    rowPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    rowLine: {
      alignItems: 'baseline',
      flexDirection: 'row',
      gap: SHEET_ROW_GAP,
    },
    pair: {
      alignItems: 'baseline',
      columnGap: SHEET_ROW_GAP,
      flexDirection: 'row',
      flexGrow: 1,
      flexShrink: 1,
      flexWrap: 'wrap',
    },
    place: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginLeft: PLACE_INSET,
      paddingTop: tokens.space['2xs'],
    },
    placeDim: {
      color: color('text.disabled', scheme),
    },
    scrim: {
      flexGrow: 1,
      flexShrink: 1,
    },
    scrimFill: {
      backgroundColor: tokens.scrim.color,
      flexGrow: 1,
    },
    sentence: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      flexGrow: 1,
      flexShrink: 1,
    },
    sentenceDim: {
      color: color('text.disabled', scheme),
    },
    sentenceToday: {
      color: color('text.primary', scheme),
    },
    sheet: {
      backgroundColor: color('bg.raised', scheme),
      borderTopLeftRadius: tokens.radius.xl,
      borderTopRightRadius: tokens.radius.xl,
      flexShrink: 1,
      alignSelf: 'center',
      maxHeight: SHEET_MAX_HEIGHT,
      maxWidth: tokens.layout.sheetMax,
      paddingTop: tokens.space.xs,
      ...elevation('sheet'),
      width: '100%',
    },
    surface: {
      flex: 1,
      justifyContent: 'flex-end',
    },
    title: {
      ...textStyle('displayHeader'),
      color: color('text.primary', scheme),
    },
    when: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      flexShrink: 1,
      textAlign: 'right',
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

function RowLine({ row }: { readonly row: SeasonSheetRow }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const hues = useThemed(STATUS_COLOURS);
  const mark =
    row.status === null ? styles.mark : [styles.mark, { backgroundColor: hues[row.status] }];

  return (
    <View style={styles.rowLine}>
      <View style={mark} />
      <View style={styles.pair}>
        <Text
          style={[
            styles.sentence,
            row.today && styles.sentenceToday,
            row.dim && styles.sentenceDim,
          ]}
        >
          {row.sentence}
        </Text>
        <Text style={styles.when}>{row.when}</Text>
      </View>
      <ChevronIcon color={color('text.muted', scheme)} size={ROW_CHEVRON_SIZE} />
    </View>
  );
}

function RowPlace({ row }: { readonly row: SeasonSheetRow }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (row.place === null) return null;
  return <Text style={[styles.place, row.dim && styles.placeDim]}>{row.place}</Text>;
}

function JobRow({
  row,
  onPreview,
}: {
  readonly row: SeasonSheetRow;
  readonly onPreview: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPreview}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <RowLine row={row} />
      <RowPlace row={row} />
    </Pressable>
  );
}

function RowPreview({
  row,
  at,
  units,
  onBack,
}: {
  readonly row: SeasonSheetRow;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onBack: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.preview}>
      <View style={styles.previewBar}>
        <BackControl label={BACK_TO_THE_SEASON} onPress={onBack} />
        <Text style={styles.previewWhen}>{row.when}</Text>
      </View>
      <TaskCard at={at} batch={row.batch} done={row.done} task={row.task} units={units} />
      {row.place === null ? null : <Text style={styles.place}>{row.place}</Text>}
    </View>
  );
}

function FoodGroup({
  food,
}: {
  readonly food: readonly SeasonSheetFood[];
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (food.length === 0) return null;
  return (
    <View>
      <View style={styles.month}>
        <Text accessibilityRole="header" style={[styles.monthName, styles.monthNameNow]}>
          {FOOD_COMING}
        </Text>
        <View style={styles.monthRule} />
      </View>
      {food.map((item) => (
        <View key={item.id} style={styles.row}>
          <View style={styles.rowLine}>
            <View style={styles.pair}>
              <Text style={[styles.sentence, styles.sentenceToday]}>{item.crop}</Text>
              <Text style={styles.when}>{item.when}</Text>
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

function MonthGroup({
  group,
  onPreview,
}: {
  readonly group: SeasonSheetGroup;
  readonly onPreview: (row: SeasonSheetRow) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View>
      <View style={styles.month}>
        <Text
          accessibilityRole="header"
          style={[styles.monthName, group.now && styles.monthNameNow]}
        >
          {group.heading}
        </Text>
        <View style={[styles.monthRule, group.now && styles.monthRuleNow]} />
        <Text style={styles.monthCount}>{group.count}</Text>
      </View>
      {group.rows.map((row) => (
        <JobRow
          key={row.id}
          onPreview={() => {
            onPreview(row);
          }}
          row={row}
        />
      ))}
    </View>
  );
}

interface SheetTravel {
  readonly sheetStyle: Animated.WithAnimatedObject<ViewStyle>;
  readonly scrimOpacity: Animated.AnimatedInterpolation<number>;
  readonly measure: (event: LayoutChangeEvent) => void;
  readonly leave: () => void;
}

/**
 * Places the sheet as it travels. It stays hidden until its height is measured, because the slide
 * starts from that height.
 */
function sheetStyleAt(
  travel: Animated.Value,
  height: number | null,
): Animated.WithAnimatedObject<ViewStyle> {
  return {
    opacity: height === null ? 0 : 1,
    transform: [
      { translateY: travel.interpolate({ inputRange: [0, 1], outputRange: [height ?? 0, 0] }) },
    ],
  };
}

/**
 * Slides the sheet up once its height is measured, and back down before `onDismiss` runs.
 */
function useSheetTravel(onDismiss: () => void): SheetTravel {
  const reduced = useReducedMotion();
  const [travel] = useState(() => new Animated.Value(0));
  const [height, setHeight] = useState<number | null>(null);

  useEffect(() => {
    if (height === null) return;
    Animated.timing(travel, {
      toValue: 1,
      duration: motionDuration(tokens.motion.duration.sheet, reduced),
      easing: ARRIVING,
      useNativeDriver: true,
    }).start();
  }, [height, reduced, travel]);

  return {
    sheetStyle: sheetStyleAt(travel, height),
    scrimOpacity: travel.interpolate({
      inputRange: [0, 1],
      outputRange: [0, tokens.scrim.opacity],
    }),
    measure: (event) => {
      setHeight(event.nativeEvent.layout.height);
    },
    leave: () => {
      Animated.timing(travel, {
        toValue: 0,
        duration: motionDuration(tokens.motion.duration.sheet, reduced),
        easing: LEAVING,
        useNativeDriver: true,
      }).start(() => {
        onDismiss();
      });
    },
  };
}

function SeasonRows({
  sheet,
  onPreview,
}: {
  readonly sheet: SeasonSheet;
  readonly onPreview: (row: SeasonSheetRow) => void;
}): React.JSX.Element {
  return (
    <>
      <FoodGroup food={sheet.food} />
      {sheet.groups.map((group) => (
        <MonthGroup group={group} key={group.heading} onPreview={onPreview} />
      ))}
    </>
  );
}

function SeasonSheetBody({
  sheet,
  at,
  units,
  previewing,
  onPreview,
}: {
  readonly sheet: SeasonSheet;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly previewing: SeasonSheetRow | null;
  readonly onPreview: (row: SeasonSheetRow | null) => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const footPadding = useFootPadding(SHEET_BODY_BOTTOM);
  return (
    <ScrollView
      contentContainerStyle={[styles.bodyContent, { paddingBottom: footPadding }]}
      style={styles.body}
      testID={SEASON_SHEET_BODY_ID}
    >
      {previewing === null ? (
        <SeasonRows onPreview={onPreview} sheet={sheet} />
      ) : (
        <RowPreview
          at={at}
          onBack={() => {
            onPreview(null);
          }}
          row={previewing}
          units={units}
        />
      )}
    </ScrollView>
  );
}

/**
 * Dims the screen behind the sheet and closes the sheet when tapped. The dimming sits on its own
 * view inside the tap target, because `opacity` would also fade the target's focus ring.
 */
function SheetScrim({
  opacity,
  onPress,
}: {
  readonly opacity: Animated.AnimatedInterpolation<number>;
  readonly onPress: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={CLOSE_THE_SEASON}
      accessibilityRole="button"
      onPress={onPress}
      style={styles.scrim}
    >
      <Animated.View style={[styles.scrimFill, { opacity }]} />
    </Pressable>
  );
}

function SeasonSheetHead({ sheet }: { readonly sheet: SeasonSheet }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.head}>
      <Text accessibilityRole="header" style={styles.title}>
        {sheet.title}
      </Text>
      <BodyText style={styles.meta}>{sheet.meta}</BodyText>
    </View>
  );
}

/**
 * Slides the season sheet up over a scrim that closes it when tapped.
 */
export function SeasonSheetView({
  sheet,
  at,
  units,
  onDismiss,
}: {
  readonly sheet: SeasonSheet;
  readonly at: Date;
  readonly units: UnitPreferences;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [previewing, setPreviewing] = useState<SeasonSheetRow | null>(null);
  const travel = useSheetTravel(onDismiss);
  return (
    <Modal
      animationType="none"
      onRequestClose={() => {
        if (previewing === null) travel.leave();
        else setPreviewing(null);
      }}
      transparent
      visible
    >
      <View style={styles.surface}>
        <SheetScrim onPress={travel.leave} opacity={travel.scrimOpacity} />
        <Animated.View
          onLayout={travel.measure}
          style={[styles.sheet, travel.sheetStyle]}
          testID={SEASON_SHEET_ID}
        >
          <SheetGrab />
          <ContentBlock style={styles.block}>
            <SeasonSheetHead sheet={sheet} />
            <SeasonSheetBody
              at={at}
              onPreview={setPreviewing}
              previewing={previewing}
              sheet={sheet}
              units={units}
            />
          </ContentBlock>
        </Animated.View>
      </View>
    </Modal>
  );
}
