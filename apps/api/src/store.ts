import type {
  ContainerWrite,
  JournalAnswerWrite,
  PlaceWrite,
  PlantingWrite,
  SpaceWrite,
  TimeWrite,
} from '@trellis/garden';

export interface GardenSnapshot {
  readonly person: {
    readonly id: string;
    readonly auth_user_id: string | null;
    readonly trellis_role: string | null;
    readonly time_amount: number | null;
    readonly time_period: string | null;
    readonly temperature_unit: string | null;
    readonly length_unit: string | null;
    readonly notifications_enabled: boolean | null;
    readonly lookup_name: string | null;
    readonly latitude: number | null;
    readonly longitude: number | null;
    readonly timezone: string | null;
    readonly country_code: string | null;
    readonly climate_cell_key: string | null;
  };
  readonly add_ons: {
    readonly plan: string;
    readonly plants: number;
    readonly spaces: number;
    readonly credits: number | null;
    readonly other: Readonly<Record<string, number | null>>;
  } | null;
  readonly spaces: readonly unknown[];
  readonly containers: readonly unknown[];
  readonly plantings: readonly unknown[];
}

export interface JournalDay {
  readonly id: string;
  readonly local_date: string;
  readonly weather_word: string | null;
  readonly temperature_c: number | null;
  readonly tasks: readonly unknown[];
}

export interface GardenStore {
  ensurePerson(authUserId: string): Promise<string>;
  setTrellisRole(personId: string, role: string | null): Promise<void>;
  readGarden(personId: string): Promise<GardenSnapshot>;
  setPlace(personId: string, place: PlaceWrite): Promise<void>;
  setTime(personId: string, time: TimeWrite): Promise<void>;
  createSpace(personId: string, space: SpaceWrite): Promise<string>;
  addContainer(personId: string, container: ContainerWrite): Promise<string>;
  addPlanting(personId: string, planting: PlantingWrite): Promise<string>;
  readJournalDay(personId: string, localDate: string): Promise<JournalDay | null>;
  recordJournalAnswer(personId: string, answer: JournalAnswerWrite): Promise<string>;
  /**
   * Finds the person a Supabase user became, without making one.
   *
   * @returns null when this user has no person.
   */
  findPerson(authUserId: string): Promise<string | null>;
  deleteAccount(authUserId: string): Promise<void>;
}
