import type { CropRecord } from '@trellis/crop-schema/pure';
import {
  CONTAINER_KIND_NAMES,
  formatAmountToBuy,
  formatMeasurement,
  isPlot,
  planterSizeOf,
  planterSides,
  takesRoom,
  type Container,
  type GardenSpace,
  type PlanterSize,
  type Planting,
  bandById,
  bandLabel,
  bandsFor,
  bedVolumeLitres,
  depthBands,
  figureInUnit,
  figureOf,
  lengthBands,
  sizeAnswerFor,
  unitOfAnswer,
  type SizeAnswer,
  type SizeDimension,
} from '@trellis/domain';
import type { Measurement, UnitPreferences } from '@trellis/domain';

import { depthSuffices } from '@trellis/task-engine';

import { lengthIn } from './length-in';
import { planterSizeOptions } from './size-band-choices';
import type { AlreadyFilledAnswer } from '../../model/onboarding-answers';
import { questionsFor, typeQuestion, type Answered, type Question } from '../questions';
import {
  ALREADY_FILLED_LABEL,
  BAND_JOINER,
  CONTAINER_ROW_LABEL,
  CONTAINER_TYPE_LABEL,
  DEEPER_THAN,
  LONGER_THAN,
  ofSoil,
  planterSizeLabel,
  UNDER,
  WIDER_THAN,
} from '../setup/onboarding-copy';

import {
  containerRestingClause,
  containerSizeClause,
  NOTHING_IN_THEM_NOW,
  NOTHING_IN_THEM_YET,
  NOTHING_NOW,
  needsSoilDepthLine,
  NOTHING_YET,
  PAUSING_AND_REMOVING_CONTAINERS,
  plantsGoTooLine,
  plantNamesValue,
  QUANTITY,
  SIZE,
  takeThisOut,
  tooShallowForLabel,
  TAKE_THESE_OUT,
  THAT_IS_HOW_MANY,
  VOLUME,
  volumeLine,
} from './copy';
import {
  ADD_A_CONTAINER,
  CAPTION_JOINER,
  CONTAINER,
  CONTAINERS,
  CONTENTS,
  NAME,
  NOT_SAID_YET,
  PLANTS,
  plantsStandingLabel,
  TASKS_ROW,
} from '../copy';
import { plantCount, plantsStanding } from '../../model/plant-count';
import { sentenceCase } from '../../model/words';
import { objectNoun } from './container-names';
import type { ContainerSize } from '../../model/season-changes';
import { sizeOfContainer } from '../sync/published-fields';
import type { AskAnswers } from '../ask';
import { containerRestingRowValue } from '../rest/resting-model';

export type ContainerRow =
  | { readonly kind: 'stated'; readonly label: string; readonly value: string }
  | { readonly kind: 'count'; readonly label: string; readonly value: string }
  | { readonly kind: 'type'; readonly label: string; readonly value: string }
  | { readonly kind: 'name'; readonly label: string; readonly caption: string }
  | {
      readonly kind: 'size';
      readonly dimension: 'length' | 'width' | 'depth' | 'planterSize';
      readonly label: string;
      readonly value: string;
    }
  | {
      readonly kind: 'filled';
      readonly label: string;
      readonly value: string;
      readonly filled: boolean | null;
    }
  | { readonly kind: 'resting'; readonly label: string; readonly value: string }
  | {
      readonly kind: 'remove';
      readonly label: string;
      readonly caption: string;
    };

export interface ContainerGroup {
  readonly heading: string;
  readonly rows: readonly ContainerRow[];
}

interface ContainerInSpace {
  readonly space: GardenSpace;
  readonly container: Container;
}

export interface ContainerListRow {
  readonly containerId: string;
  readonly label: string;
  readonly caption: string;
}

export interface ContainerList {
  readonly heading: string;
  readonly rows: readonly ContainerListRow[];
  readonly add: string;
}

