import type { JournalAnswerWrite } from '@trellis/garden';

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
    setTime: () => Promise.resolve(),
    createSpace: () => Promise.resolve('33333333-3333-4333-8333-333333333333'),
    addContainer: () => Promise.resolve('44444444-4444-4444-8444-444444444444'),
    addPlanting: () => Promise.resolve('55555555-5555-4555-8555-555555555555'),
    saveGarden: () => Promise.resolve(true),
    removePlanting: () => Promise.resolve(false),
    deleteGarden: () => Promise.resolve(),
    readAnsweredDays: () => Promise.resolve([]),
    readJournalDay: (): Promise<JournalDay | null> => Promise.resolve(null),
    recordJournalAnswer: (_personId: string, answer) => {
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
      auth_user_id: '77777777-7777-4777-8777-777777777777',
      trellis_role: null,
      time_amount: null,
      time_unit: null,
      time_period: null,
      already_growing: null,
      garden_description: null,
      temperature_unit: null,
      length_unit: null,
      notifications_enabled: null,
      lookup_name: null,
      latitude: null,
      longitude: null,
      timezone: 'UTC',
      country_code: null,
      admin1: null,
      location_source: null,
      climate_cell_key: null,
    },
    add_ons: null,
    spaces: [],
    containers: [],
    plantings: [],
  };
}
