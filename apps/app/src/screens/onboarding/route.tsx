import { tokens } from '@trellis/design-tokens';
import type { StartingRoute } from '@trellis/task-engine';
import { StyleSheet, View } from 'react-native';

import {
  CHANGE_SOMETHING,
  NO_RECORD_FOR_THAT_CROP_HEADING,
  NO_RECORD_FOR_THAT_CROP_SENTENCE,
} from '../../garden/onboarding-copy';
import type { RouteAsk } from '../../garden/route';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import { ChoiceButton } from '../../ui/controls';
import { Card, MissingAnswer, Note, Question } from '../../garden/onboarding';

const styles = StyleSheet.create({
  answers: {
    gap: tokens.space.xs,
    marginTop: tokens.space.md,
  },
  refused: {
    gap: tokens.space.xs,
    marginTop: tokens.space.md,
  },
});

export function RouteScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const asked = flow.routeAsked;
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
  return <RouteBody asked={asked} onChoose={flow.chooseRoute} />;
}

export function RouteBody({
  asked,
  onChoose,
}: {
  readonly asked: RouteAsk;
  readonly onChoose: (route: StartingRoute) => void;
}): React.JSX.Element {
  return (
    <>
      <Question body={asked.body} title={asked.title} />
      <View style={styles.answers}>
        {asked.choices.map((choice) => (
          <ChoiceButton
            key={choice.route}
            label={choice.label}
            onPress={() => {
              onChoose(choice.route);
            }}
            leading
            selected={asked.standing === choice.route}
          />
        ))}
      </View>
      <View style={styles.refused}>
        {asked.refused.map((refused) => (
          <Card
            body={`${refused.meaning} ${refused.reason}`}
            heading={refused.label}
            key={refused.route}
          />
        ))}
      </View>
      <Note>{asked.note}</Note>
    </>
  );
}
