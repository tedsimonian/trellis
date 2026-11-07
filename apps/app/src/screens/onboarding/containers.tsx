import { tokens } from '@trellis/design-tokens';
import {
  CONTAINER_TYPES_BY_KIND,
  isPlot,
  NAME_MAX_CHARS,
  PLANTER_SIZES,
  type ContainerKind,
  type ContainerType,
  type Exposure,
  type PlanterSize,
  type UnitPreferences,
} from '@trellis/domain';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { bandOptionsFor } from '../../garden/containers/size-band-choices';
import { NOT_SAID_YET, ONE_FEWER, ONE_MORE } from '../../garden/copy';
import {
  ALREADY_FILLED_LABEL,
  askWhatYouCall,
  CONTAINER_ROW_LABEL,
  CONTAINER_SINGULAR,
  CONTAINER_TYPE_LABEL,
  containerRowDetail,
  containerRowTitle,
  DONE_WITH_IT,
  FILLED_IN_FROM_YOUR_PICKS,
  GO_BACK_TO_THE_PLANTS,
  HOW_BIG_IS_EACH_ONE,
  HOW_MANY_CONTAINERS,
  IS_THERE_SOIL_IN_IT_ALREADY,
  KIND_CHOICE_LABEL,
  NAME_ROW_LABEL,
  PLANTER_SIZE_NAME,
  planterAcrossNote,
  HOW_DEEP_IS_THE_SOIL,
  HOW_LONG_IS_IT,
  HOW_WIDE_IS_IT,
  SOME_WILL_STRUGGLE_BODY,
  SOME_WILL_STRUGGLE_NOW,
  WHAT_IS_IT,
  WHAT_IS_IT_MOST_LIKE,
  WHAT_WILL_THEY_GROW_IN,
} from '../../garden/setup/onboarding-copy';
import { Card, Note, QuestionHeading } from '../../garden/setup/onboarding-frame';
import { depthOfferFor } from '../../garden/containers/offered-depth';
import { ContainerRoom } from '../../garden/containers/container-room';
import {
  containerDepthLine,
  objectNoun,
  savedContainerName,
  shownContainerName,
} from '../../garden/space';
import { plantAmountsIn, roomLeftFor } from '../../garden/recommend';
import {
  countIsCapped,
  countWithin,
  COUNT_OPENS_AT,
  KINDS_BY_EXPOSURE,
  type ChoiceOption,
} from '../../garden/questions';
import { containerStruggleFrom } from '../../garden/facts';
import type { OnboardingHandle } from '../../garden/setup/use-onboarding';
import {
  ALREADY_FILLED_ANSWERS,
  type AlreadyFilledAnswer,
  type ContainerEdit,
  type ContainerPlan,
} from '../../model/answers';
import { dayStartOf, deviceDateOf } from '../../model/calendar';
import { andList, sentenceCase } from '../../model/words';
import { useClock } from '../../device/use-clock';
import { ChoiceButton, PrimaryButton, QuietButton } from '../../ui/controls';
import { CountedField } from '../../ui/counted-field';
import { PickGroup, PickRow, type PickRowProps } from '../../ui/pick-row';
import { SheetHead, SheetSurface } from '../../ui/sheet';
import { TextField } from '../../ui/text-field';

const styles = StyleSheet.create({
  choices: {
    flexDirection: 'row',
    gap: tokens.space.sm,
  },
  choice: {
    flex: 1,
  },
  count: {
    paddingVertical: tokens.space.sm,
  },
  group: {
    gap: tokens.space.xs,
    paddingVertical: tokens.space.xs,
  },
  rows: {
    gap: tokens.space.xs,
  },
  scroll: {
    flexShrink: 1,
  },
  struggles: {
    gap: tokens.space.sm,
    marginTop: tokens.space.lg,
  },
  foot: {
    paddingTop: tokens.space.sm,
  },
});

type PickedField = 'type' | 'depthBandId' | 'lengthBandId' | 'widthBandId' | 'alreadyFilled';

