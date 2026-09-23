import { tokens } from '@trellis/design-tokens';
import type { StartingRoute } from '@trellis/task-engine';
import { StyleSheet, View } from 'react-native';

import {
  CHANGE_SOMETHING,
  CHOSEN_FOR_YOU,
  HOW_TO_START_EACH_PLANT,
  NO_RECORD_FOR_THAT_CROP_HEADING,
  NO_RECORD_FOR_THAT_CROP_SENTENCE,
} from '../../garden/onboarding-copy';
import type { RouteAsk } from '../../garden/route';
import type { OnboardingHandle } from '../../garden/use-onboarding';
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
}: {
  readonly title: string;
  readonly body: string;
  readonly asked: readonly RouteAsk[];
  readonly onChoose: (slug: string, route: StartingRoute) => void;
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
          </Card>
        ))}
      </View>
    </>
  );
}
