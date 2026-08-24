import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import { dateOfDayOfYear, dayAndMonth, deviceDateOf } from '../../day/calendar';
import {
  COULD_NOT_PLACE_YOU,
  FINDING_YOU,
  FIND_THIS_PLACE,
  FOUND_YOU,
  LOCATION_PROMISE,
  LOOKING,
  NEXT,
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
  frostDatesLine,
  seasonLengthLine,
} from '../../onboarding/copy';
import type { PlaceQuestionHandle } from '../../onboarding/place-question';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { textStyle, useScheme, useThemed } from '../../theme';
import { useClock } from '../../use-clock';
import { zoneLine } from '../../you/copy';
import { ChoiceButton, PrimaryButton, QuietButton } from '../../ui/controls';
import { SunIcon } from '../../ui/icons';
import { Card, MissingAnswer, Question } from '../../ui/onboarding';
import { TextField } from '../../ui/text-field';
import { FailureCard } from '../../ui/statements';

/**
 * Step one, in its three states: the ask, the town, and what came back.
 *
 * The operating system's own permission sheet is the fourth and this app does
 * not draw it. The prototype draws a picture of it so its flow reads end to
 * end; the real one belongs to Android and appears when `expo-location` asks.
 * Drawing our own would be a dialogue impersonating the system.
 *
 * The town is not a fallback. `data/enums/location_source.yaml` says so in as
 * many words: "The user typed a place. A first-class path, never a fallback."
 * It reaches the same climate cell by the same derivation, which is what the
 * refusal line promises and what makes the promise true.
 */

function createStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    // The column of controls under a question. Two screens of this step draw
    // one: the ask, whose controls are its two buttons, and the town, whose
    // controls are the field, the places that matched it and the button that
    // looks again.
    controls: {
      gap: tokens.space.xs,
      marginTop: tokens.space.md,
    },
    kicker: {
      ...textStyle('label'),
      color: color('text.muted', scheme),
    },
    // The place itself, which is the one thing the gardener came to this screen
    // to be told. `displayMedium` is what the prototype sets it at, and it is a
    // serif step: the product is stating what it found rather than asking.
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
    wrong: {
      ...textStyle('bodyMedium'),
      color: color('text.secondary', scheme),
      marginTop: tokens.space.md,
    },
  });
}

/** Both palettes, built once at module load. */
const THEMES = { light: createStyles('light'), dark: createStyles('dark') } as const;

/**
 * What this step says when it did not work.
 *
 * The ruled card the states card gives a failure, above the control that
 * failed, because that control is the retry the message offers. It used to be a
 * quiet line of body text that also carried the waiting state; the waiting state
 * now belongs to the control itself, which is what `FINDING_YOU` and `LOOKING`
 * were always written to be.
 *
 * @param props.flow - The flow.
 */
function Aside({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element | null {
  const { phase } = flow.state;
  if (phase.kind !== 'failed') return null;
  return <FailureCard heading={COULD_NOT_PLACE_YOU} sentence={phase.message} />;
}

/**
 * Step 1: where do you live.
 *
 * @param props.flow - The flow.
 */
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

/**
 * The two ways out of step one, at the foot of the screen.
 *
 * In the foot rather than under the question, because the prototype pins them
 * to the bottom of the phone and centres the question in what is left. The
 * question is the screen and the controls are how you leave it, and a control
 * two thirds of the way up a tall phone is neither.
 *
 * The quiet one names its destination. It used to clear the answers and step
 * forward, which reached the screen that states what was found rather than the
 * screen that takes a typed town, so the whole typed route was unreachable and a
 * gardener who refused the permission walked the rest of the flow with no place
 * at all. `data/enums/location_source.yaml` calls that route "a first-class
 * path, never a fallback", and a path nobody can walk is neither.
 *
 * @param props.flow - The flow.
 */
export function LiveFoot({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const working = flow.state.phase.kind === 'working';
  return (
    <>
      {/* Working and never greyed out, which is the states card's own rule and
          what `FINDING_YOU` was written for. Greying it out said nothing about
          what the app was doing through a device fix and two lookups. */}
      <PrimaryButton
        label={working ? FINDING_YOU : USE_MY_LOCATION}
        onPress={flow.useMyLocation}
        working={working}
      />
      <QuietButton label={TYPE_A_POSTCODE} onPress={flow.typeATown} />
    </>
  );
}

/**
 * Step 1, typed: which town are you in.
 *
 * A name that matched several places offers them as choices rather than picking
 * the largest, because the gardener knows which Springfield they live in and
 * the product does not.
 *
 * @param props.flow - The flow.
 */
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
        {matches.map((place) => (
          <ChoiceButton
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

/**
 * The way on from the typed route, at the foot for the reason step one's is.
 *
 * The field and the places that matched it stay with the question, because both
 * are the gardener answering it. This is the one control that leaves.
 *
 * @param props.flow - The flow.
 */
export function TownFoot({ flow }: { readonly flow: PlaceQuestionHandle }): React.JSX.Element {
  const { town, phase } = flow.state;
  const working = phase.kind === 'working';
  return (
    <PrimaryButton
      // Shut only while the field is empty. Being mid-act is a different fact
      // and the control draws it rather than going grey.
      disabled={town.length === 0}
      label={working ? LOOKING : FIND_THIS_PLACE}
      onPress={flow.findTown}
      working={working}
    />
  );
}

/**
 * Step 1c: found you.
 *
 * Every figure on it is read off the climate cell that was just derived. The
 * two frost dates are its median percentiles turned into this year's calendar
 * days, which is the same conversion the You tab makes for the same two facts.
 *
 * @param props.flow - The flow.
 */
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
  const lastFrost = dateOfDayOfYear(today, climate.last_spring_frost.p50_day_of_year);
  const firstFrost = dateOfDayOfYear(today, climate.first_autumn_frost.p50_day_of_year);
  const dates =
    lastFrost === null || firstFrost === null
      ? ''
      : `${frostDatesLine(dayAndMonth(lastFrost), dayAndMonth(firstFrost))} `;
  return (
    <>
      <Text style={styles.kicker}>{FOUND_YOU}</Text>
      <Text style={styles.place}>{place.location.label}</Text>
      <Card
        body={`${dates}${seasonLengthLine(climate.growing_season_days)}`}
        heading={zoneLine(climate.hardiness_zone)}
        rule="growth"
      />
      <Text style={styles.wrong}>{WRONG_CITY}</Text>
    </>
  );
}

/** The one control under step 1c, which is the only way on from it. */
export function FoundFoot({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  return <PrimaryButton label={NEXT} onPress={flow.next} />;
}
