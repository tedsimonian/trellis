import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../../model/calendar';
import {
  COULD_NOT_PLACE_YOU,
  FINDING_YOU,
  FIND_THIS_PLACE,
  FOUND_YOU,
  LOCATION_PROMISE,
  LOOKING,
  NO_PLACE_HEADING,
  NO_PLACE_SENTENCE,
  TELL_ME_THE_TOWN,
  TOWN_FIELD_LABEL,
  TYPE_A_POSTCODE,
  USE_MY_LOCATION,
  WHERE_DO_YOU_LIVE,
  WHICH_TOWN,
  WHICH_TOWN_BODY,
  WHY_LOCATION,
  WRONG_CITY,
} from '../../garden/onboarding-copy';
import { recordLine } from '../../garden/give-back';
import type { PlaceQuestionHandle } from '../../garden/place-question';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../ui/theme';
import { useClock } from '../../device/use-clock';
import { zoneLine } from '../../you/copy';
import { PrimaryButton, QuietButton } from '../../ui/controls';
import { PinIcon, SunIcon } from '../../ui/icons';
import { Pressable } from '../../ui/pressable';
import { Card, MissingAnswer, Question } from '../../garden/onboarding';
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

export function LiveFoot({
  flow,
  onBack = null,
}: {
  readonly flow: PlaceQuestionHandle;
  readonly onBack?: (() => void) | null;
}): React.JSX.Element {
  const working = flow.state.phase.kind === 'working';
  return (
    <StepFoot onBack={onBack}>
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

export function TownFoot({
  flow,
  onBack = null,
}: {
  readonly flow: PlaceQuestionHandle;
  readonly onBack?: (() => void) | null;
}): React.JSX.Element {
  const { town, phase } = flow.state;
  const working = phase.kind === 'working';
  return (
    <StepFoot onBack={onBack}>
      <PrimaryButton
        disabled={town.length === 0}
        label={working ? LOOKING : FIND_THIS_PLACE}
        onPress={flow.findTown}
        working={working}
      />
    </StepFoot>
  );
}

export function FoundScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const today = deviceDateOf(useClock());
  const place = flow.state.answers.place;
  if (place === null) {
    return (
      <MissingAnswer
        action={TELL_ME_THE_TOWN}
        heading={NO_PLACE_HEADING}
        onAction={flow.typeATown}
        sentence={NO_PLACE_SENTENCE}
      />
    );
  }
  const { climate } = place;
  return (
    <>
      <Text style={styles.kicker}>{FOUND_YOU}</Text>
      <Text style={styles.place}>{place.location.label}</Text>
      <Card
        body={recordLine(climate, today)}
        heading={zoneLine(climate.hardiness_zone)}
        rule="growth"
      />
      <View style={styles.wrong}>
        <QuietButton label={WRONG_CITY} onPress={flow.typeATown} />
      </View>
    </>
  );
}
