import { color, tokens, type ColorScheme } from '@trellis/design-tokens';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import type { HowFarAlong } from '../../model/onboarding-answers';
import { HOW_FAR_ALONG } from '../../garden/copy';
import {
  alreadyGrowingAt,
  CHANGE_SOMETHING,
  CHOSEN_FOR_YOU,
  HOW_FAR_ALONG_SHORT,
  HOW_WILL_YOU_START_EACH_PLANT,
  howWillYouStart,
  theOnlyWayToStart,
  NO_RECORD_FOR_THAT_CROP_HEADING,
  NO_RECORD_FOR_THAT_CROP_SENTENCE,
} from '../../garden/setup/onboarding-copy';
import {
  ALREADY_GROWING,
  type AlongChoice,
  type RouteAsk,
  type StartingChoice,
} from '../../garden/setup/starting-route';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import { CLOSE } from '../../ui/copy';
import { cardSurface } from '../../ui/card-surface';
import { PickRow } from '../../ui/pick-row';
import { SheetHead, SheetSurface } from '../../ui/sheet';
import { textStyle, useThemed } from '../../ui/theme';
import { ChoiceButton } from '../../ui/controls';
import { MissingAnswer } from '../../garden/setup/onboarding-frame';
import { Card } from '../../ui/card';
import { QuestionHeading } from '../../ui/question-heading';

const styles = StyleSheet.create({
  answers: {
    gap: tokens.space.xs,
    marginTop: tokens.space.sm,
  },
  sheetBody: {
    flexShrink: 1,
  },
  cards: {
    marginTop: tokens.space.md,
  },
});

function createLabelStyles(scheme: ColorScheme) {
  return StyleSheet.create({
    rows: {
      ...cardSurface(scheme),
      marginTop: tokens.space.md,
      paddingBottom: tokens.space['2xs'],
      paddingHorizontal: tokens.space['2xs'],
      paddingTop: tokens.space['2xs'],
    },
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

export function RouteScreen({
  onboarding,
}: {
  readonly onboarding: OnboardingHandle;
}): React.JSX.Element {
  const asked = onboarding.routesAsked;
  if (asked === null) {
    return (
      <MissingAnswer
        action={CHANGE_SOMETHING}
        heading={NO_RECORD_FOR_THAT_CROP_HEADING}
        onAction={onboarding.back}
        sentence={NO_RECORD_FOR_THAT_CROP_SENTENCE}
      />
    );
  }
  return (
    <StartRows asked={asked} onAlong={onboarding.chooseAlong} onChoose={onboarding.chooseRoute} />
  );
}

function rowCaption(one: RouteAsk): string {
  if (one.along !== null) {
    const stage = one.alongChoices.find((choice) => choice.along === one.along);
    return alreadyGrowingAt(stage?.label ?? '');
  }
  return one.choices.find((choice) => choice.route === one.standing)?.label ?? '';
}

function StartRows({
  asked,
  onChoose,
  onAlong,
}: {
  readonly asked: readonly RouteAsk[];
  readonly onChoose: (slug: string, route: StartingChoice) => void;
  readonly onAlong: (slug: string, along: HowFarAlong) => void;
}): React.JSX.Element {
  const labels = useThemed(LABEL_THEMES);
  const [open, setOpen] = useState<string | null>(null);
  const opened = asked.find((one) => one.slug === open) ?? null;
  return (
    <>
      <QuestionHeading body={CHOSEN_FOR_YOU} title={HOW_WILL_YOU_START_EACH_PLANT} />
      <View style={labels.rows}>
        {asked.map((one, index) => (
          <PickRow
            caption={rowCaption(one)}
            divided={index > 0}
            key={one.slug}
            label={one.name}
            onOpen={() => {
              setOpen(one.slug);
            }}
          />
        ))}
      </View>
      {opened === null ? null : (
        <StartSheet
          ask={opened}
          onAlong={(along) => {
            onAlong(opened.slug, along);
            setOpen(null);
          }}
          onChoose={(route) => {
            onChoose(opened.slug, route);
            if (route !== ALREADY_GROWING) setOpen(null);
          }}
          onDismiss={() => {
            setOpen(null);
          }}
        />
      )}
    </>
  );
}

function StartSheet({
  ask,
  onChoose,
  onAlong,
  onDismiss,
}: {
  readonly ask: RouteAsk;
  readonly onChoose: (route: StartingChoice) => void;
  readonly onAlong: (along: HowFarAlong) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  return (
    <SheetSurface dismissLabel={CLOSE} onDismiss={onDismiss}>
      <SheetHead
        boundary={ask.why ?? undefined}
        heading={
          ask.onlyWay === null
            ? howWillYouStart(ask.name.toLowerCase())
            : theOnlyWayToStart(ask.onlyWay, ask.name.toLowerCase())
        }
      />
      <ScrollView style={styles.sheetBody}>
        <View style={styles.answers}>
          {ask.choices.map((choice) => (
            <ChoiceButton
              key={choice.route}
              label={choice.label}
              leading
              onPress={() => {
                onChoose(choice.route);
              }}
              selected={ask.standing === choice.route}
            />
          ))}
        </View>
        {ask.along === null ? null : (
          <AlongChoices
            choices={ask.alongChoices}
            label={HOW_FAR_ALONG_SHORT}
            onChoose={onAlong}
            standing={ask.along}
          />
        )}
      </ScrollView>
    </SheetSurface>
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
      <QuestionHeading body={body} title={title} />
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