function plantingsIn(space: GardenSpace, container: Container): readonly Planting[] {
  return space.plantings.filter((planting) => planting.container_id === container.id);
}

const OPEN_HIGH = { length: LONGER_THAN, width: WIDER_THAN, depth: DEEPER_THAN } as const;

function plantsIn(space: GardenSpace, container: Container): number {
  return plantCount(plantingsIn(space, container));
}

function sizeFigureOf(
  container: Container,
  dimension: SizeDimension,
  units: UnitPreferences,
): Measurement | null {
  const answer = sizeAnswerFor(container, dimension);
  if (answer === null) return null;
  const cm = { length: container.length_cm, width: container.width_cm, depth: container.depth_cm }[
    dimension
  ];
  if (cm === undefined) return null;
  return figureInUnit(cm, unitOfAnswer(answer, dimension, units.length));
}

function sizeTextOf(
  container: Container,
  dimension: SizeDimension,
  units: UnitPreferences,
): string | null {
  const answer = sizeAnswerFor(container, dimension);
  if (answer === null) return null;
  return sizeRowValue(answer, container, dimension, OPEN_HIGH[dimension], units);
}

function soilDepthOf(container: Container, units: UnitPreferences): string | null {
  const answer = sizeAnswerFor(container, 'depth');
  const depth = sizeTextOf(container, 'depth', units);
  if (answer === null || depth === null) return null;
  return answer.kind === 'band' && answer.band.to === null ? depth : ofSoil(depth);
}

function sizeFiguresOf(
  container: Container,
  units: UnitPreferences,
): Parameters<typeof containerSizeClause>[0] {
  const plot = isPlot(container.kind);
  return {
    depth: soilDepthOf(container, units),
    length: plot ? sizeTextOf(container, 'length', units) : null,
    width: plot ? sizeTextOf(container, 'width', units) : null,
    planter: planterSizeOf(container),
  };
}

export function containerList(space: GardenSpace): ContainerList {
  return {
    heading: CONTAINERS,
    rows: space.containers.map((container) => ({
      containerId: container.id,
      label: container.label,
      caption: countCaptionFor(space, container),
    })),
    add: ADD_A_CONTAINER,
  };
}

function rowFor(
  space: GardenSpace,
  container: Container,
  units: UnitPreferences,
): ContainerListRow {
  return {
    containerId: container.id,
    label: container.label,
    caption: listCaptionFor(space, container, units),
  };
}

export function containerRowFor(
  space: GardenSpace,
  containerId: string,
  units: UnitPreferences,
): ContainerListRow | null {
  const container = space.containers.find((one) => one.id === containerId);
  return container === undefined ? null : rowFor(space, container, units);
}

function countCaptionFor(space: GardenSpace, container: Container): string {
  const noun = objectNoun(container.kind, container.type ?? null, container.quantity);
  const what = `${String(container.quantity)} ${noun}`;
  return [what, contentsClauseFor(space, container)].join(CAPTION_JOINER);
}

function contentsClauseFor(space: GardenSpace, container: Container): string {
  const since = container.resting_since;
  if (since !== undefined) return containerRestingClause(since);
  const plantings = plantingsIn(space, container);
  return (
    plantsStandingLabel(plantsStanding(plantings)) ??
    (plantings.length === 0 ? NOTHING_YET : NOTHING_NOW)
  );
}

function listCaptionFor(space: GardenSpace, container: Container, units: UnitPreferences): string {
  const size = sentenceCase(containerSizeClause(sizeFiguresOf(container, units)));
  const since = container.resting_since;
  if (since !== undefined) return `${size}, ${containerRestingClause(since)}`;
  const plantings = plantingsIn(space, container);
  if (plantCount(plantings) > 0) return size;
  return `${size}, ${plantings.length === 0 ? NOTHING_IN_THEM_YET : NOTHING_IN_THEM_NOW}`;
}

function fillValue(filled: boolean | undefined): string {
  if (filled === undefined) return NOT_SAID_YET;
  return ALREADY_FILLED_LABEL[FILLED_ANSWER_OF[filled ? 'true' : 'false']];
}

