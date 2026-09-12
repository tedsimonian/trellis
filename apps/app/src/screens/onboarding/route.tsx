import { tokens } from '@trellis/design-tokens';
import type { StartingRoute } from '@trellis/task-engine';
import { StyleSheet, View } from 'react-native';

import {
  CHANGE_SOMETHING,
  NO_RECORD_FOR_THAT_CROP_HEADING,
  NO_RECORD_FOR_THAT_CROP_SENTENCE,
} from '../../onboarding/copy';
import type { RouteAsk } from '../../onboarding/route';
import type { OnboardingHandle } from '../../onboarding/use-onboarding';
import { ChoiceButton } from '../../ui/controls';
import { Card, MissingAnswer, Note, Question } from '../../ui/onboarding';

/**
 * How a crop is started, asked once per crop the product could plan more than
 * one route for.
 *
 * The captain settled it on 25 August 2026: the route is recommended and then
 * answered, rather than worked out and never mentioned. So the recommendation
 * and its reason stand above the question in words, which is
 * `component-inputs.html`'s prime directive applied to a choice: the agent
 * supplies the judgement and the gardener supplies the answer.
 *
 * **The recommendation is marked as the answer that stands**, for the reason
 * setting up's weekly question commits the band its own row already states: the
 * body names one route in words, so a list with nothing marked under it would be
 * one screen stating two answers, and a gardener who reads the sentence and
 * presses on would have chosen nothing. It is the rule every reopen screen keeps
 * as well, where `containerAsk` and the first screen of the sun's own run each
 * mark the standing answer because it is knowable.
 *
 * **A route the product could not plan is a statement and never a control.**
 * `PlantCard` on the list of what is already growing draws that shape, and the
 * rule behind it is the design system's own: a control that does nothing is its
 * own defect, so the route is named, said in one line, and given the reason it
 * is not on offer. The product suggests and never gates, and this is the honest
 * edge of that: there is nothing to overrule, because there is no plan behind
 * it to take.
 *
 * **Both flows draw it, and `RouteBody` is why there is one drawing.** Setting a
 * garden up asks it as a screen of its own inside the shortlist's own step, and
 * adding a plant to a bed asks it in place of the shortlist on the screen the
 * control opened. Two copies of one closed question is how two surfaces come to
 * disagree about the same shape, which is the argument `ui/asked-screen.tsx`
 * already makes about the question resting a bed and moving a plant both ask.
 *
 * Every string is `onboarding/copy.ts`'s and every one of them is an extension,
 * staged in `docs/design-requests/2026-08-25-how-a-crop-is-started.md`.
 */

// One stylesheet rather than two, because nothing here is a colour: the ink on
// every part of this screen belongs to the component drawing it.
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

/**
 * The screen.
 *
 * @param props.flow - The flow.
 */
export function RouteScreen({ flow }: { readonly flow: OnboardingHandle }): React.JSX.Element {
  const asked = flow.routeAsked;
  // The ruled card rather than an empty fragment, which is the rule setting up
  // already keeps: a screen that renders nothing under a working progress bar
  // and a working way forward is how a whole route stayed invisible for nine
  // slices. It is reachable only through a garden holding a slug no curated
  // record answers to.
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

/**
 * The question itself, which both flows draw and neither decides anything in.
 *
 * @param props.asked - The question, as `routeAsk` worked it out.
 * @param props.onChoose - What one of the answers being pressed does.
 */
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
            // Leading, as every other list of answers in this flow marks one.
            leading
            selected={asked.standing === choice.route}
          />
        ))}
      </View>
      <View style={styles.refused}>
        {/*
          No rule down the edge, which is the system's own third case: growth is
          a fact about the season and late is a crop that runs past one, and a
          route simply not on offer is neither. `PlantCard` draws the crop
          nobody picked exactly this way.
        */}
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
