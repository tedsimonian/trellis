import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../../model/calendar';
import {
  COULD_NOT_PLACE_YOU,
  FINDING_YOU,
  FIND_THIS_PLACE,
  LOCATION_PROMISE,
  LOOKING,
  TOWN_FIELD_LABEL,
  TYPE_A_POSTCODE,
  USE_MY_LOCATION,
  WHERE_DO_YOU_LIVE,
  WHICH_TOWN,
  WHICH_TOWN_BODY,
  WHY_LOCATION,
  WHERE_IS_YOUR_GARDEN,
  WHY_PLACE,
  WRONG_PLACE,
} from '../../garden/onboarding-copy';
import { recordLines } from '../../garden/give-back';
import type { PlaceQuestionHandle } from '../../garden/place-question';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../ui/theme';
import { useClock } from '../../device/use-clock';
import { ChoiceButton, PrimaryButton, QuietButton } from '../../ui/controls';
import { PinIcon, SunIcon } from '../../ui/icons';
import { Pressable } from '../../ui/pressable';
import { Card, Question } from '../../garden/onboarding';
import { StepFoot } from './step-foot';
import { TextField } from '../../ui/text-field';
import { FailureCard } from '../../message/statements';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    controls: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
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

function Aside({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element | null {
  const { phase } = flow.state;
  if (phase.kind !== 'failed') return null;
  return <FailureCard heading={COULD_NOT_PLACE_YOU} sentence={phase.message} />;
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
  const working = flow.state.phase.kind === 'working';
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
}: {
  readonly label: string;
  readonly onPress: () => void;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.townRow, pressed && styles.townRowPressed]}
    >
      <PinIcon color={color('text.muted', scheme)} size={tokens.icon.size.md} />
      <Text style={styles.townLabel}>{label}</Text>
    </Pressable>
  );
}

export function TownScreen({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { town, matches } = flow.state;
  return (
    <>
      <Question body={WHICH_TOWN_BODY} title={WHICH_TOWN} />
      <View style={styles.controls}>
        <TextField
          label={TOWN_FIELD_LABEL}
          onChange={flow.setTown}
          onSubmit={flow.findTown}
          value={town}
        />
        <Aside flow={flow} />
      </View>
      <View style={styles.results}>
        {matches.map((place) => (
          <TownRow
            key={`${place.label}-${String(place.latitude)}-${String(place.longitude)}`}
            label={place.label}
            onPress={() => {
              flow.takeMatch(place);
            }}
          />
        ))}
      </View>
    </>
  );
}

export function TownFoot({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const { town, phase } = flow.state;
  const working = phase.kind === 'working';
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
  const { town, matches, phase } = flow.state;
  const working = phase.kind === 'working';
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
          label={TOWN_FIELD_LABEL}
          labelled={false}
          onChange={flow.setTown}
          onSubmit={flow.findTown}
          searchPlaceholder={TOWN_FIELD_LABEL}
          value={town}
        />
        <Aside flow={flow} />
      </View>
      <View style={styles.results}>
        {matches.map((match) => (
          <TownRow
            key={`${match.label}-${String(match.latitude)}-${String(match.longitude)}`}
            label={match.label}
            onPress={() => {
              flow.takeMatch(match);
            }}
          />
        ))}
      </View>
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
