import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { deviceDateOf } from '../../model/calendar';
import {
  APP_NAME,
  CLEAR_TOWN,
  COULD_NOT_GET_FROST_DATES,
  COULD_NOT_PLACE_YOU,
  FINDING_YOU,
  FINDING_YOUR_FROST_DATES,
  FROST_SEASON_ONLY,
  LOCATION_PROMISE,
  NORTHERN_HALF_ONLY,
  TOWN_FIELD_LABEL,
  TYPE_YOUR_TOWN_INSTEAD,
  USE_MY_LOCATION,
  WELCOME_PROMISE,
  WHERE_IS_YOUR_GARDEN,
  WHY_PLACE,
  WRONG_PLACE,
  noTownCalled,
  tryAnotherSearch,
} from '../../garden/setup/onboarding-copy';
import { climateRecordLines } from '../../garden/climate-record-lines';
import type { PlaceFailureCause, WorkingOn } from '../../garden/setup/place-phase';
import { placeKey, type PlaceSearchHandle } from '../../garden/setup/place-question';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../ui/theme';
import { useClock } from '../../device/use-clock';
import { ChoiceButton, QuietButton, WorkingMark } from '../../ui/controls';
import { PinIcon } from '../../ui/icons';
import { Pressable } from '../../ui/pressable';
import { Card } from '../../ui/card';
import { QuestionHeading } from '../../ui/question-heading';
import { TextField } from '../../ui/text-field';
import { FailureCard, type FailureHue } from '../../ui/failure-card';
import { BodyText } from '../../ui/body-text';

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    controls: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    hint: {
      marginTop: tokens.space.sm,
    },
    welcome: {
      marginBottom: tokens.space.lg,
    },
    welcomeName: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    welcomePromise: {
      ...textStyle('titleMedium'),
      color: color('text.primary', scheme),
      marginTop: tokens.space['2xs'],
    },
    place: {
      ...textStyle('displayMedium'),
      color: color('text.primary', scheme),
      marginBottom: tokens.space.md,
      marginTop: tokens.space.xs,
    },
    promise: {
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

const SLOW_LOOKUP_AFTER_MS = 3000;

function useSlowLookup(working: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!working) return undefined;
    const timer = setTimeout(() => {
      setSlow(true);
    }, SLOW_LOOKUP_AFTER_MS);
    return () => {
      clearTimeout(timer);
      setSlow(false);
    };
  }, [working]);
  return slow;
}

function workingKind(placeSearch: PlaceSearchHandle): WorkingOn['kind'] | null {
  const { phase } = placeSearch.state;
  return phase.kind === 'working' ? phase.on.kind : null;
}

function SlowLookupNote({ shown }: { readonly shown: boolean }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (!shown) return null;
  return (
    <BodyText accessibilityLiveRegion="polite" style={styles.hint} tone="muted">
      {FINDING_YOUR_FROST_DATES}
    </BodyText>
  );
}

function workingPlaceKey(placeSearch: PlaceSearchHandle): string | null {
  const { phase } = placeSearch.state;
  return phase.kind === 'working' && phase.on.kind === 'place' ? phase.on.key : null;
}

interface FailureShape {
  readonly heading: string;
  readonly hue: FailureHue;
}

const FAILURE_SHAPES: Readonly<Record<Exclude<PlaceFailureCause, 'unmatched'>, FailureShape>> = {
  refused: { heading: TYPE_YOUR_TOWN_INSTEAD, hue: 'rest' },
  southern: { heading: NORTHERN_HALF_ONLY, hue: 'late' },
  'frost-free': { heading: FROST_SEASON_ONLY, hue: 'late' },
  'frost-dates': { heading: COULD_NOT_GET_FROST_DATES, hue: 'late' },
  other: { heading: COULD_NOT_PLACE_YOU, hue: 'late' },
};

function failureShape(placeSearch: PlaceSearchHandle): FailureShape | null {
  const { phase, town } = placeSearch.state;
  if (phase.kind !== 'failed') return null;
  if (phase.cause === 'unmatched') return { heading: noTownCalled(town.trim()), hue: 'late' };
  return FAILURE_SHAPES[phase.cause];
}

function Aside({
  placeSearch,
}: {
  readonly placeSearch: PlaceSearchHandle;
}): React.JSX.Element | null {
  const { phase } = placeSearch.state;
  const shape = failureShape(placeSearch);
  if (shape === null || phase.kind !== 'failed') return null;
  return <FailureCard heading={shape.heading} hue={shape.hue} sentence={phase.message} />;
}

