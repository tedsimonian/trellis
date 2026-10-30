import { tokens } from '@trellis/design-tokens';
import {
  CONTAINER_TYPES_BY_KIND,
  isPlot,
  NAME_MAX_CHARS,
  type ContainerKind,
  type ContainerType,
  type Exposure,
  type PlanterSize,
  type UnitPreferences,
} from '@trellis/domain';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { bandOptionsFor, planterSizeOptions } from '../../garden/band-choices';
import { LENGTH, NOT_SAID_YET, ONE_FEWER, ONE_MORE, WIDTH } from '../../garden/copy';
import {
  ALREADY_FILLED_LABEL,
  askWhatYouCall,
  CONTAINER_CHOICE_LABEL,
  CONTAINER_ROW_LABEL,
  CONTAINER_SINGULAR,
  CONTAINER_TYPE_LABEL,
  DONE_WITH_IT,
  FILLED_IN_FROM_YOUR_PICKS,
  GO_BACK_TO_THE_PLANTS,
  HOW_BIG_IS_IT,
  IS_THERE_SOIL_IN_IT_ALREADY,
  KEEP_WHAT_IS_THERE,
  MATERIAL_LABEL,
  plantPlaceLine,
  plantTotalHeading,
  SAY_MORE_ABOUT_IT,
  SOIL_DEPTH,
  SOME_WILL_STRUGGLE_BODY,
  SOME_WILL_STRUGGLE_NOW,
  WHAT_IS_IT_MADE_OF,
  WHAT_IS_IT_MOST_LIKE,
  WHAT_IT_GROWS_IN,
  WHAT_THEY_GROW_IN,
  WHERE_YOUR_PLANTS_WILL_GROW,
} from '../../garden/onboarding-copy';
import { Card, Note, Question } from '../../garden/onboarding';
import { depthOfferFor } from '../../garden/offered-depth';
import { ContainerRoom } from '../../garden/container-room';
import {
  containerCountNoun,
  containerSentenceFor,
  derivedContainerLabel,
  objectNoun,
} from '../../garden/space';
import { plantRowsOf, roomLeftFor, type PlantPlace } from '../../garden/recommend';
import {
  countIsCapped,
  countWithin,
  COUNT_OPENS_AT,
  KINDS_BY_EXPOSURE,
  type ChoiceOption,
} from '../../garden/questions';
import { containerStruggleFrom } from '../../garden/facts';
import type { OnboardingHandle } from '../../garden/use-onboarding';
import {
  ALREADY_FILLED_ANSWERS,
  MATERIAL_ANSWERS,
  type AlreadyFilledAnswer,
  type ContainerEdit,
  type ContainerPlan,
  type MaterialAnswer,
} from '../../model/answers';
import { dayStartOf, deviceDateOf } from '../../model/calendar';
import { useClock } from '../../device/use-clock';
import { ChoiceList } from '../../ui/answers';
import { QuietButton } from '../../ui/controls';
import { CountedField } from '../../ui/counted-field';
import { PickGroup, type PickRowProps } from '../../ui/pick-row';
import { PickSheet } from '../../ui/pick-sheet';
import { TextField } from '../../ui/text-field';

const styles = StyleSheet.create({
  cards: {
    gap: tokens.space.md,
  },
  count: {
    paddingVertical: tokens.space.sm,
  },
  growIn: {
    gap: tokens.space.md,
    marginTop: tokens.space.lg,
  },
  name: {
    marginTop: tokens.space.md,
  },
  size: {
    paddingVertical: tokens.space.sm,
  },
  struggles: {
    gap: tokens.space.sm,
    marginTop: tokens.space.lg,
  },
});

type PlanField = keyof Omit<ContainerEdit, 'count' | 'name'>;

const FIELD_HEADING: Readonly<Record<PlanField, string>> = {
  kind: WHAT_IT_GROWS_IN,
  type: WHAT_IS_IT_MOST_LIKE,
  material: WHAT_IS_IT_MADE_OF,
  planterSize: HOW_BIG_IS_IT,
  depthBandId: SOIL_DEPTH,
  lengthBandId: LENGTH,
  widthBandId: WIDTH,
  alreadyFilled: IS_THERE_SOIL_IN_IT_ALREADY,
};

const EDIT_BY_FIELD: Readonly<Record<PlanField, (value: string) => ContainerEdit>> = {
  kind: (value) => ({ kind: value as ContainerKind }),
  type: (value) => ({ type: value as ContainerType }),
  material: (value) => ({ material: value as MaterialAnswer }),
  planterSize: (value) => ({ planterSize: value as PlanterSize }),
  depthBandId: (value) => ({ depthBandId: value }),
  lengthBandId: (value) => ({ lengthBandId: value }),
  widthBandId: (value) => ({ widthBandId: value }),
  alreadyFilled: (value) => ({ alreadyFilled: value as AlreadyFilledAnswer }),
};

