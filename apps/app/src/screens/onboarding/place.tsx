import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../../model/calendar';
import {
  CLEAR_TOWN,
  COULD_NOT_PLACE_YOU,
  FINDING_YOU,
  FIND_THIS_PLACE,
  FROST_SEASON_ONLY,
  LOCATION_PROMISE,
  LOOKING,
  NORTHERN_HALF_ONLY,
  TOWN_FIELD_LABEL,
  TRY_A_ZIP_CODE,
  TYPE_A_POSTCODE,
  TYPE_YOUR_TOWN_INSTEAD,
  USE_MY_LOCATION,
  WHERE_DO_YOU_LIVE,
  WHICH_TOWN,
  WHICH_TOWN_BODY,
  WHY_LOCATION,
  WHERE_IS_YOUR_GARDEN,
  WHY_PLACE,
  WRONG_PLACE,
  noTownCalled,
} from '../../garden/onboarding-copy';
import { recordLines } from '../../garden/give-back';
import type { WorkingOn } from '../../garden/place-finder';
import { placeKey, type PlaceQuestionHandle } from '../../garden/place-question';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../ui/theme';
import { useClock } from '../../device/use-clock';
import { ChoiceButton, PrimaryButton, QuietButton, WorkingMark } from '../../ui/controls';
import { PinIcon, SunIcon } from '../../ui/icons';
import { Pressable } from '../../ui/pressable';
import { Card, Question } from '../../garden/onboarding';
import { StepFoot } from './step-foot';
import { TextField } from '../../ui/text-field';
import { FailureCard, type FailureHue } from '../../message/statements';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    controls: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    hint: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      marginTop: tokens.space.sm,
    },
    kicker: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    place: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.md,
      marginTop: tokens.space.xs,
    },
    promise: {
      ...textStyle('bodyMedium'),
      color: color('text.muted', scheme),
      marginTop: tokens.space.sm,
    },
    results: {
      marginTop: tokens.space.sm,
    },
    townLabel: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      flexShrink: 1,
    },
    townRow: {
      alignItems: 'center',
      borderBottomColor: color('border.hairline', scheme),
      borderBottomWidth: tokens.border.hairline,
      flexDirection: 'row',
      gap: tokens.space.sm,
      minHeight: tokens.touch.control,
      paddingVertical: tokens.space.xs,
    },
    townRowPressed: {
      backgroundColor: color('bg.sunken', scheme),
    },
    wrong: {
      marginTop: tokens.space.md,
    },
  });
}

const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

const WORKING_MARK_INSET = tokens.space.sm;

function workingKind(flow: PlaceQuestionHandle): WorkingOn['kind'] | null {
  const { phase } = flow.state;
  return phase.kind === 'working' ? phase.on.kind : null;
}

function workingPlaceKey(flow: PlaceQuestionHandle): string | null {
  const { phase } = flow.state;
  return phase.kind === 'working' && phase.on.kind === 'place' ? phase.on.key : null;
}

interface FailureShape {
  readonly heading: string;
  readonly hue: FailureHue;
}

function failureShape(flow: PlaceQuestionHandle): FailureShape | null {
  const { phase, town } = flow.state;
  if (phase.kind !== 'failed') return null;
  switch (phase.cause) {
    case 'refused':
      return { heading: TYPE_YOUR_TOWN_INSTEAD, hue: 'rest' };
    case 'southern':
      return { heading: NORTHERN_HALF_ONLY, hue: 'late' };
    case 'frost-free':
      return { heading: FROST_SEASON_ONLY, hue: 'late' };
    case 'unmatched':
      return { heading: noTownCalled(town.trim()), hue: 'late' };
    case 'other':
      return { heading: COULD_NOT_PLACE_YOU, hue: 'late' };
  }
}

