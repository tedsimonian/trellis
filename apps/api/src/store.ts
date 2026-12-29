import type {
  ContainerWrite,
  GardenWrite,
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
    readonly time_unit: string | null;
    readonly time_period: string | null;
    readonly already_growing: boolean | null;
    readonly garden_description: string | null;
    readonly temperature_unit: string | null;
    readonly length_unit: string | null;
    readonly notifications_enabled: boolean | null;
    readonly lookup_name: string | null;
    readonly latitude: number | null;
    readonly longitude: number | null;
    readonly timezone: string | null;
    readonly country_code: string | null;
    readonly admin1: string | null;
    readonly location_source: string | null;
    readonly climate_cell_key: string | null;
  };
  readonly add_ons: {
    readonly plan: string;
    readonly plants: number;
    readonly spaces: number;
    readonly credits: number | null;
    readonly other: Readonly<Record<string, number | null>>;
  } | null;
  readonly spaces: readonly { readonly id: string }[];
  readonly containers: readonly unknown[];
  readonly plantings: readonly StoredPlanting[];
}

export interface StoredPlanting {
  readonly id: string;
  readonly space_id: string;
  readonly container_id: string;
  readonly plant_id: string;
  readonly catalogue_version: string;
  readonly started_as: string | null;
  readonly started_as_note: string | null;
}

export interface AnsweredDay {
  readonly id: string;
  readonly local_date: string;
  readonly weather_word: string | null;
  readonly temperature_c: number | null;
  readonly answers: readonly unknown[];
  readonly notes: readonly unknown[];
}

export interface AnsweredDaysRead {
  readonly before: string | null;
  readonly limit: number;
}

export interface JournalDay {
  readonly id: string;
  readonly local_date: string;
  readonly weather_word: string | null;
  readonly temperature_c: number | null;
  readonly tasks: readonly unknown[];
}

export type CataloguedPlanting = PlantingWrite & { readonly catalogue_version: string };

export interface GardenStore {
  ensurePerson(authUserId: string): Promise<string>;
  setTrellisRole(personId: string, role: string | null): Promise<void>;
  readGarden(personId: string): Promise<GardenSnapshot>;
  setPlace(personId: string, place: PlaceWrite): Promise<void>;
  setTime(personId: string, time: TimeWrite): Promise<void>;
  createSpace(personId: string, space: SpaceWrite): Promise<string>;
  addContainer(personId: string, container: ContainerWrite): Promise<string>;
  addPlanting(personId: string, planting: CataloguedPlanting): Promise<string>;
  /**
   * Saves a first garden whole or not at all.
   *
   * @returns false when the account already holds a garden, which stays as it was
   */
  saveGarden(personId: string, garden: GardenWrite, catalogueVersion: string): Promise<boolean>;
  removePlanting(personId: string, plantingId: string): Promise<boolean>;
  deleteGarden(personId: string): Promise<void>;
  readAnsweredDays(personId: string, read: AnsweredDaysRead): Promise<readonly AnsweredDay[]>;
  readJournalDay(personId: string, localDate: string): Promise<JournalDay | null>;
  recordJournalAnswer(personId: string, answer: JournalAnswerWrite): Promise<string>;
  deletePerson(personId: string): Promise<void>;
}
