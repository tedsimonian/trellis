import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { StyleSheet, Text, View } from 'react-native';

import type { HowFarAlong } from '../../model/answers';
import {
  CHANGE_SOMETHING,
  CHOSEN_FOR_YOU,
  HOW_FAR_ALONG,
  HOW_TO_START_EACH_PLANT,
  NO_RECORD_FOR_THAT_CROP_HEADING,
  NO_RECORD_FOR_THAT_CROP_SENTENCE,
} from '../../garden/onboarding-copy';
import type { AlongChoice, RouteAsk, StartingChoice } from '../../garden/route';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { textStyle, useThemed } from '../../ui/theme';
import { ChoiceButton } from '../../ui/controls';
import { Card, MissingAnswer, Question } from '../../garden/onboarding';

const styles = StyleSheet.create({
  answers: {
    gap: tokens.space.xs,
    marginTop: tokens.space.sm,
  },
  cards: {
    gap: tokens.space.md,
    marginTop: tokens.space.md,
  },
});

function createLabelStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    label: {
      ...textStyle('labelSmall'),
      color: color('text.muted', scheme),
      marginTop: tokens.space.md,
    },
  });
}

const LABEL_THEMES = {
  light: createLabelStyles('light'),
  dark: createLabelStyles('dark'),
} as const;

export function AlongChoices({
  choices,
  standing,
  onChoose,
  label = null,
}: {
  readonly choices: readonly AlongChoice[];
  readonly standing: HowFarAlong | null;
  readonly onChoose: (along: HowFarAlong) => void;
  readonly label?: string | null;
}): React.JSX.Element {
  const labels = useThemed(LABEL_THEMES);
  return (
    <>
      {label === null ? null : <Text style={labels.label}>{label}</Text>}
      <View style={styles.answers}>
        {choices.map((choice) => (
          <ChoiceButton
            key={choice.along}
            label={choice.label}
            onPress={() => {
              onChoose(choice.along);
            }}
            leading
            selected={standing === choice.along}
          />
        ))}
      </View>
    </>
  );
}

export function RouteScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const asked = flow.routesAsked;
  if (asked === null) {
    return (
      <MissingAnswer
        action={CHANGE_SOMETHING}
        heading={NO_RECORD_FOR_THAT_CROP_HEADING}
        onAction={flow.back}
        sentence={NO_RECORD_FOR_THAT_CROP_SENTENCE}
      />
    );
  }
  return (
    <RoutesBody
      asked={asked}
      body={CHOSEN_FOR_YOU}
      onAlong={flow.chooseAlong}
      onChoose={flow.chooseRoute}
      title={HOW_TO_START_EACH_PLANT}
    />
  );
}

export function RoutesBody({
  title,
  body,
  asked,
  onChoose,
  onAlong,
}: {
  readonly title: string;
  readonly body: string;
  readonly asked: readonly RouteAsk[];
  readonly onChoose: (slug: string, route: StartingChoice) => void;
  readonly onAlong: (slug: string, along: HowFarAlong) => void;
}): React.JSX.Element {
  return (
    <>
      <Question body={body} title={title} />
      <View style={styles.cards}>
        {asked.map((one) => (
          <Card body={one.why} heading={one.name} key={one.slug}>
            <View style={styles.answers}>
              {one.choices.map((choice) => (
                <ChoiceButton
                  key={choice.route}
                  label={choice.label}
                  onPress={() => {
                    onChoose(one.slug, choice.route);
                  }}
                  leading
                  selected={one.standing === choice.route}
                />
              ))}
            </View>
            {one.along === null ? null : (
              <AlongChoices
                choices={one.alongChoices}
                label={HOW_FAR_ALONG}
                onChoose={(along) => {
                  onAlong(one.slug, along);
                }}
                standing={one.along}
              />
            )}
          </Card>
        ))}
      </View>
    </>
  );
}
