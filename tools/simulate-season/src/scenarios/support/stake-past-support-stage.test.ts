import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calendarDay, parseIsoDate, readForecast } from '@trellis/domain';
import { loadSpaceFile, unitPreferencesFrom } from '@trellis/garden-loader';
import { runDay } from '@trellis/task-engine';

import {
  loadClimate,
  loadCropIndex,
  loadSeasonRecording,
  MINNEAPOLIS_RECORDING,
} from '../fixtures.js';

const MID_JUNE = calendarDay('2027-06-15');

const alone = await loadSpaceFile('fixtures/minneapolis-aubergine-alone.yaml');
const recording = readForecast(await loadSeasonRecording(MINNEAPOLIS_RECORDING));
const climate = await loadClimate(alone, MID_JUNE);
const crops = await loadCropIndex();

function templatesReleasedAt(stageKey: 'vegetative' | 'harvest'): readonly string[] {
  const space = {
    ...alone,
    plantings: alone.plantings.map((planting) => ({
      ...planting,
      source: 'seedling' as const,
      status: 'active' as const,
      current_stage_key: stageKey,
      started_on: MID_JUNE,
      stage_entered_on: MID_JUNE,
    })),
  };
  const outcome = runDay({
    at: parseIsoDate(MID_JUNE),
    today: MID_JUNE,
    units: unitPreferencesFrom(alone),
    space,
    crops,
    climate,
    forecast: recording,
    forecastReach: 'reaches_today',
    minutesAWeek: null,
    openTasks: [],
    recentlyReleased: [],
    answered: new Set(),
    unanswered: [],
    toldTooLate: new Set(),
    releasedThisWeek: 0,
  });
  return outcome.tasks.map((task) => task.template_id);
}

const isGetAStake = (templateId: string) => templateId.startsWith('acquire.support');

await test('a plant still growing towards its staked stages is asked to get a stake', () => {
  assert.ok(templatesReleasedAt('vegetative').some(isGetAStake));
});

await test('a plant past every stage that is staked is not asked to get a stake', () => {
  assert.ok(!templatesReleasedAt('harvest').some(isGetAStake));
});
