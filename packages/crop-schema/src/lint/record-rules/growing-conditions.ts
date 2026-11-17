import { mediaForContainer, type ContainerKind } from '@trellis/domain';
import { CROP_FAMILY_MIN_ROOTING_DEPTH_CM, SUN_HOURS_BY_REQUIREMENT } from '../../bounds.js';
import { fieldConfidence, type CropRecord } from '../../schema.js';
import type { Push } from './record-rule.js';

const ANNUAL_LIFECYCLES: readonly string[] = ['annual', 'biennial'];

function checkSunBandAgreement(crop: CropRecord, push: Push): void {
  const bound = SUN_HOURS_BY_REQUIREMENT[crop.suitability.sun_requirement];
  const hours = crop.suitability.sun_hours_min;
  if (hours < bound.min || hours > bound.max) {
    push(
      'sun-band-agreement',
      'suitability.sun_hours_min',
      `${String(hours)} hours does not sit in the ${crop.suitability.sun_requirement} band. ${bound.hint}`,
    );
  }
}

function checkHeatNightBand(crop: CropRecord, push: Push): void {
  const { heat } = crop;
  if (heat?.night_min_temp_c === undefined) return;

  if (heat.night_min_temp_c.min > heat.day_max_temp_c.min) {
    push(
      'heat-night-band',
      'heat.night_min_temp_c',
      'The overnight band starts above the daytime band, which means the two are the wrong way round.',
    );
  }
}

function checkHeatAboveGermination(crop: CropRecord, push: Push): void {
  const { heat } = crop;
  const minimum = crop.sowing.soil_temp_germination_min_c;
  if (heat === null || minimum === undefined) return;

  if (heat.day_max_temp_c.min <= minimum) {
    push(
      'heat-above-germination',
      'heat.day_max_temp_c',
      `The heat onset is at or below the ${String(minimum)} degree germination minimum, so the crop would be in trouble from the day it is sown.`,
    );
  }
}

function checkContainers(crop: CropRecord, push: Push): void {
  const { suitability } = crop;

  if (!suitability.container_suitable) {
    if (
      suitability.container_kinds.length > 0 ||
      suitability.container_depth_min_cm !== undefined
    ) {
      push(
        'container-coherence',
        'suitability.container_suitable',
        'The crop is marked unsuitable for containers but still carries container fields.',
      );
    }
    return;
  }

  if (suitability.container_kinds.length === 0) {
    push(
      'container-coherence',
      'suitability.container_kinds',
      'A container-suitable crop must name the kinds that work.',
    );
  }
  if (suitability.container_depth_min_cm === undefined) {
    push(
      'container-coherence',
      'suitability.container_depth_min_cm',
      'A container-suitable crop must state the rooting depth it needs, because that is the gate at recommendation time.',
    );
    return;
  }
  const floor = CROP_FAMILY_MIN_ROOTING_DEPTH_CM[crop.crop_family];
  if (floor !== undefined && suitability.container_depth_min_cm < floor) {
    push(
      'container-depth',
      'suitability.container_depth_min_cm',
      `${String(suitability.container_depth_min_cm)} cm is below the ${String(floor)} cm floor for ${crop.crop_family}.`,
    );
  }
}

const PLOT_ONLY: readonly ContainerKind[] = ['plot'];

function checkMediumCoherence(crop: CropRecord, push: Push): void {
  const { media } = crop.medium;
  const kinds = crop.suitability.container_suitable ? crop.suitability.container_kinds : PLOT_ONLY;

  for (const kind of kinds) {
    if (mediaForContainer(kind, media).length > 0) continue;
    push(
      'medium-coherence',
      'medium.media',
      `The crop allows a ${kind} and names no medium that may fill one, so the container spec card would draw a Fill row with nothing in it.`,
    );
  }

  const reachable = new Set(kinds.flatMap((kind) => mediaForContainer(kind, media)));
  for (const medium of media) {
    if (reachable.has(medium)) continue;
    push(
      'medium-coherence',
      'medium.media',
      `The crop names ${medium}, and no place it may grow can be filled with it.`,
    );
  }
}

function checkWaterConsistencyFaults(crop: CropRecord, push: Push): void {
  for (const name of crop.water.consistency_faults) {
    const problem = crop.problems.find((row) => row.name === name);
    if (problem === undefined) {
      push(
        'water-consistency-faults',
        'water.consistency_faults',
        `"${name}" is named as a fault uneven watering causes and the record carries no problem of that name.`,
      );
      continue;
    }
    if (problem.kind !== 'disorder') {
      push(
        'water-consistency-faults',
        'water.consistency_faults',
        `"${name}" is a ${problem.kind} on this record. A fault uneven watering causes is a disorder, because the response is to change what the gardener is doing.`,
      );
    }
  }
}

function checkLifecyclePerennial(crop: CropRecord, push: Push): void {
  const isAnnual = ANNUAL_LIFECYCLES.includes(crop.lifecycle);
  if (isAnnual && crop.perennial !== null) {
    push(
      'lifecycle-perennial',
      'perennial',
      `A ${crop.lifecycle} must not carry a perennial group.`,
    );
  }
  if (!isAnnual && crop.perennial === null) {
    push('lifecycle-perennial', 'perennial', `A ${crop.lifecycle} must carry a perennial group.`);
  }
}

function checkIndoorLightPath(crop: CropRecord, push: Push): void {
  const viable = crop.suitability.indoor_viable;
  if (viable === 'no') return;

  if (crop.suitability.sun_hours_min <= 0) {
    push(
      'indoor-light-path',
      'suitability.sun_hours_min',
      `The crop is ${viable} but states no light requirement, so no light.adjust task can be generated.`,
    );
  }
  if (fieldConfidence(crop.suitability, 'sun_hours_min') === 'low') {
    push(
      'indoor-light-path',
      'suitability.sun_hours_min',
      `The crop is ${viable} but its light requirement is low confidence, which the validator will reject, so no light.adjust task can be generated.`,
    );
  }
}

export {
  checkContainers,
  checkHeatAboveGermination,
  checkHeatNightBand,
  checkIndoorLightPath,
  checkLifecyclePerennial,
  checkMediumCoherence,
  checkSunBandAgreement,
  checkWaterConsistencyFaults,
};
