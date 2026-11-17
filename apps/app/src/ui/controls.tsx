import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { Children, createContext, useCallback, useContext, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { textStyle, useScheme, useThemed } from './theme';
import { CheckIcon } from './icons';
import { Pressable } from './pressable';

// `TouchableOpacity` fades the whole control, dropping its contrast at the moment it is being watched; a `Pressable` steps a pressed style instead.

export interface ControlProps {
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
}

const DISCLOSURE_RULE_GAP = 1;

const DISCLOSURE_LABEL_WEIGHT = '600';

// React Native counts a border inside the box, so a thicker outline eats into the padding rather than growing a control held to a minimum height.
const SELECTED_OUTLINE_WIDTH = tokens.border.heavy;

const CHOICE_TICK_SIZE = tokens.icon.size.sm;

export const CHOICE_GLYPH_SIZE = tokens.icon.size.md;

const PRIMARY_ICON_GAP = tokens.space.sm;

const WORKING_MARK_INSET = tokens.space.md;

const WORKING_MARK_INSET_BESIDE_TICK = WORKING_MARK_INSET + CHOICE_TICK_SIZE + tokens.space.sm;

const WORKING_MARK = StyleSheet.create({
  mark: {
    alignItems: 'center',
    bottom: 0,
    flexDirection: 'row',
    gap: tokens.space['2xs'],
    position: 'absolute',
    top: 0,
  },
}).mark;

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    choice: {
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.xs,
    },
    choiceBody: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: tokens.space.sm,
    },
    choiceBodyBounded: {
      maxWidth: '100%',
    },
    choiceBodyTicked: {
      gap: tokens.space.xs,
    },
    choiceBodyWide: {
      alignSelf: 'stretch',
    },
    choiceLabel: {
      ...textStyle('titleMedium'),
      color: color('action.secondaryLabel', scheme),
      flexShrink: 1,
      textAlign: 'center',
    },
    choiceWordsWide: {
      flexGrow: 1,
    },
    choiceWords: {
      flexShrink: 1,
    },
    choiceCaption: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    choiceWordsStart: {
      textAlign: 'left',
    },
    choiceLeading: {
      // A `Pressable` lays out as a column, so `justifyContent: 'flex-start'` would move the label up rather than to the leading edge.
      alignItems: 'flex-start',
    },
    choicePressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    choiceSelected: {
      borderColor: color('action.primaryFill', scheme),
      borderWidth: SELECTED_OUTLINE_WIDTH,
    },
    choiceWorking: {
      backgroundColor: color('bg.sunken', scheme),
    },
    choiceShut: {
      backgroundColor: color('bg.sunken', scheme),
      borderColor: color('border.hairline', scheme),
    },
    choiceShutLabel: {
      color: color('text.disabled', scheme),
    },
    danger: {
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: color('bg.raised', scheme),
      borderColor: color('status.late.ink', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.xs,
    },
    dangerLabel: {
      ...textStyle('titleMedium'),
      color: color('status.late.ink', scheme),
      textAlign: 'center',
    },
    dangerPressed: {
      backgroundColor: color('status.late.surface', scheme),
    },
    choiceRow: {
      alignSelf: 'stretch',
      flexDirection: 'row',
      gap: tokens.touch.gap,
    },
    choiceRowItem: {
      flexBasis: 0,
      flexGrow: 1,
      flexShrink: 1,
    },
    choiceRowStacked: {
      flexDirection: 'column',
    },
    choiceRowItemStacked: {
      flexBasis: 'auto',
    },
    primary: {
      alignItems: 'center',
      alignSelf: 'stretch',
      backgroundColor: color('action.primaryFill', scheme),
      borderRadius: tokens.radius.md,
      justifyContent: 'center',
      minHeight: tokens.touch.primary,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.xs,
    },
    primaryContent: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: PRIMARY_ICON_GAP,
    },
    primaryDisabled: {
      backgroundColor: color('bg.sunken', scheme),
    },
    primaryDisabledLabel: {
      color: color('text.disabled', scheme),
    },
    primaryLabel: {
      ...textStyle('titleMedium'),
      color: color('action.primaryLabel', scheme),
      textAlign: 'center',
    },
    primaryPressed: {
      backgroundColor: color('action.primaryFillPressed', scheme),
    },
    disclosure: {
      alignSelf: 'flex-start',
      justifyContent: 'center',
      minHeight: tokens.touch.min,
    },
    disclosureLabel: {
      ...textStyle('bodyMedium'),
      borderBottomColor: color('action.quietLabel', scheme),
      borderBottomWidth: tokens.border.meaningful,
      color: color('action.quietLabel', scheme),
      fontWeight: DISCLOSURE_LABEL_WEIGHT,
      paddingBottom: DISCLOSURE_RULE_GAP,
    },
    disclosed: {
      borderLeftColor: color('border.hairline', scheme),
      borderLeftWidth: tokens.border.meaningful,
      marginTop: tokens.space['2xs'],
      paddingLeft: tokens.space.sm,
    },
    disclosedText: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
    },
    outline: {
      alignItems: 'center',
      alignSelf: 'stretch',
      borderColor: color('action.outline', scheme),
      borderRadius: tokens.radius.md,
      borderWidth: tokens.border.meaningful,
      justifyContent: 'center',
      minHeight: tokens.touch.control,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.xs,
    },
    outlineFit: {
      alignSelf: 'flex-start',
      minHeight: tokens.touch.min,
    },
    outlineLabel: {
      ...textStyle('titleSmall'),
      color: color('action.secondaryLabel', scheme),
      textAlign: 'center',
    },
    outlinePressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    primaryWorking: {
      backgroundColor: color('action.primaryFillPressed', scheme),
    },
    outlineWorking: {
      backgroundColor: color('bg.sunken', scheme),
    },
    workingPip: {
      borderRadius: tokens.radius.pill,
      height: tokens.working.pip.size,
      width: tokens.working.pip.size,
    },
    quiet: {
      alignItems: 'center',
      alignSelf: 'stretch',
      justifyContent: 'center',
      minHeight: tokens.touch.min,
      paddingHorizontal: tokens.space.md,
      paddingVertical: tokens.space.xs,
    },
    quietLabel: {
      ...textStyle('bodyLarge'),
      color: color('action.quietLabel', scheme),
      textDecorationLine: 'underline',
      textAlign: 'center',
    },
    quietPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * Draws the working pips in the ink the caller hands over. React Native has no `currentColor`, so the caller resolves the ink its own label is drawn in.
 */
