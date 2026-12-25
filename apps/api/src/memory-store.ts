import type {
  ContainerWrite,
  JournalAnswerWrite,
  PlantingWrite,
  SpaceWrite,
  TimeWrite,
} from '@trellis/garden';

import type { GardenSnapshot, GardenStore, JournalDay } from './store.js';

const PERSON_ID = '22222222-2222-4222-8222-222222222222';

/**
 * Holds one rebuild garden in memory so a route can be tested without the hosted store.
 */
export function createMemoryStore(): GardenStore & {
  readonly answers: JournalAnswerWrite[];
} {
  const answers: JournalAnswerWrite[] = [];
  return {
    answers,
    ensurePerson: () => Promise.resolve(PERSON_ID),
    setTrellisRole: () => Promise.resolve(),
    readGarden: () => Promise.resolve(emptyGarden()),
    setPlace: () => Promise.resolve(),
    setTime: (_personId: string, _time: TimeWrite) => Promise.resolve(),
    createSpace: (_personId: string, _space: SpaceWrite) =>
      Promise.resolve('33333333-3333-4333-8333-333333333333'),
    addContainer: (_personId: string, _container: ContainerWrite) =>
      Promise.resolve('44444444-4444-4444-8444-444444444444'),
    addPlanting: (_personId: string, _planting: PlantingWrite) =>
      Promise.resolve('55555555-5555-4555-8555-555555555555'),
    readJournalDay: (_personId: string, _localDate: string): Promise<JournalDay | null> =>
      Promise.resolve(null),
    recordJournalAnswer: (_personId, answer) => {
      answers.push(answer);
      return Promise.resolve('66666666-6666-4666-8666-666666666666');
    },
    deletePerson: () => Promise.resolve(),
  };
}

function emptyGarden(): GardenSnapshot {
  return {
    person: {
      id: PERSON_ID,
      clerk_user_id: 'user_1',
      trellis_role: null,
      time_amount: null,
      time_period: null,
      temperature_unit: null,
      length_unit: null,
      notifications_enabled: null,
      lookup_name: null,
      latitude: null,
      longitude: null,
      timezone: 'UTC',
      country_code: null,
      climate_cell_key: null,
    },
    add_ons: null,
    spaces: [],
    containers: [],
    plantings: [],
  };
}