function Aside({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element | null {
  const { phase } = flow.state;
  const shape = failureShape(flow);
  if (shape === null || phase.kind !== 'failed') return null;
  return <FailureCard heading={shape.heading} hue={shape.hue} sentence={phase.message} />;
}

function Unmatched({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const { phase, unmatched } = flow.state;
  if (unmatched === null || phase.kind === 'failed') return null;
  return (
    <Text accessibilityLiveRegion="polite" style={styles.hint}>
      {`${noTownCalled(unmatched)}. ${TRY_A_ZIP_CODE}`}
    </Text>
  );
}

export function LiveScreen({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <>
      <SunIcon color={color('status.cold.base', scheme)} size={tokens.icon.size.xl} />
      <Question above="glyph" body={WHY_LOCATION} title={WHERE_DO_YOU_LIVE} />
      <Text style={styles.promise}>{LOCATION_PROMISE}</Text>
      <Aside flow={flow} />
    </>
  );
}

export function LiveFoot({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const working = workingKind(flow) === 'location';
  return (
    <StepFoot>
      <PrimaryButton
        label={working ? FINDING_YOU : USE_MY_LOCATION}
        onPress={flow.useMyLocation}
        working={working}
      />
      <QuietButton label={TYPE_A_POSTCODE} onPress={flow.typeATown} />
    </StepFoot>
  );
}

function TownRow({
  label,
  onPress,
  working,
  disabled,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly working: boolean;
  readonly disabled: boolean;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy: working, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.townRow, pressed && styles.townRowPressed]}
    >
      <PinIcon color={color('text.muted', scheme)} size={tokens.icon.size.md} />
      <Text style={styles.townLabel}>{label}</Text>
      {working ? (
        <WorkingMark ink={color('text.muted', scheme)} inset={WORKING_MARK_INSET} />
      ) : null}
    </Pressable>
  );
}

function TownResults({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const takingKey = workingPlaceKey(flow);
  const busy = flow.state.phase.kind === 'working';
  return (
    <View style={styles.results}>
      {flow.state.matches.map((place) => {
        const key = placeKey(place);
        return (
          <TownRow
            disabled={busy}
            key={key}
            label={place.label}
            onPress={() => {
              flow.takeMatch(place);
            }}
            working={key === takingKey}
          />
        );
      })}
    </View>
  );
}

export function TownScreen({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { town } = flow.state;
  return (
    <>
      <Question body={WHICH_TOWN_BODY} title={WHICH_TOWN} />
      <View style={styles.controls}>
        <TextField
          clearLabel={CLEAR_TOWN}
          label={TOWN_FIELD_LABEL}
          onChange={flow.setTown}
          onSubmit={flow.findTown}
          value={town}
        />
        <Unmatched flow={flow} />
        <Aside flow={flow} />
      </View>
      <TownResults flow={flow} />
    </>
  );
}

export function TownFoot({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const { town } = flow.state;
  const working = workingKind(flow) === 'search';
  return (
    <StepFoot>
      <PrimaryButton
        disabled={town.length === 0}
        label={working ? LOOKING : FIND_THIS_PLACE}
        onPress={flow.findTown}
        working={working}
      />
    </StepFoot>
  );
}

export function PlaceScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const today = deviceDateOf(useClock());
  const { place } = flow.state.answers;
  const { town } = flow.state;
  const working = workingKind(flow) === 'location';
  if (place !== null) {
    return (
      <>
        <Question body={WHY_PLACE} title={WHERE_IS_YOUR_GARDEN} />
        <Text style={styles.place}>{place.location.label}</Text>
        <Card {...recordLines(place.climate, today)} rule="growth" />
        <View style={styles.wrong}>
          <QuietButton label={WRONG_PLACE} onPress={flow.changePlace} />
        </View>
      </>
    );
  }
  return (
    <>
      <Question body={WHY_PLACE} title={WHERE_IS_YOUR_GARDEN} />
      <View style={styles.controls}>
        <TextField
          clearLabel={CLEAR_TOWN}
          label={TOWN_FIELD_LABEL}
          labelled={false}
          onChange={flow.setTown}
          onSubmit={flow.findTown}
          searchPlaceholder={TOWN_FIELD_LABEL}
          value={town}
        />
        <Unmatched flow={flow} />
        <Aside flow={flow} />
      </View>
      <TownResults flow={flow} />
      <View style={styles.wrong}>
        <ChoiceButton
          icon={<PinIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />}
          label={working ? FINDING_YOU : USE_MY_LOCATION}
          onPress={flow.useMyLocation}
          working={working}
        />
        <Text style={styles.promise}>{LOCATION_PROMISE}</Text>
      </View>
    </>
  );
}