function Unmatched({
  placeSearch,
}: {
  readonly placeSearch: PlaceSearchHandle;
}): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const { phase, unmatched } = placeSearch.state;
  if (unmatched === null || phase.kind === 'failed') return null;
  return (
    <BodyText accessibilityLiveRegion="polite" style={styles.hint} tone="muted">
      {`${noTownCalled(unmatched)}. ${tryAnotherSearch(unmatched)}`}
    </BodyText>
  );
}

function TownRow({
  label,
  onPress,
  working,
  slow,
  disabled,
}: {
  readonly label: string;
  readonly onPress: () => void;
  readonly working: boolean;
  readonly slow: boolean;
  readonly disabled: boolean;
}): React.JSX.Element {
  const scheme = useScheme();
  const styles = useThemed(THEMES);
  return (
    <>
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
      <SlowLookupNote shown={working && slow} />
    </>
  );
}

function TownResults({
  placeSearch,
  slow,
}: {
  readonly placeSearch: PlaceSearchHandle;
  readonly slow: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const takingKey = workingPlaceKey(placeSearch);
  const busy = placeSearch.state.phase.kind === 'working';
  return (
    <View style={styles.results}>
      {placeSearch.state.matches.map((place) => {
        const key = placeKey(place);
        return (
          <TownRow
            disabled={busy}
            key={key}
            label={place.label}
            onPress={() => {
              placeSearch.takeMatch(place);
            }}
            slow={slow}
            working={key === takingKey}
          />
        );
      })}
    </View>
  );
}

function UseMyLocation({
  placeSearch,
  slow,
}: {
  readonly placeSearch: PlaceSearchHandle;
  readonly slow: boolean;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const working = workingKind(placeSearch) === 'location';
  return (
    <View style={styles.wrong}>
      <ChoiceButton
        icon={<PinIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />}
        label={working ? FINDING_YOU : USE_MY_LOCATION}
        onPress={placeSearch.useMyLocation}
        working={working}
      />
      <SlowLookupNote shown={working && slow} />
      <BodyText style={styles.promise} tone="muted">
        {LOCATION_PROMISE}
      </BodyText>
    </View>
  );
}

export function PlaceSearch({
  placeSearch,
  title = WHERE_IS_YOUR_GARDEN,
}: {
  readonly placeSearch: PlaceSearchHandle;
  readonly title?: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const { town } = placeSearch.state;
  const on = workingKind(placeSearch);
  const slow = useSlowLookup(on !== null);
  return (
    <>
      <QuestionHeading body={WHY_PLACE} title={title} />
      <View style={styles.controls}>
        <TextField
          clearLabel={CLEAR_TOWN}
          label={TOWN_FIELD_LABEL}
          labelled={false}
          onChange={placeSearch.setTown}
          onSubmit={placeSearch.findTown}
          placeholder={TOWN_FIELD_LABEL}
          searching
          value={town}
        />
        <SlowLookupNote shown={on === 'search' && slow} />
        <Unmatched placeSearch={placeSearch} />
        <Aside placeSearch={placeSearch} />
      </View>
      <TownResults placeSearch={placeSearch} slow={slow} />
      <UseMyLocation placeSearch={placeSearch} slow={slow} />
    </>
  );
}

export function PlaceScreen({
  onboarding,
}: {
  readonly onboarding: OnboardingHandle;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const today = deviceDateOf(useClock());
  const { place } = onboarding.state.answers;
  if (place !== null) {
    return (
      <>
        <QuestionHeading body={WHY_PLACE} title={WHERE_IS_YOUR_GARDEN} />
        <Text style={styles.place}>{place.location.label}</Text>
        <Card {...climateRecordLines(place.climate, today)} rule="growth" />
        <View style={styles.wrong}>
          <QuietButton label={WRONG_PLACE} onPress={onboarding.changePlace} />
        </View>
      </>
    );
  }
  return (
    <>
      <View style={styles.welcome}>
        <Text style={styles.welcomeName}>{APP_NAME}</Text>
        <Text style={styles.welcomePromise}>{WELCOME_PROMISE}</Text>
      </View>
      <PlaceSearch placeSearch={onboarding} />
    </>
  );
}