export function WorkingMark({
  ink,
  inset,
}: {
  readonly ink: string;
  readonly inset: number;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={[WORKING_MARK, { right: inset }]}>
      {tokens.working.pip.opacities.map((opacity) => (
        <View key={opacity} style={[styles.workingPip, { backgroundColor: ink, opacity }]} />
      ))}
    </View>
  );
}

export function PrimaryButton({
  label,
  onPress,
  disabled = false,
  working = false,
  icon = null,
}: ControlProps & {
  readonly working?: boolean;
  readonly icon?: React.ReactNode;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  const shut = disabled && !working;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: working, disabled: disabled || working }}
      disabled={disabled || working}
      onPress={onPress}
      style={({ pressed }) => [
        styles.primary,
        pressed && styles.primaryPressed,
        shut && styles.primaryDisabled,
        working && styles.primaryWorking,
      ]}
    >
      <View style={styles.primaryContent}>
        {icon}
        <Text style={[styles.primaryLabel, shut && styles.primaryDisabledLabel]}>{label}</Text>
      </View>
      {working ? (
        <WorkingMark ink={color('action.primaryLabel', scheme)} inset={WORKING_MARK_INSET} />
      ) : null}
    </Pressable>
  );
}

export function ChoiceButton({
  label,
  onPress,
  icon = null,
  selected = false,
  leading = false,
  working = false,
  disabled = false,
  spokenLabel,
  caption,
}: ControlProps & {
  readonly icon?: React.ReactNode;
  readonly caption?: string;
  readonly selected?: boolean;
  readonly leading?: boolean;
  readonly working?: boolean;
  readonly spokenLabel?: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const drawing = choiceDrawing({ selected, marked: icon !== null, working, disabled });
  const inert = disabled || working;
  return (
    <Pressable
      accessibilityLabel={spokenLabel}
      accessibilityRole="button"
      accessibilityState={{ busy: working, disabled: inert, selected }}
      disabled={inert}
      onPress={onPress}
      style={({ pressed }) => [
        styles.choice,
        leading && styles.choiceLeading,
        selected && styles.choiceSelected,
        pressed && styles.choicePressed,
        drawing.shut && styles.choiceShut,
        working && styles.choiceWorking,
      ]}
    >
      <ChoiceFace caption={caption} drawing={drawing} icon={icon} label={label} leading={leading} />
      {working ? (
        <WorkingMark
          ink={color('action.secondaryLabel', scheme)}
          inset={drawing.wide ? WORKING_MARK_INSET_BESIDE_TICK : WORKING_MARK_INSET}
        />
      ) : null}
    </Pressable>
  );
}

export function DangerButton({
  label,
  onPress,
  disabled,
}: Pick<ControlProps, 'label' | 'onPress'> & { readonly disabled: boolean }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.danger,
        pressed && styles.dangerPressed,
        disabled && styles.choiceShut,
      ]}
    >
      <Text style={[styles.dangerLabel, disabled && styles.choiceShutLabel]}>{label}</Text>
    </Pressable>
  );
}