function typeRows(container: Container): readonly ContainerRow[] {
  const { type } = container;
  return [
    {
      kind: 'type',
      label: CONTAINER_ROW_LABEL.type,
      value: type === undefined ? NOT_SAID_YET : CONTAINER_TYPE_LABEL[type],
    },
  ];
}

function kindRows(container: Container): readonly ContainerRow[] {
  if (container.type !== undefined) return [];
  return [
    {
      kind: 'stated',
      label: CONTAINER_ROW_LABEL.kind,
      value: sentenceCase(CONTAINER_KIND_NAMES[container.kind]),
    },
  ];
}

function whatItIs(container: Container): ContainerGroup {
  return {
    heading: CONTAINER,
    rows: [
      { kind: 'count', label: QUANTITY, value: String(container.quantity) },
      { kind: 'name', label: NAME, caption: container.label },
      ...typeRows(container),
      ...kindRows(container),
    ],
  };
}

const SIZE_ROWS = [
  { dimension: 'length', label: CONTAINER_ROW_LABEL.lengthBandId, openHigh: LONGER_THAN },
  { dimension: 'width', label: CONTAINER_ROW_LABEL.widthBandId, openHigh: WIDER_THAN },
  { dimension: 'depth', label: CONTAINER_ROW_LABEL.depthBandId, openHigh: DEEPER_THAN },
] as const;

function isAsked(container: Container, dimension: SizeDimension): boolean {
  return dimension === 'depth' || isPlot(container.kind);
}

function planterRows(container: Container, units: UnitPreferences): readonly ContainerRow[] {
  if (isPlot(container.kind)) return [];
  const size = planterSizeOf(container);
  return [
    {
      kind: 'size',
      dimension: 'planterSize',
      label: CONTAINER_ROW_LABEL.planterSize,
      value: size === null ? NOT_SAID_YET : planterSizeLabel(size, units),
    },
  ];
}

function howBigItIs(container: Container, units: UnitPreferences): ContainerGroup {
  return {
    heading: SIZE,
    rows: [
      ...planterRows(container, units),
      ...SIZE_ROWS.flatMap((row) => {
        const answer = sizeAnswerFor(container, row.dimension);
        if (!isAsked(container, row.dimension)) return [];
        return [
          {
            kind: 'size' as const,
            dimension: row.dimension,
            label: row.label,
            value:
              answer === null
                ? NOT_SAID_YET
                : sizeRowValue(answer, container, row.dimension, row.openHigh, units),
          },
        ];
      }),
      ...volumeRows(container, units),
    ],
  };
}

function sizeRowValue(
  answer: SizeAnswer,
  container: Container,
  dimension: SizeDimension,
  openHigh: string,
  units: UnitPreferences,
): string {
  if (answer.kind === 'band') {
    return bandLabel(answer.band, units, UNDER, openHigh, BAND_JOINER);
  }
  const figure = sizeFigureOf(container, dimension, units);
  if (figure === null) throw new Error(`A stated ${dimension} with no figure behind it.`);
  return formatMeasurement(figure, units);
}

function volumeRows(container: Container, units: UnitPreferences): readonly ContainerRow[] {
  const litres = container.volume_l;
  if (litres === undefined) return [];
  return [
    {
      kind: 'stated',
      label: VOLUME,
      value: volumeLine(formatAmountToBuy({ value: litres, unit: 'l' }, units), container.quantity),
    },
  ];
}

function plantNamesIn(
  space: GardenSpace,
  container: Container,
  crops: ReadonlyMap<string, CropRecord>,
): readonly string[] {
  const names = plantingsIn(space, container)
    .filter(takesRoom)
    .flatMap((planting) => crops.get(planting.crop_slug)?.common_name ?? []);
  return [...new Set(names)];
}