const FIELD_HEADING: Readonly<Record<PickedField, string>> = {
  type: WHAT_IS_IT_MOST_LIKE,
  depthBandId: HOW_DEEP_IS_THE_SOIL,
  lengthBandId: HOW_LONG_IS_IT,
  widthBandId: HOW_WIDE_IS_IT,
  alreadyFilled: IS_THERE_SOIL_IN_IT_ALREADY,
};

const EDIT_BY_FIELD: Readonly<Record<PickedField, (value: string) => ContainerEdit>> = {
  type: (value) => ({ type: value as ContainerType }),
  depthBandId: (value) => ({ depthBandId: value }),
  lengthBandId: (value) => ({ lengthBandId: value }),
  widthBandId: (value) => ({ widthBandId: value }),
  alreadyFilled: (value) => ({ alreadyFilled: value as AlreadyFilledAnswer }),
};

type Options = (units: UnitPreferences, kind: ContainerKind) => readonly ChoiceOption[];

const OPTIONS_BY_FIELD: Readonly<Record<PickedField, Options>> = {
  type: (_units, kind) =>
    CONTAINER_TYPES_BY_KIND[kind].map((value) => ({ value, label: CONTAINER_TYPE_LABEL[value] })),
  alreadyFilled: () =>
    ALREADY_FILLED_ANSWERS.map((value) => ({ value, label: ALREADY_FILLED_LABEL[value] })),
  depthBandId: (units) => bandOptionsFor('depth', units),
  lengthBandId: (units) => bandOptionsFor('length', units),
  widthBandId: (units) => bandOptionsFor('width', units),
};

function optionsFor(
  field: PickedField,
  units: UnitPreferences,
  kind: ContainerKind,
): readonly ChoiceOption[] {
  return OPTIONS_BY_FIELD[field](units, kind);
}

function valueOf(
  plan: ContainerPlan,
  field: PickedField,
  options: readonly ChoiceOption[],
): string {
  return options.find((option) => option.value === plan[field])?.label ?? NOT_SAID_YET;
}

const PLOT_FIELDS: readonly PickedField[] = [
  'lengthBandId',
  'widthBandId',
  'depthBandId',
  'type',
  'alreadyFilled',
];

const CONTAINER_FIELDS: readonly PickedField[] = ['depthBandId', 'type'];

function fieldsOf(plan: ContainerPlan): readonly PickedField[] {
  return isPlot(plan.kind) ? PLOT_FIELDS : CONTAINER_FIELDS;
}

type SheetView = PickedField | 'name' | null;

function nameOfPlan(plan: ContainerPlan, flow: OnboardingHandle): string {
  return plan.name ?? shownContainerName(plan, flow.plans);
}

function ContainerRows({
  flow,
  units,
  onOpen,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
  readonly onOpen: (key: string) => void;
}): React.JSX.Element {
  return (
    <View style={styles.rows}>
      {flow.plans.map((plan, index) => (
        <PickRow
          caption={containerRowDetail(containerDepthLine(plan, units), plantAmountsIn(plan, units))}
          divided={index > 0}
          key={plan.key}
          label={containerRowTitle(
            plan.count,
            objectNoun(plan.kind, plan.type, plan.count),
            isPlot(plan.kind) ? null : plan.planterSize,
          )}
          onOpen={() => {
            onOpen(plan.key);
          }}
        />
      ))}
    </View>
  );
}

function containersPlanned(plans: readonly ContainerPlan[]): number {
  return plans.reduce((sum, plan) => sum + plan.count, 0);
}