function choiceDrawing({
  selected,
  marked,
  working,
  disabled,
}: {
  readonly selected: boolean;
  readonly marked: boolean;
  readonly working: boolean;
  readonly disabled: boolean;
}): {
  readonly shut: boolean;
  readonly wide: boolean;
  readonly ticked: boolean;
} {
  return {
    shut: disabled && !working,
    wide: selected && marked,
    ticked: selected && !marked,
  };
}

type ChoiceDrawing = ReturnType<typeof choiceDrawing>;

const ChoiceWrapContext = createContext<(() => void) | null>(null);

function WrapReportingLabel({
  label,
  style,
}: {
  readonly label: string;
  readonly style: StyleProp<TextStyle>;
}): React.JSX.Element {
  const reportWrapped = useContext(ChoiceWrapContext);
  return (
    <Text
      onTextLayout={(event) => {
        if (event.nativeEvent.lines.length > 1) reportWrapped?.();
      }}
      style={style}
    >
      {label}
    </Text>
  );
}

function choiceWordsFit(
  drawing: ChoiceDrawing,
  leading: boolean,
): { readonly bounded: boolean; readonly startAligned: boolean } {
  return { bounded: !drawing.ticked || leading, startAligned: drawing.wide || leading };
}

function choiceBodyStyles(
  styles: ReturnType<typeof createStyles>,
  drawing: ChoiceDrawing,
  bounded: boolean,
): StyleProp<ViewStyle> {
  return [
    styles.choiceBody,
    bounded && styles.choiceBodyBounded,
    drawing.ticked && styles.choiceBodyTicked,
    drawing.wide && styles.choiceBodyWide,
  ];
}

function choiceLabelStyles(
  styles: ReturnType<typeof createStyles>,
  drawing: ChoiceDrawing,
  startAligned: boolean,
): StyleProp<TextStyle> {
  return [
    styles.choiceLabel,
    drawing.shut && styles.choiceShutLabel,
    drawing.wide && styles.choiceWordsWide,
    startAligned && styles.choiceWordsStart,
  ];
}