type Options = (
  exposure: Exposure,
  units: UnitPreferences,
  kind: ContainerKind,
) => readonly ChoiceOption[];

const OPTIONS_BY_FIELD: Readonly<Record<PlanField, Options>> = {
  kind: (exposure) =>
    KINDS_BY_EXPOSURE[exposure].map((kind) => ({
      value: kind,
      label: CONTAINER_CHOICE_LABEL[kind],
    })),
  type: (_exposure, _units, kind) =>
    CONTAINER_TYPES_BY_KIND[kind].map((value) => ({ value, label: CONTAINER_TYPE_LABEL[value] })),
  material: () => MATERIAL_ANSWERS.map((value) => ({ value, label: MATERIAL_LABEL[value] })),
  alreadyFilled: () =>
    ALREADY_FILLED_ANSWERS.map((value) => ({ value, label: ALREADY_FILLED_LABEL[value] })),
  planterSize: (_exposure, units) => planterSizeOptions(units),
  depthBandId: (_exposure, units) => bandOptionsFor('depth', units),
  lengthBandId: (_exposure, units) => bandOptionsFor('length', units),
  widthBandId: (_exposure, units) => bandOptionsFor('width', units),
};

function optionsFor(
  field: PlanField,
  exposure: Exposure,
  units: UnitPreferences,
  kind: ContainerKind,
): readonly ChoiceOption[] {
  return OPTIONS_BY_FIELD[field](exposure, units, kind);
}

function standingIn(plan: ContainerPlan, field: PlanField): string | null {
  return plan[field];
}

function valueOf(plan: ContainerPlan, field: PlanField, options: readonly ChoiceOption[]): string {
  const standing = standingIn(plan, field);
  return options.find((option) => option.value === standing)?.label ?? NOT_SAID_YET;
}

const PLOT_FIELDS: readonly PlanField[] = ['lengthBandId', 'widthBandId', 'alreadyFilled'];

function fieldsOf(plan: ContainerPlan): readonly PlanField[] {
  if (isPlot(plan.kind)) return ['kind', 'type', 'depthBandId', ...PLOT_FIELDS];
  return ['kind', 'type', 'depthBandId', 'material'];
}

interface Editing {
  readonly key: string;
  readonly field: PlanField;
}

function placeLine(place: PlantPlace): string {
  const { plan, count, sharedWith } = place;
  const oneInEach = plan.count > 1 && count === plan.count;
  return plantPlaceLine(count, objectNoun(plan.kind, plan.type, plan.count), oneInEach, sharedWith);
}

function PlantCards({
  flow,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly units: UnitPreferences;
}): React.JSX.Element {
  return (
    <View style={styles.cards}>
      {plantRowsOf(flow.plans, units).map((row) => (
        <Card
          body={row.places.map(placeLine).join('\n')}
          heading={plantTotalHeading(row.name, row.total)}
          key={row.slug}
        />
      ))}
    </View>
  );
}

function NameField({
  flow,
  plan,
  onSubmit,
}: {
  readonly flow: OnboardingHandle;
  readonly plan: ContainerPlan;
  readonly onSubmit: () => void;
}): React.JSX.Element {
  return (
    <View style={styles.name}>
      <TextField
        cap={NAME_MAX_CHARS}
        label={askWhatYouCall(CONTAINER_SINGULAR[plan.kind])}
        onChange={(next) => {
          flow.editContainer(plan.key, { name: next });
        }}
        onSubmit={onSubmit}
        returnKeyType="done"
        value={plan.name ?? derivedContainerLabel(plan, flow.plans)}
      />
    </View>
  );
}

