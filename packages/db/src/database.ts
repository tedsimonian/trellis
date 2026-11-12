import type { Database as GeneratedDatabase } from './generated/database.types.js';

export type { Json } from './generated/database.types.js';

type GeneratedFunctions = GeneratedDatabase['public']['Functions'];

// `supabase gen types` types every function argument as non-null, because Postgres keeps no record of which ones accept null.
type AcceptingNull<
  TFunction extends { Args: object },
  TArguments extends keyof TFunction['Args'],
> = Omit<TFunction, 'Args'> & {
  Args: Omit<TFunction['Args'], TArguments> & {
    [Key in TArguments]: TFunction['Args'][Key] | null;
  };
};

interface NullAcceptingArguments {
  record_notification: 'p_day_start' | 'p_daily_cap';
  promote_candidate: 'p_diary_headline' | 'p_diary_note' | 'p_crop_version';
  end_planting: 'p_ended_on' | 'p_last_clear_night';
  set_planting_watered_back: 'p_on';
  set_space_sun: 'p_hours';
  set_container_size:
    | 'p_depth_cm'
    | 'p_depth_band'
    | 'p_length_cm'
    | 'p_length_band'
    | 'p_width_cm'
    | 'p_width_band'
    | 'p_volume_l';
  set_container_resting: 'p_since';
  set_space_resting: 'p_since';
  add_sensor: 'p_vendor_ref';
}

export type Database = Omit<GeneratedDatabase, 'public'> & {
  public: Omit<GeneratedDatabase['public'], 'Functions'> & {
    Functions: {
      [Name in keyof GeneratedFunctions]: Name extends keyof NullAcceptingArguments
        ? AcceptingNull<
            GeneratedFunctions[Name],
            NullAcceptingArguments[Name] & keyof GeneratedFunctions[Name]['Args']
          >
        : GeneratedFunctions[Name];
    };
  };
};

export type TableName = keyof Database['public']['Tables'];

export type InsertRow<TTable extends TableName> = Database['public']['Tables'][TTable]['Insert'];
