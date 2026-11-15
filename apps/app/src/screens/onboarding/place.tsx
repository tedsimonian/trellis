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
import { recordLines } from '../../garden/record-lines';
import type { PlaceFailureCause, WorkingOn } from '../../garden/setup/place-phase';
import { placeKey, type PlaceSearchHandle } from '../../garden/setup/place-question';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../ui/theme';
import { useClock } from '../../device/use-clock';
import { ChoiceButton, QuietButton, WorkingMark } from '../../ui/controls';
import { PinIcon } from '../../ui/icons';
import { Pressable } from '../../ui/pressable';
import { Card, QuestionHeading } from '../../garden/setup/onboarding-frame';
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

function workingKind(flow: PlaceSearchHandle): WorkingOn['kind'] | null {
  const { phase } = flow.state;
  return phase.kind === 'working' ? phase.on.kind : null;
}

function SlowLookupNote({ shown }: { readonly shown: boolean }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  if (!shown) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={styles.hint}>
      {FINDING_YOUR_FROST_DATES}
    </Text>
  );
}

function workingPlaceKey(flow: PlaceSearchHandle): string | null {
  const { phase } = flow.state;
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

function failureShape(flow: PlaceSearchHandle): FailureShape | null {
  const { phase, town } = flow.state;
  if (phase.kind !== 'failed') return null;
  if (phase.cause === 'unmatched') return { heading: noTownCalled(town.trim()), hue: 'late' };
  return FAILURE_SHAPES[phase.cause];
}

function Aside({ flow }: { readonly flow: PlaceSearchHandle }): React.JSX.Element | null {
  const { phase } = flow.state;
  const shape = failureShape(flow);
  if (shape === null || phase.kind !== 'failed') return null;
  return <FailureCard heading={shape.heading} hue={shape.hue} sentence={phase.message} />;
}

function Unmatched({ flow }: { readonly flow: PlaceSearchHandle }): React.JSX.Element | null {
  const styles = useThemed(THEMES);
  const { phase, unmatched } = flow.state;
  if (unmatched === null || phase.kind === 'failed') return null;
  return (
    <Text accessibilityLiveRegion="polite" style={styles.hint}>
      {`${noTownCalled(unmatched)}. ${tryAnotherSearch(unmatched)}`}
    </Text>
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
  flow,
  slow,
}: {
  readonly flow: PlaceSearchHandle;
  readonly slow: boolean;
}): React.JSX.Element {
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
            slow={slow}
            working={key === takingKey}
          />
        );
      })}
    </View>
  );
}

export function PlaceSearch({
  flow,
  title = WHERE_IS_YOUR_GARDEN,
}: {
  readonly flow: PlaceSearchHandle;
  readonly title?: string;
}): React.JSX.Element {
  const styles = useThemed(THEMES);
  const scheme = useScheme();
  const { town } = flow.state;
  const on = workingKind(flow);
  const slow = useSlowLookup(on !== null);
  const working = on === 'location';
  return (
    <>
      <QuestionHeading body={WHY_PLACE} title={title} />
      <View style={styles.controls}>
        <TextField
          clearLabel={CLEAR_TOWN}
          label={TOWN_FIELD_LABEL}
          labelled={false}
          onChange={flow.setTown}
          onSubmit={flow.findTown}
          placeholder={TOWN_FIELD_LABEL}
          searching
          value={town}
        />
        <SlowLookupNote shown={on === 'search' && slow} />
        <Unmatched flow={flow} />
        <Aside flow={flow} />
      </View>
      <TownResults flow={flow} slow={slow} />
      <View style={styles.wrong}>
        <ChoiceButton
          icon={<PinIcon color={color('text.primary', scheme)} size={tokens.icon.size.md} />}
          label={working ? FINDING_YOU : USE_MY_LOCATION}
          onPress={flow.useMyLocation}
          working={working}
        />
        <SlowLookupNote shown={working && slow} />
        <Text style={styles.promise}>{LOCATION_PROMISE}</Text>
      </View>
    </>
  );
}

export function PlaceScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const styles = useThemed(THEMES);
  const today = deviceDateOf(useClock());
  const { place } = flow.state.answers;
  if (place !== null) {
    return (
      <>
        <QuestionHeading body={WHY_PLACE} title={WHERE_IS_YOUR_GARDEN} />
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
      <View style={styles.welcome}>
        <Text style={styles.welcomeName}>{APP_NAME}</Text>
        <Text style={styles.welcomePromise}>{WELCOME_PROMISE}</Text>
      </View>
      <PlaceSearch flow={flow} />
    </>
  );
}