function Struggles({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element | null {
  const today = dayStartOf(deviceDateOf(useClock()));
  const found = flow.plans.flatMap((plan) =>
    plan.slugs.flatMap((slug) => {
      const crop = flow.catalogue.find((one) => one.slug === slug);
      if (crop === undefined) return [];
      const struggle = containerStruggleFrom(flow.state.answers, units, crop, today, plan);
      return struggle === null ? [] : [{ name: crop.common_name, reason: struggle.reason }];
    }),
  );
  if (found.length === 0) return null;
  return (
    <View style={styles.struggles}>
      <QuestionHeading above="label" title={SOME_WILL_STRUGGLE_NOW} />
      <Note>{SOME_WILL_STRUGGLE_BODY}</Note>
      {found.map((one) => (
        <Card body={one.reason} heading={one.name} key={one.name} rule="due" />
      ))}
      <QuietButton label={GO_BACK_TO_THE_PLANTS} onPress={flow.backToThePlants} />
    </View>
  );
}

export function ContainersScreen({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  const [opened, setOpened] = useState<string | null>(null);
  const { exposure } = flow.state.answers;
  if (exposure === null) return <></>;
  const plan = flow.plans.find((one) => one.key === opened);
  return (
    <>
      <QuestionHeading body={FILLED_IN_FROM_YOUR_PICKS} title={WHAT_WILL_THEY_GROW_IN} />
      <ContainerRows flow={flow} onOpen={setOpened} units={units} />
      <ContainerRoom count={containersPlanned(flow.plans)} room={flow.room.containers} />
      <Struggles flow={flow} units={units} />
      {plan === undefined ? null : (
        <ContainerSheet
          exposure={exposure}
          flow={flow}
          onDismiss={() => {
            setOpened(null);
          }}
          plan={plan}
          units={units}
        />
      )}
    </>
  );
}

function Choices<Value extends string>({
  options,
  standing,
  onPick,
}: {
  readonly options: readonly { readonly value: Value; readonly label: string }[];
  readonly standing: Value | null;
  readonly onPick: (value: Value) => void;
}): React.JSX.Element {
  return (
    <View style={styles.choices}>
      {options.map((option) => (
        <View key={option.value} style={styles.choice}>
          <ChoiceButton
            label={option.label}
            onPress={() => {
              onPick(option.value);
            }}
            selected={standing === option.value}
          />
        </View>
      ))}
    </View>
  );
}

function ContainerSheet({
  flow,
  plan,
  exposure,
  units,
  onDismiss,
}: {
  readonly flow: OnboardingHandle;
  readonly plan: ContainerPlan;
  readonly exposure: Exposure;
  readonly units: UnitPreferences;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const [view, setView] = useState<SheetView>(null);
  const heading = sentenceCase(
    andList(plantAmountsIn(plan, units).map((plant) => plant.name.toLowerCase())),
  );
  return (
    <SheetSurface dismissLabel={DONE_WITH_IT} onDismiss={onDismiss}>
      {view === null ? (
        <MainView
          exposure={exposure}
          flow={flow}
          heading={heading}
          onDismiss={onDismiss}
          onOpen={setView}
          plan={plan}
          units={units}
        />
      ) : view === 'name' ? (
        <NameView
          flow={flow}
          onDone={() => {
            setView(null);
          }}
          plan={plan}
        />
      ) : (
        <FieldView
          field={view}
          onPick={(value) => {
            flow.editContainer(plan.key, EDIT_BY_FIELD[view](value));
            setView(
              view === 'type' && depthOfferFor(value as ContainerType, units) !== null
                ? 'depthBandId'
                : null,
            );
          }}
          plan={plan}
          units={units}
        />
      )}
    </SheetSurface>
  );
}

function MainView({
  flow,
  plan,
  exposure,
  units,
  heading,
  onOpen,
  onDismiss,
}: {
  readonly flow: OnboardingHandle;
  readonly plan: ContainerPlan;
  readonly exposure: Exposure;
  readonly units: UnitPreferences;
  readonly heading: string;
  readonly onOpen: (view: SheetView) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const [countBlank, setCountBlank] = useState(false);
  const room = roomLeftFor(flow.plans, plan.key, flow.room.containers);
  const kinds = KINDS_BY_EXPOSURE[exposure].map((kind) => ({
    value: kind,
    label: KIND_CHOICE_LABEL[kind],
  }));
  const rows: readonly PickRowProps[] = [
    ...fieldsOf(plan).map((field) => ({
      label: CONTAINER_ROW_LABEL[field],
      value: valueOf(plan, field, optionsFor(field, units, plan.kind)),
      onOpen: () => {
        onOpen(field);
      },
    })),
    {
      label: NAME_ROW_LABEL,
      value: nameOfPlan(plan, flow),
      onOpen: () => {
        onOpen('name');
      },
    },
  ];
  return (
    <>
      <SheetHead heading={heading} />
      <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
        {kinds.length > 1 ? (
          <View style={styles.group}>
            <Note>{WHAT_IS_IT}</Note>
            <Choices
              onPick={(kind) => {
                flow.editContainer(plan.key, { kind });
              }}
              options={kinds}
              standing={plan.kind}
            />
          </View>
        ) : null}
        {isPlot(plan.kind) ? null : (
          <View style={styles.group}>
            <Note>{HOW_BIG_IS_EACH_ONE}</Note>
            <Choices
              onPick={(size: PlanterSize) => {
                flow.editContainer(plan.key, { planterSize: size });
              }}
              options={PLANTER_SIZES.map((size) => ({
                value: size,
                label: PLANTER_SIZE_NAME[size],
              }))}
              standing={plan.planterSize}
            />
            {plan.planterSize === null ? null : (
              <Note>{planterAcrossNote(plan.planterSize, units)}</Note>
            )}
          </View>
        )}
        <View style={styles.count}>
          <Note>{HOW_MANY_CONTAINERS}</Note>
          <CountedField
            fewerDisabled={plan.count <= COUNT_OPENS_AT}
            fewerLabel={ONE_FEWER}
            moreDisabled={countIsCapped(plan.count, room)}
            moreLabel={ONE_MORE}
            noun={objectNoun(plan.kind, plan.type, plan.count)}
            onBlank={setCountBlank}
            onFewer={() => {
              flow.editContainer(plan.key, { count: countWithin(plan.count - 1, room) });
            }}
            onMore={() => {
              flow.editContainer(plan.key, { count: countWithin(plan.count + 1, room) });
            }}
            onType={(typed) => {
              flow.editContainer(plan.key, { count: countWithin(typed, room) });
            }}
            value={plan.count}
          />
        </View>
        <PickGroup rows={rows} />
      </ScrollView>
      <View style={styles.foot}>
        <PrimaryButton disabled={countBlank} label={DONE_WITH_IT} onPress={onDismiss} />
      </View>
    </>
  );
}

function FieldView({
  field,
  plan,
  units,
  onPick,
}: {
  readonly field: PickedField;
  readonly plan: ContainerPlan;
  readonly units: UnitPreferences;
  readonly onPick: (value: string) => void;
}): React.JSX.Element {
  const options = optionsFor(field, units, plan.kind);
  const boundary =
    field === 'depthBandId' ? (depthOfferFor(plan.type, units) ?? undefined) : undefined;
  return (
    <>
      <SheetHead boundary={boundary} heading={FIELD_HEADING[field]} />
      <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
        {options.map((option, index) => (
          <PickRow
            divided={index > 0}
            key={option.value}
            label={option.label}
            onPress={() => {
              onPick(option.value);
            }}
            selected={option.value === plan[field]}
          />
        ))}
      </ScrollView>
    </>
  );
}

function NameView({
  flow,
  plan,
  onDone,
}: {
  readonly flow: OnboardingHandle;
  readonly plan: ContainerPlan;
  readonly onDone: () => void;
}): React.JSX.Element {
  return (
    <>
      <SheetHead heading={NAME_ROW_LABEL} />
      <TextField
        cap={NAME_MAX_CHARS}
        label={askWhatYouCall(CONTAINER_SINGULAR[plan.kind])}
        onChange={(next) => {
          flow.editContainer(plan.key, { name: next });
        }}
        onSubmit={onDone}
        returnKeyType="done"
        value={plan.name ?? savedContainerName(plan, flow.plans)}
      />
      <View style={styles.foot}>
        <QuietButton label={DONE_WITH_IT} onPress={onDone} />
      </View>
    </>
  );
}