function ChoiceFace({
  caption,
  drawing,
  icon,
  label,
  leading,
}: {
  readonly caption: string | undefined;
  readonly drawing: ChoiceDrawing;
  readonly icon: React.ReactNode;
  readonly label: string;
  readonly leading: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const tick = <CheckIcon color={color('action.primaryFill', scheme)} size={CHOICE_TICK_SIZE} />;
  const { bounded, startAligned } = choiceWordsFit(drawing, leading);
  const words = (
    <WrapReportingLabel label={label} style={choiceLabelStyles(styles, drawing, startAligned)} />
  );
  return (
    <View style={choiceBodyStyles(styles, drawing, bounded)}>
      {drawing.ticked ? tick : icon}
      {caption === undefined ? (
        words
      ) : (
        <View style={styles.choiceWords}>
          {words}
          <Text style={styles.choiceCaption}>{caption}</Text>
        </View>
      )}
      {drawing.wide ? tick : null}
    </View>
  );
}

/**
 * Lays its choices out in a row that stacks once one of them wraps. `Children.map` carries each choice's own key onto the box drawn around it, where a plain map would key the boxes by position.
 */
export function ChoiceRow({
  children,
  alwaysStacked = false,
}: {
  readonly children: readonly React.ReactNode[];
  readonly alwaysStacked?: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const [wrapped, setWrapped] = useState(false);
  const stacked = wrapped || alwaysStacked;
  const [width, setWidth] = useState(0);
  const stack = useCallback(() => {
    setWrapped(true);
  }, []);
  return (
    <View
      onLayout={(event) => {
        const next = event.nativeEvent.layout.width;
        if (next === width) return;
        setWidth(next);
        if (width !== 0 && wrapped) setWrapped(false);
      }}
      style={[styles.choiceRow, stacked && styles.choiceRowStacked]}
    >
      <ChoiceWrapContext.Provider value={stack}>
        {/* `Children.map` carries each control's own key onto the box drawn around it, where a plain map would key the boxes by position. */}
        {Children.map(children, (child) => (
          <View style={[styles.choiceRowItem, stacked && styles.choiceRowItemStacked]}>
            {child}
          </View>
        ))}
      </ChoiceWrapContext.Provider>
    </View>
  );
}

export function DisclosureButton({
  label,
  onPress,
  expanded,
  name,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly expanded?: boolean;
  readonly name?: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityLabel={name}
      accessibilityRole="button"
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      onPress={onPress}
      style={styles.disclosure}
    >
      <Text style={styles.disclosureLabel}>{label}</Text>
    </Pressable>
  );
}

function DisclosedRegion({ text }: { readonly text: string }): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <View style={styles.disclosed}>
      <Text style={styles.disclosedText}>{text}</Text>
    </View>
  );
}

export function Disclosure({
  closed,
  open,
  text,
}: {
  readonly closed: string;
  readonly open: string;
  readonly text: string;
}): React.JSX.Element {
  const [showing, setShowing] = useState(false);
  return (
    <View>
      <DisclosureButton
        expanded={showing}
        label={showing ? open : closed}
        onPress={() => {
          setShowing((was) => !was);
        }}
      />
      {showing ? <DisclosedRegion text={text} /> : null}
    </View>
  );
}

export function OutlineButton({
  label,
  onPress,
  working = false,
  fit = false,
}: ControlProps & { readonly working?: boolean; readonly fit?: boolean }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: working, disabled: working }}
      disabled={working}
      onPress={onPress}
      style={({ pressed }) => [
        styles.outline,
        fit && styles.outlineFit,
        pressed && styles.outlinePressed,
        working && styles.outlineWorking,
      ]}
    >
      <WrapReportingLabel label={label} style={styles.outlineLabel} />
      {working ? (
        <WorkingMark ink={color('action.secondaryLabel', scheme)} inset={WORKING_MARK_INSET} />
      ) : null}
    </Pressable>
  );
}

export function QuietButton({ label, onPress, disabled = false }: ControlProps): React.JSX.Element {
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.quiet, pressed && styles.quietPressed]}
    >
      <Text style={styles.quietLabel}>{label}</Text>
    </Pressable>
  );
}