function PlanCard({
  flow,
  plan,
  units,
  open,
  onToggle,
  onEdit,
}: {
  readonly flow: OnboardingHandle;
  readonly plan: ContainerPlan;
  readonly units: UnitPreferences;
  readonly open: boolean;
  readonly onToggle: () => void;
  readonly onEdit: (editing: Editing) => void;
}): React.JSX.Element {
  const { exposure } = flow.state.answers;
  const room = roomLeftFor(flow.plans, plan.key, flow.room.containers);
  const rows: readonly PickRowProps[] =
    exposure === null
      ? []
      : fieldsOf(plan).map((field) => ({
          label: CONTAINER_ROW_LABEL[field],
          value: valueOf(plan, field, optionsFor(field, exposure, units, plan.kind)),
          onOpen: () => {
            onEdit({ key: plan.key, field });
          },
        }));
  return (
    <Card heading={containerSentenceFor(plan, units)}>
      <PlanterSizeChoice flow={flow} plan={plan} units={units} />
      {open ? (
        <>
          <View style={styles.count}>
            <CountedField
              fewerDisabled={plan.count <= COUNT_OPENS_AT}
              fewerLabel={ONE_FEWER}
              moreDisabled={countIsCapped(plan.count, room)}
              moreLabel={ONE_MORE}
              noun={containerCountNoun(plan.kind, plan.count)}
              onFewer={() => {
                flow.editContainer(plan.key, { count: countWithin(plan.count - 1, room) });
              }}
              onMore={() => {
                flow.editContainer(plan.key, { count: countWithin(plan.count + 1, room) });
              }}
              value={plan.count}
            />
          </View>
          <PickGroup rows={rows} />
          <NameField flow={flow} onSubmit={onToggle} plan={plan} />
        </>
      ) : null}
      <QuietButton label={open ? DONE_WITH_IT : SAY_MORE_ABOUT_IT} onPress={onToggle} />
    </Card>
  );
}

function PlanterSizeChoice({
  flow,
  plan,
  units,
}: {
  readonly flow: OnboardingHandle;
  readonly plan: ContainerPlan;
  readonly units: UnitPreferences;
}): React.JSX.Element | null {
  if (isPlot(plan.kind)) return null;
  return (
    <View style={styles.size}>
      <Note>{HOW_BIG_IS_IT}</Note>
      <ChoiceList
        onPick={(size) => {
          flow.editContainer(plan.key, { planterSize: size });
        }}
        options={planterSizeOptions(units)}
        standing={plan.planterSize}
      />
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
      <Question above="label" title={SOME_WILL_STRUGGLE_NOW} />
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
  const [editing, setEditing] = useState<Editing | null>(null);
  const [opened, setOpened] = useState<string | null>(null);
  const { exposure } = flow.state.answers;
  if (exposure === null) return <></>;
  const plan = flow.plans.find((one) => one.key === editing?.key);
  return (
    <>
      <Question body={FILLED_IN_FROM_YOUR_PICKS} title={WHERE_YOUR_PLANTS_WILL_GROW} />
      <PlantCards flow={flow} units={units} />
      <View style={styles.growIn}>
        <Question above="label" title={WHAT_THEY_GROW_IN} />
        {flow.plans.map((one) => (
          <PlanCard
            flow={flow}
            key={one.key}
            onEdit={setEditing}
            onToggle={() => {
              setOpened(opened === one.key ? null : one.key);
            }}
            open={opened === one.key}
            plan={one}
            units={units}
          />
        ))}
      </View>
      <ContainerRoom count={containersPlanned(flow.plans)} room={flow.room.containers} />
      <Struggles flow={flow} units={units} />
      {editing === null || plan === undefined ? null : (
        <FieldSheet
          editing={editing}
          exposure={exposure}
          onDismiss={() => {
            setEditing(null);
          }}
          onPick={(value) => {
            flow.editContainer(editing.key, EDIT_BY_FIELD[editing.field](value));
            setEditing(
              editing.field === 'type' && depthOfferFor(value as ContainerType, units) !== null
                ? { key: editing.key, field: 'depthBandId' }
                : null,
            );
          }}
          plan={plan}
          units={units}
        />
      )}
    </>
  );
}

function FieldSheet({
  editing,
  exposure,
  plan,
  units,
  onPick,
  onDismiss,
}: {
  readonly editing: Editing;
  readonly exposure: Exposure;
  readonly plan: ContainerPlan;
  readonly units: UnitPreferences;
  readonly onPick: (value: string) => void;
  readonly onDismiss: () => void;
}): React.JSX.Element {
  const options = optionsFor(editing.field, exposure, units, plan.kind);
  const labels = new Map(options.map((option) => [option.value, option.label]));
  return (
    <PickSheet
      boundary={
        editing.field === 'depthBandId' ? (depthOfferFor(plan.type, units) ?? undefined) : undefined
      }
      chosen={standingIn(plan, editing.field) ?? ''}
      dismissLabel={KEEP_WHAT_IS_THERE}
      heading={FIELD_HEADING[editing.field]}
      labelOf={(value) => labels.get(value) ?? value}
      onDismiss={onDismiss}
      onPick={onPick}
      options={options.map((option) => option.value)}
    />
  );
}