function tooShallowRows(
  { space, container }: ContainerInSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): readonly ContainerRow[] {
  const hasCm = container.depth_cm;
  if (hasCm === undefined) return [];
  const slugs = new Set(
    plantingsIn(space, container)
      .filter(takesRoom)
      .map((one) => one.crop_slug),
  );
  return [...slugs].flatMap((slug) => {
    const crop = crops.get(slug);
    const needsCm = crop?.suitability.container_depth_min_cm;
    if (crop === undefined || needsCm === undefined || depthSuffices(needsCm, hasCm)) return [];
    return [
      {
        kind: 'stated' as const,
        label: tooShallowForLabel(crop.common_name),
        value: needsSoilDepthLine(lengthIn(needsCm, units)),
      },
    ];
  });
}

function whatIsInThem(
  where: ContainerInSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): ContainerGroup {
  const { space, container } = where;
  return {
    heading: CONTENTS,
    rows: [
      {
        kind: 'filled',
        label: CONTAINER_ROW_LABEL.alreadyFilled,
        value: fillValue(container.already_filled),
        filled: container.already_filled ?? null,
      },
      {
        kind: 'stated',
        label: PLANTS,
        value: plantNamesValue(plantNamesIn(space, container, crops)),
      },
      ...tooShallowRows(where, crops, units),
    ],
  };
}

function removeNoun(container: Container): string {
  return objectNoun(container.kind, container.type ?? null, container.quantity);
}

function restingAndRemoving(space: GardenSpace, container: Container): ContainerGroup {
  return {
    heading: PAUSING_AND_REMOVING_CONTAINERS,
    rows: [
      { kind: 'resting', label: TASKS_ROW, value: containerRestingRowValue(space, container) },
      {
        kind: 'remove',
        label: container.quantity === 1 ? takeThisOut(removeNoun(container)) : TAKE_THESE_OUT,
        caption: plantsGoTooLine(plantsIn(space, container), container.quantity),
      },
    ],
  };
}

function manyClause(container: Container): string | null {
  if (container.quantity < 2) return null;
  const noun = objectNoun(container.kind, container.type ?? null, container.quantity);
  return `${String(container.quantity)} ${noun}`;
}

export function containerSubtitle(container: Container, units: UnitPreferences): string | null {
  const said = [manyClause(container), soilDepthOf(container, units)].filter(
    (clause) => clause !== null,
  );
  return said.length === 0 ? null : said.join(' · ');
}

export function containerScreenModel(
  where: ContainerInSpace,
  crops: ReadonlyMap<string, CropRecord>,
  units: UnitPreferences,
): readonly ContainerGroup[] {
  const { space, container } = where;
  return [
    whatItIs(container),
    howBigItIs(container, units),
    whatIsInThem(where, crops, units),
    restingAndRemoving(space, container),
  ];
}

export interface ContainerAsk {
  readonly title: string;
  readonly body: string | null;
  readonly answered: AskAnswers;
}

export type ContainerQuestion =
  'count' | 'type' | 'length' | 'width' | 'depth' | 'planterSize' | 'alreadyFilled';

function questionFor(kind: Container['kind'], question: ContainerQuestion): Question | undefined {
  return questionsFor('outdoor', kind).find((asked) =>
    asked.answered.kind === 'band' ? asked.answered.dimension === question : asked.id === question,
  );
}

export function containerAsk(
  container: Container,
  question: ContainerQuestion,
  units: UnitPreferences,
): ContainerAsk | null {
  if (question === 'type') return typeAsk(container);
  const asked = questionFor(container.kind, question);
  if (asked === undefined) return null;
  return ASK_BY_ANSWER[asked.answered.kind](container, asked, units);
}

type AskOf = (container: Container, asked: Question, units: UnitPreferences) => ContainerAsk | null;

const ASK_BY_ANSWER: Readonly<Record<Answered['kind'], AskOf>> = {
  count: countAsk,
  planter: planterAsk,
  choice: choiceAsk,
  band: sizeAsk,
  size: () => null,
};

function typeAsk(container: Container): ContainerAsk | null {
  const asked = typeQuestion(container.kind);
  if (asked.answered.kind !== 'choice') return null;
  return {
    title: asked.title,
    body: asked.body,
    answered: {
      kind: 'list',
      options: asked.answered.options,
      standing: container.type ?? null,
    },
  };
}

function countAsk(container: Container, asked: Question): ContainerAsk {
  return {
    title: asked.title,
    body: asked.body,
    answered: {
      kind: 'count',
      counting: container.kind,
      standing: container.quantity,
      confirm: THAT_IS_HOW_MANY,
    },
  };
}

function choiceAsk(container: Container, asked: Question): ContainerAsk | null {
  if (asked.answered.kind !== 'choice') return null;
  return {
    title: asked.title,
    body: asked.body,
    answered: { kind: 'list', options: asked.answered.options, standing: standingFill(container) },
  };
}

function planterAsk(container: Container, asked: Question, units: UnitPreferences): ContainerAsk {
  return {
    title: asked.title,
    body: asked.body,
    answered: {
      kind: 'list',
      options: planterSizeOptions(units),
      standing: planterSizeOf(container),
    },
  };
}

function standingFill(container: Container): string | null {
  const filled = container.already_filled;
  return filled === undefined ? null : FILLED_ANSWER_OF[filled ? 'true' : 'false'];
}

const FILLED_ANSWER_OF: Readonly<Record<'true' | 'false', AlreadyFilledAnswer>> = {
  true: 'yes',
  false: 'no',
};

function bandIdOf(answer: SizeAnswer | null): string | null {
  return answer?.kind === 'band' ? answer.band.id : null;
}

function sizeAsk(
  container: Container,
  asked: Question,
  units: UnitPreferences,
): ContainerAsk | null {
  if (asked.answered.kind !== 'band') return null;
  const { dimension } = asked.answered;
  if (!isAsked(container, dimension)) return null;
  const table = bandsFor(dimension, units.length);
  const standing = bandIdOf(sizeAnswerFor(container, dimension));
  return {
    title: asked.title,
    body: asked.body,
    answered: {
      kind: 'list',
      options: table.map((band) => ({
        value: band.id,
        label: bandLabel(band, units, UNDER, OPEN_HIGH[dimension], BAND_JOINER),
      })),
      standing: table.some((band) => band.id === standing) ? standing : null,
    },
  };
}

export function containerSizeAfter(
  container: Container,
  question: SizeDimension | 'planterSize',
  bandId: string,
  units: UnitPreferences,
): ContainerSize {
  const size = sizeOfContainer(container);
  if (question === 'planterSize') return planterSizeAfter(container, size, bandId as PlanterSize);
  if (question === 'depth') return depthAfter(size, bandId, units);
  const band = bandById(lengthBands(units.length), bandId);
  const cm = figureOf(band);
  return withVolume(
    question === 'length'
      ? { ...size, lengthCm: cm, lengthBand: band.id }
      : { ...size, widthCm: cm, widthBand: band.id },
  );
}

function planterSizeAfter(
  container: Container,
  current: ContainerSize,
  size: PlanterSize,
): ContainerSize {
  const { length_cm, width_cm } = planterSides(size, container.type);
  return withVolume({
    ...current,
    lengthCm: length_cm,
    lengthBand: null,
    widthCm: width_cm,
    widthBand: null,
  });
}

function depthAfter(current: ContainerSize, bandId: string, units: UnitPreferences): ContainerSize {
  const band = bandById(depthBands(units.length), bandId);
  const deeper = { ...current, depthCm: figureOf(band), depthBand: band.id };
  return withVolume(deeper);
}

function withVolume(size: ContainerSize): ContainerSize {
  return {
    ...size,
    volumeL:
      size.lengthCm === null || size.widthCm === null || size.depthCm === null
        ? null
        : bedVolumeLitres(size.lengthCm, size.widthCm, size.depthCm),
  };
}
