// GENERATED FILE. DO NOT EDIT. Regenerate with: pnpm db:types
// Source of truth: the public schema of the hosted Supabase project, read by `supabase gen types`.

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.15';
  };
  public: {
    Tables: {
      agent_runs: {
        Row: {
          cache_read_tokens: number | null;
          capability_tier: Database['public']['Enums']['capability_tier'] | null;
          cost_usd: number | null;
          degraded_reason: string | null;
          finished_at: string | null;
          garden_space_id: string | null;
          id: string;
          input_tokens: number | null;
          key_owner: Database['public']['Enums']['agent_key_owner'];
          model_id: string | null;
          output_tokens: number | null;
          price_snapshot: Json | null;
          profile_id: string | null;
          provider_id: string | null;
          purpose: string;
          started_at: string;
          verdict_counts: Json | null;
        };
        Insert: {
          cache_read_tokens?: number | null;
          capability_tier?: Database['public']['Enums']['capability_tier'] | null;
          cost_usd?: number | null;
          degraded_reason?: string | null;
          finished_at?: string | null;
          garden_space_id?: string | null;
          id?: string;
          input_tokens?: number | null;
          key_owner?: Database['public']['Enums']['agent_key_owner'];
          model_id?: string | null;
          output_tokens?: number | null;
          price_snapshot?: Json | null;
          profile_id?: string | null;
          provider_id?: string | null;
          purpose: string;
          started_at?: string;
          verdict_counts?: Json | null;
        };
        Update: {
          cache_read_tokens?: number | null;
          capability_tier?: Database['public']['Enums']['capability_tier'] | null;
          cost_usd?: number | null;
          degraded_reason?: string | null;
          finished_at?: string | null;
          garden_space_id?: string | null;
          id?: string;
          input_tokens?: number | null;
          key_owner?: Database['public']['Enums']['agent_key_owner'];
          model_id?: string | null;
          output_tokens?: number | null;
          price_snapshot?: Json | null;
          profile_id?: string | null;
          provider_id?: string | null;
          purpose?: string;
          started_at?: string;
          verdict_counts?: Json | null;
        };
        Relationships: [
          {
            foreignKeyName: 'agent_runs_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'agent_runs_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      answers: {
        Row: {
          answer: string;
          answered_on: string;
          card: Json | null;
          effective_on: string | null;
          every_day: boolean | null;
          last_of_it: boolean | null;
          occurred_at: string;
          profile_id: string;
          received_at: string;
          source: string | null;
          sow_again: Json | null;
          task_key: string;
        };
        Insert: {
          answer: string;
          answered_on: string;
          card?: Json | null;
          effective_on?: string | null;
          every_day?: boolean | null;
          last_of_it?: boolean | null;
          occurred_at: string;
          profile_id: string;
          received_at?: string;
          source?: string | null;
          sow_again?: Json | null;
          task_key: string;
        };
        Update: {
          answer?: string;
          answered_on?: string;
          card?: Json | null;
          effective_on?: string | null;
          every_day?: boolean | null;
          last_of_it?: boolean | null;
          occurred_at?: string;
          profile_id?: string;
          received_at?: string;
          source?: string | null;
          sow_again?: Json | null;
          task_key?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'answers_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      climate_cells: {
        Row: {
          cell_key: string;
          computed_at: string;
          derived_hardiness_zone: string | null;
          first_frost_doy_p10: number;
          first_frost_doy_p50: number;
          first_frost_doy_p90: number;
          growing_season_days: number;
          hardiness_zone: string;
          last_frost_doy_p10: number;
          last_frost_doy_p50: number;
          last_frost_doy_p90: number;
          latitude: number;
          longitude: number;
          mean_annual_extreme_min_c: number;
          soil_temp_10c_doy: number | null;
          source_note: string;
          warm_nights_doy: number | null;
          warm_soil_doy: number | null;
          warm_soil_never: boolean | null;
          zone_source: Database['public']['Enums']['zone_source'];
        };
        Insert: {
          cell_key: string;
          computed_at: string;
          derived_hardiness_zone?: string | null;
          first_frost_doy_p10: number;
          first_frost_doy_p50: number;
          first_frost_doy_p90: number;
          growing_season_days: number;
          hardiness_zone: string;
          last_frost_doy_p10: number;
          last_frost_doy_p50: number;
          last_frost_doy_p90: number;
          latitude: number;
          longitude: number;
          mean_annual_extreme_min_c: number;
          soil_temp_10c_doy?: number | null;
          source_note: string;
          warm_nights_doy?: number | null;
          warm_soil_doy?: number | null;
          warm_soil_never?: boolean | null;
          zone_source: Database['public']['Enums']['zone_source'];
        };
        Update: {
          cell_key?: string;
          computed_at?: string;
          derived_hardiness_zone?: string | null;
          first_frost_doy_p10?: number;
          first_frost_doy_p50?: number;
          first_frost_doy_p90?: number;
          growing_season_days?: number;
          hardiness_zone?: string;
          last_frost_doy_p10?: number;
          last_frost_doy_p50?: number;
          last_frost_doy_p90?: number;
          latitude?: number;
          longitude?: number;
          mean_annual_extreme_min_c?: number;
          soil_temp_10c_doy?: number | null;
          source_note?: string;
          warm_nights_doy?: number | null;
          warm_soil_doy?: number | null;
          warm_soil_never?: boolean | null;
          zone_source?: Database['public']['Enums']['zone_source'];
        };
        Relationships: [];
      };
      containers: {
        Row: {
          already_filled: boolean | null;
          archived_at: string | null;
          depth_band: Database['public']['Enums']['container_depth_band'] | null;
          depth_cm: number | null;
          device_id: string | null;
          garden_space_id: string;
          growing_medium: Database['public']['Enums']['growing_medium'] | null;
          id: string;
          kind: Database['public']['Enums']['container_kind'];
          label: string;
          length_band: Database['public']['Enums']['container_length_band'] | null;
          length_cm: number | null;
          material: Database['public']['Enums']['container_material'] | null;
          quantity: number;
          resting_since: string | null;
          type: Database['public']['Enums']['container_type'] | null;
          volume_l: number | null;
          width_band: Database['public']['Enums']['container_length_band'] | null;
          width_cm: number | null;
        };
        Insert: {
          already_filled?: boolean | null;
          archived_at?: string | null;
          depth_band?: Database['public']['Enums']['container_depth_band'] | null;
          depth_cm?: number | null;
          device_id?: string | null;
          garden_space_id: string;
          growing_medium?: Database['public']['Enums']['growing_medium'] | null;
          id?: string;
          kind: Database['public']['Enums']['container_kind'];
          label: string;
          length_band?: Database['public']['Enums']['container_length_band'] | null;
          length_cm?: number | null;
          material?: Database['public']['Enums']['container_material'] | null;
          quantity?: number;
          resting_since?: string | null;
          type?: Database['public']['Enums']['container_type'] | null;
          volume_l?: number | null;
          width_band?: Database['public']['Enums']['container_length_band'] | null;
          width_cm?: number | null;
        };
        Update: {
          already_filled?: boolean | null;
          archived_at?: string | null;
          depth_band?: Database['public']['Enums']['container_depth_band'] | null;
          depth_cm?: number | null;
          device_id?: string | null;
          garden_space_id?: string;
          growing_medium?: Database['public']['Enums']['growing_medium'] | null;
          id?: string;
          kind?: Database['public']['Enums']['container_kind'];
          label?: string;
          length_band?: Database['public']['Enums']['container_length_band'] | null;
          length_cm?: number | null;
          material?: Database['public']['Enums']['container_material'] | null;
          quantity?: number;
          resting_since?: string | null;
          type?: Database['public']['Enums']['container_type'] | null;
          volume_l?: number | null;
          width_band?: Database['public']['Enums']['container_length_band'] | null;
          width_cm?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'containers_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      crop_conflicts: {
        Row: {
          crop_id: string;
          field: string;
          field_group: string;
          id: number;
          note: string;
          resolution: Database['public']['Enums']['conflict_resolution'];
        };
        Insert: {
          crop_id: string;
          field: string;
          field_group: string;
          id?: number;
          note: string;
          resolution: Database['public']['Enums']['conflict_resolution'];
        };
        Update: {
          crop_id?: string;
          field?: string;
          field_group?: string;
          id?: number;
          note?: string;
          resolution?: Database['public']['Enums']['conflict_resolution'];
        };
        Relationships: [
          {
            foreignKeyName: 'crop_conflicts_crop_id_fkey';
            columns: ['crop_id'];
            isOneToOne: false;
            referencedRelation: 'crops';
            referencedColumns: ['id'];
          },
        ];
      };
      crop_corrections: {
        Row: {
          blast_radius: Database['public']['Enums']['correction_blast_radius'] | null;
          created_at: string;
          crop_id: string;
          field_group: string;
          id: string;
          note: string;
          profile_id: string | null;
          status: Database['public']['Enums']['crop_correction_status'];
          task_id: string | null;
        };
        Insert: {
          blast_radius?: Database['public']['Enums']['correction_blast_radius'] | null;
          created_at?: string;
          crop_id: string;
          field_group: string;
          id?: string;
          note: string;
          profile_id?: string | null;
          status?: Database['public']['Enums']['crop_correction_status'];
          task_id?: string | null;
        };
        Update: {
          blast_radius?: Database['public']['Enums']['correction_blast_radius'] | null;
          created_at?: string;
          crop_id?: string;
          field_group?: string;
          id?: string;
          note?: string;
          profile_id?: string | null;
          status?: Database['public']['Enums']['crop_correction_status'];
          task_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'crop_corrections_crop_id_fkey';
            columns: ['crop_id'];
            isOneToOne: false;
            referencedRelation: 'crops';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'crop_corrections_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      crop_greenhouse_targets: {
        Row: {
          air_temp_day_max_c: number;
          air_temp_day_min_c: number;
          air_temp_night_max_c: number;
          air_temp_night_min_c: number;
          confidence: Database['public']['Enums']['confidence'];
          crop_id: string;
          daily_light_hours_min: number;
          damage_temp_min_c: number;
          humidity_band: Database['public']['Enums']['humidity_band'];
          light_requirement: Database['public']['Enums']['sun_requirement'];
          stage_key: Database['public']['Enums']['stage_key'];
          ventilation_trigger_temp_c: number;
        };
        Insert: {
          air_temp_day_max_c: number;
          air_temp_day_min_c: number;
          air_temp_night_max_c: number;
          air_temp_night_min_c: number;
          confidence: Database['public']['Enums']['confidence'];
          crop_id: string;
          daily_light_hours_min: number;
          damage_temp_min_c: number;
          humidity_band: Database['public']['Enums']['humidity_band'];
          light_requirement: Database['public']['Enums']['sun_requirement'];
          stage_key: Database['public']['Enums']['stage_key'];
          ventilation_trigger_temp_c: number;
        };
        Update: {
          air_temp_day_max_c?: number;
          air_temp_day_min_c?: number;
          air_temp_night_max_c?: number;
          air_temp_night_min_c?: number;
          confidence?: Database['public']['Enums']['confidence'];
          crop_id?: string;
          daily_light_hours_min?: number;
          damage_temp_min_c?: number;
          humidity_band?: Database['public']['Enums']['humidity_band'];
          light_requirement?: Database['public']['Enums']['sun_requirement'];
          stage_key?: Database['public']['Enums']['stage_key'];
          ventilation_trigger_temp_c?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'crop_greenhouse_targets_crop_id_fkey';
            columns: ['crop_id'];
            isOneToOne: false;
            referencedRelation: 'crops';
            referencedColumns: ['id'];
          },
        ];
      };
      crop_problems: {
        Row: {
          conditions_that_favour_it: string | null;
          crop_id: string;
          eppo_code: string | null;
          id: number;
          kind: Database['public']['Enums']['problem_kind'];
          name: string;
          response_template_id: string | null;
          severity: Database['public']['Enums']['problem_severity'];
          stages_affected: Database['public']['Enums']['stage_key'][];
          symptoms: string[];
        };
        Insert: {
          conditions_that_favour_it?: string | null;
          crop_id: string;
          eppo_code?: string | null;
          id?: number;
          kind: Database['public']['Enums']['problem_kind'];
          name: string;
          response_template_id?: string | null;
          severity: Database['public']['Enums']['problem_severity'];
          stages_affected?: Database['public']['Enums']['stage_key'][];
          symptoms: string[];
        };
        Update: {
          conditions_that_favour_it?: string | null;
          crop_id?: string;
          eppo_code?: string | null;
          id?: number;
          kind?: Database['public']['Enums']['problem_kind'];
          name?: string;
          response_template_id?: string | null;
          severity?: Database['public']['Enums']['problem_severity'];
          stages_affected?: Database['public']['Enums']['stage_key'][];
          symptoms?: string[];
        };
        Relationships: [
          {
            foreignKeyName: 'crop_problems_crop_id_fkey';
            columns: ['crop_id'];
            isOneToOne: false;
            referencedRelation: 'crops';
            referencedColumns: ['id'];
          },
        ];
      };
      crop_revisions: {
        Row: {
          crop_id: string;
          document: Json;
          published_at: string;
          version: number;
        };
        Insert: {
          crop_id: string;
          document: Json;
          published_at?: string;
          version: number;
        };
        Update: {
          crop_id?: string;
          document?: Json;
          published_at?: string;
          version?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'crop_revisions_crop_id_fkey';
            columns: ['crop_id'];
            isOneToOne: false;
            referencedRelation: 'crops';
            referencedColumns: ['id'];
          },
        ];
      };
      crop_sources: {
        Row: {
          crop_id: string;
          curator: string;
          field_group: string;
          id: number;
          locator: string;
          publisher: string;
          read_on: string;
          tier: number;
          title: string;
          url: string;
        };
        Insert: {
          crop_id: string;
          curator: string;
          field_group: string;
          id?: number;
          locator: string;
          publisher: string;
          read_on: string;
          tier: number;
          title: string;
          url: string;
        };
        Update: {
          crop_id?: string;
          curator?: string;
          field_group?: string;
          id?: number;
          locator?: string;
          publisher?: string;
          read_on?: string;
          tier?: number;
          title?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'crop_sources_crop_id_fkey';
            columns: ['crop_id'];
            isOneToOne: false;
            referencedRelation: 'crops';
            referencedColumns: ['id'];
          },
        ];
      };
      crop_stages: {
        Row: {
          actions: Database['public']['Enums']['stage_action'][];
          crop_id: string;
          duration_days_max: number | null;
          duration_days_min: number | null;
          frost_tolerance_at_stage: Database['public']['Enums']['frost_tolerance'];
          ordinal: number;
          recurring: boolean;
          stage_key: Database['public']['Enums']['stage_key'];
          task_cadence_days: number | null;
          water_mm_per_week: number | null;
          year_index: number | null;
        };
        Insert: {
          actions?: Database['public']['Enums']['stage_action'][];
          crop_id: string;
          duration_days_max?: number | null;
          duration_days_min?: number | null;
          frost_tolerance_at_stage: Database['public']['Enums']['frost_tolerance'];
          ordinal: number;
          recurring?: boolean;
          stage_key: Database['public']['Enums']['stage_key'];
          task_cadence_days?: number | null;
          water_mm_per_week?: number | null;
          year_index?: number | null;
        };
        Update: {
          actions?: Database['public']['Enums']['stage_action'][];
          crop_id?: string;
          duration_days_max?: number | null;
          duration_days_min?: number | null;
          frost_tolerance_at_stage?: Database['public']['Enums']['frost_tolerance'];
          ordinal?: number;
          recurring?: boolean;
          stage_key?: Database['public']['Enums']['stage_key'];
          task_cadence_days?: number | null;
          water_mm_per_week?: number | null;
          year_index?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'crop_stages_crop_id_fkey';
            columns: ['crop_id'];
            isOneToOne: false;
            referencedRelation: 'crops';
            referencedColumns: ['id'];
          },
        ];
      };
      crops: {
        Row: {
          common_name: string;
          container_depth_min_cm: number | null;
          container_kinds: Database['public']['Enums']['container_kind'][];
          container_suitable: boolean;
          crop_category: Database['public']['Enums']['crop_category'];
          crop_family: Database['public']['Enums']['crop_family'];
          daylength_sensitivity: Database['public']['Enums']['daylength_sensitivity'];
          days_to_maturity_basis: Database['public']['Enums']['days_to_maturity_basis'];
          days_to_maturity_max: number | null;
          days_to_maturity_min: number | null;
          difficulty: number;
          document: Json;
          frost_tolerance: Database['public']['Enums']['frost_tolerance'];
          gbif_usage_key: number | null;
          germination_days_max: number | null;
          germination_days_min: number | null;
          hardening_off_days_max: number | null;
          hardening_off_days_min: number | null;
          harvest_confidence: Database['public']['Enums']['confidence'];
          harvest_method: Database['public']['Enums']['harvest_method'];
          harvest_window_days_max: number | null;
          harvest_window_days_min: number | null;
          id: string;
          indoor_viable: Database['public']['Enums']['indoor_viable'];
          last_reviewed: string;
          lifecycle: Database['public']['Enums']['lifecycle'];
          propagation_methods: Database['public']['Enums']['propagation_method'][];
          published_version: number;
          scientific_name: string;
          seeded_at: string;
          slug: string;
          soil_temp_germination_min_c: number | null;
          soil_temp_germination_optimal_c: number | null;
          sow_depth_mm_max: number | null;
          sow_depth_mm_min: number | null;
          sow_indoor_weeks_before_last_frost_max: number | null;
          sow_indoor_weeks_before_last_frost_min: number | null;
          sow_outdoor_weeks_rel_last_frost_max: number | null;
          sow_outdoor_weeks_rel_last_frost_min: number | null;
          sow_spacing_cm_max: number | null;
          sow_spacing_cm_min: number | null;
          sowing_confidence: Database['public']['Enums']['confidence'];
          spacing_in_row_cm_max: number | null;
          spacing_in_row_cm_min: number | null;
          suitability_confidence: Database['public']['Enums']['confidence'];
          sun_hours_min: number;
          sun_requirement: Database['public']['Enums']['sun_requirement'];
          support_required: Database['public']['Enums']['support_required'];
          water_confidence: Database['public']['Enums']['confidence'];
          water_l_per_plant_per_watering: number | null;
          water_mm_per_week: number | null;
          water_need: Database['public']['Enums']['water_need'];
        };
        Insert: {
          common_name: string;
          container_depth_min_cm?: number | null;
          container_kinds?: Database['public']['Enums']['container_kind'][];
          container_suitable: boolean;
          crop_category: Database['public']['Enums']['crop_category'];
          crop_family: Database['public']['Enums']['crop_family'];
          daylength_sensitivity: Database['public']['Enums']['daylength_sensitivity'];
          days_to_maturity_basis: Database['public']['Enums']['days_to_maturity_basis'];
          days_to_maturity_max?: number | null;
          days_to_maturity_min?: number | null;
          difficulty: number;
          document: Json;
          frost_tolerance: Database['public']['Enums']['frost_tolerance'];
          gbif_usage_key?: number | null;
          germination_days_max?: number | null;
          germination_days_min?: number | null;
          hardening_off_days_max?: number | null;
          hardening_off_days_min?: number | null;
          harvest_confidence: Database['public']['Enums']['confidence'];
          harvest_method: Database['public']['Enums']['harvest_method'];
          harvest_window_days_max?: number | null;
          harvest_window_days_min?: number | null;
          id?: string;
          indoor_viable: Database['public']['Enums']['indoor_viable'];
          last_reviewed: string;
          lifecycle: Database['public']['Enums']['lifecycle'];
          propagation_methods: Database['public']['Enums']['propagation_method'][];
          published_version: number;
          scientific_name: string;
          seeded_at?: string;
          slug: string;
          soil_temp_germination_min_c?: number | null;
          soil_temp_germination_optimal_c?: number | null;
          sow_depth_mm_max?: number | null;
          sow_depth_mm_min?: number | null;
          sow_indoor_weeks_before_last_frost_max?: number | null;
          sow_indoor_weeks_before_last_frost_min?: number | null;
          sow_outdoor_weeks_rel_last_frost_max?: number | null;
          sow_outdoor_weeks_rel_last_frost_min?: number | null;
          sow_spacing_cm_max?: number | null;
          sow_spacing_cm_min?: number | null;
          sowing_confidence: Database['public']['Enums']['confidence'];
          spacing_in_row_cm_max?: number | null;
          spacing_in_row_cm_min?: number | null;
          suitability_confidence: Database['public']['Enums']['confidence'];
          sun_hours_min: number;
          sun_requirement: Database['public']['Enums']['sun_requirement'];
          support_required: Database['public']['Enums']['support_required'];
          water_confidence: Database['public']['Enums']['confidence'];
          water_l_per_plant_per_watering?: number | null;
          water_mm_per_week?: number | null;
          water_need: Database['public']['Enums']['water_need'];
        };
        Update: {
          common_name?: string;
          container_depth_min_cm?: number | null;
          container_kinds?: Database['public']['Enums']['container_kind'][];
          container_suitable?: boolean;
          crop_category?: Database['public']['Enums']['crop_category'];
          crop_family?: Database['public']['Enums']['crop_family'];
          daylength_sensitivity?: Database['public']['Enums']['daylength_sensitivity'];
          days_to_maturity_basis?: Database['public']['Enums']['days_to_maturity_basis'];
          days_to_maturity_max?: number | null;
          days_to_maturity_min?: number | null;
          difficulty?: number;
          document?: Json;
          frost_tolerance?: Database['public']['Enums']['frost_tolerance'];
          gbif_usage_key?: number | null;
          germination_days_max?: number | null;
          germination_days_min?: number | null;
          hardening_off_days_max?: number | null;
          hardening_off_days_min?: number | null;
          harvest_confidence?: Database['public']['Enums']['confidence'];
          harvest_method?: Database['public']['Enums']['harvest_method'];
          harvest_window_days_max?: number | null;
          harvest_window_days_min?: number | null;
          id?: string;
          indoor_viable?: Database['public']['Enums']['indoor_viable'];
          last_reviewed?: string;
          lifecycle?: Database['public']['Enums']['lifecycle'];
          propagation_methods?: Database['public']['Enums']['propagation_method'][];
          published_version?: number;
          scientific_name?: string;
          seeded_at?: string;
          slug?: string;
          soil_temp_germination_min_c?: number | null;
          soil_temp_germination_optimal_c?: number | null;
          sow_depth_mm_max?: number | null;
          sow_depth_mm_min?: number | null;
          sow_indoor_weeks_before_last_frost_max?: number | null;
          sow_indoor_weeks_before_last_frost_min?: number | null;
          sow_outdoor_weeks_rel_last_frost_max?: number | null;
          sow_outdoor_weeks_rel_last_frost_min?: number | null;
          sow_spacing_cm_max?: number | null;
          sow_spacing_cm_min?: number | null;
          sowing_confidence?: Database['public']['Enums']['confidence'];
          spacing_in_row_cm_max?: number | null;
          spacing_in_row_cm_min?: number | null;
          suitability_confidence?: Database['public']['Enums']['confidence'];
          sun_hours_min?: number;
          sun_requirement?: Database['public']['Enums']['sun_requirement'];
          support_required?: Database['public']['Enums']['support_required'];
          water_confidence?: Database['public']['Enums']['confidence'];
          water_l_per_plant_per_watering?: number | null;
          water_mm_per_week?: number | null;
          water_need?: Database['public']['Enums']['water_need'];
        };
        Relationships: [];
      };
      diary_entries: {
        Row: {
          actor: Database['public']['Enums']['status_actor'];
          body: string;
          created_at: string;
          crop_version: number | null;
          effective_at: string;
          garden_space_id: string;
          headline: string;
          id: string;
          kind: Database['public']['Enums']['diary_entry_kind'];
          occurred_at: string;
          planting_id: string | null;
          task_id: string | null;
        };
        Insert: {
          actor: Database['public']['Enums']['status_actor'];
          body: string;
          created_at?: string;
          crop_version?: number | null;
          effective_at: string;
          garden_space_id: string;
          headline: string;
          id?: string;
          kind: Database['public']['Enums']['diary_entry_kind'];
          occurred_at?: string;
          planting_id?: string | null;
          task_id?: string | null;
        };
        Update: {
          actor?: Database['public']['Enums']['status_actor'];
          body?: string;
          created_at?: string;
          crop_version?: number | null;
          effective_at?: string;
          garden_space_id?: string;
          headline?: string;
          id?: string;
          kind?: Database['public']['Enums']['diary_entry_kind'];
          occurred_at?: string;
          planting_id?: string | null;
          task_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'diary_entries_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'diary_entries_planting_id_fkey';
            columns: ['planting_id'];
            isOneToOne: false;
            referencedRelation: 'plantings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'diary_entries_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'task_view';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'diary_entries_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      enum_extensions: {
        Row: {
          added_value: string;
          approved_at: string | null;
          considered_instead: string | null;
          enum_name: string;
          id: number;
          migration_id: string | null;
          proposed_by: string;
          rationale: string;
          sources: Json;
        };
        Insert: {
          added_value: string;
          approved_at?: string | null;
          considered_instead?: string | null;
          enum_name: string;
          id?: number;
          migration_id?: string | null;
          proposed_by: string;
          rationale: string;
          sources: Json;
        };
        Update: {
          added_value?: string;
          approved_at?: string | null;
          considered_instead?: string | null;
          enum_name?: string;
          id?: number;
          migration_id?: string | null;
          proposed_by?: string;
          rationale?: string;
          sources?: Json;
        };
        Relationships: [];
      };
      garden_spaces: {
        Row: {
          archived_at: string | null;
          aspect_degrees: number | null;
          created_at: string;
          device_id: string | null;
          exposure: Database['public']['Enums']['exposure'];
          grow_light: Database['public']['Enums']['grow_light'];
          has_window: boolean | null;
          id: string;
          location_id: string;
          name: string;
          placement: Database['public']['Enums']['space_placement'];
          profile_id: string;
          purpose: Database['public']['Enums']['space_purpose'] | null;
          rest_offered_on: string | null;
          rested_while_away_on: string | null;
          resting_since: string | null;
          shade_level: Database['public']['Enums']['shade_level'];
          still_tending_said_on: string | null;
          sun_hours_estimate: number | null;
        };
        Insert: {
          archived_at?: string | null;
          aspect_degrees?: number | null;
          created_at?: string;
          device_id?: string | null;
          exposure: Database['public']['Enums']['exposure'];
          grow_light?: Database['public']['Enums']['grow_light'];
          has_window?: boolean | null;
          id?: string;
          location_id: string;
          name: string;
          placement: Database['public']['Enums']['space_placement'];
          profile_id: string;
          purpose?: Database['public']['Enums']['space_purpose'] | null;
          rest_offered_on?: string | null;
          rested_while_away_on?: string | null;
          resting_since?: string | null;
          shade_level: Database['public']['Enums']['shade_level'];
          still_tending_said_on?: string | null;
          sun_hours_estimate?: number | null;
        };
        Update: {
          archived_at?: string | null;
          aspect_degrees?: number | null;
          created_at?: string;
          device_id?: string | null;
          exposure?: Database['public']['Enums']['exposure'];
          grow_light?: Database['public']['Enums']['grow_light'];
          has_window?: boolean | null;
          id?: string;
          location_id?: string;
          name?: string;
          placement?: Database['public']['Enums']['space_placement'];
          profile_id?: string;
          purpose?: Database['public']['Enums']['space_purpose'] | null;
          rest_offered_on?: string | null;
          rested_while_away_on?: string | null;
          resting_since?: string | null;
          shade_level?: Database['public']['Enums']['shade_level'];
          still_tending_said_on?: string | null;
          sun_hours_estimate?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'garden_spaces_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'locations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'garden_spaces_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      greenhouse_profiles: {
        Row: {
          floor_area_m2: number | null;
          garden_space_id: string;
          glazing_layers: number | null;
          heater_set_point_c: number | null;
          heating: Database['public']['Enums']['greenhouse_heating'];
          notes: string | null;
          shading: Database['public']['Enums']['greenhouse_shading'];
          structure: Database['public']['Enums']['greenhouse_structure'];
          thermometer: Database['public']['Enums']['greenhouse_thermometer'];
          ventilation: Database['public']['Enums']['greenhouse_ventilation'];
        };
        Insert: {
          floor_area_m2?: number | null;
          garden_space_id: string;
          glazing_layers?: number | null;
          heater_set_point_c?: number | null;
          heating: Database['public']['Enums']['greenhouse_heating'];
          notes?: string | null;
          shading: Database['public']['Enums']['greenhouse_shading'];
          structure: Database['public']['Enums']['greenhouse_structure'];
          thermometer: Database['public']['Enums']['greenhouse_thermometer'];
          ventilation: Database['public']['Enums']['greenhouse_ventilation'];
        };
        Update: {
          floor_area_m2?: number | null;
          garden_space_id?: string;
          glazing_layers?: number | null;
          heater_set_point_c?: number | null;
          heating?: Database['public']['Enums']['greenhouse_heating'];
          notes?: string | null;
          shading?: Database['public']['Enums']['greenhouse_shading'];
          structure?: Database['public']['Enums']['greenhouse_structure'];
          thermometer?: Database['public']['Enums']['greenhouse_thermometer'];
          ventilation?: Database['public']['Enums']['greenhouse_ventilation'];
        };
        Relationships: [
          {
            foreignKeyName: 'greenhouse_profiles_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: true;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      greenhouse_readings: {
        Row: {
          garden_space_id: string;
          id: number;
          observed_at: string;
          reading_kind: Database['public']['Enums']['greenhouse_reading_kind'];
          reported_via_task_id: string | null;
          source: Database['public']['Enums']['greenhouse_reading_source'];
          value: number;
        };
        Insert: {
          garden_space_id: string;
          id?: number;
          observed_at: string;
          reading_kind: Database['public']['Enums']['greenhouse_reading_kind'];
          reported_via_task_id?: string | null;
          source: Database['public']['Enums']['greenhouse_reading_source'];
          value: number;
        };
        Update: {
          garden_space_id?: string;
          id?: number;
          observed_at?: string;
          reading_kind?: Database['public']['Enums']['greenhouse_reading_kind'];
          reported_via_task_id?: string | null;
          source?: Database['public']['Enums']['greenhouse_reading_source'];
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'greenhouse_readings_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      locations: {
        Row: {
          admin1: string | null;
          climate_cell_key: string | null;
          country: string;
          id: string;
          label: string;
          latitude: number;
          longitude: number;
          moved_on: string | null;
          profile_id: string;
          source: Database['public']['Enums']['location_source'];
          timezone: string;
        };
        Insert: {
          admin1?: string | null;
          climate_cell_key?: string | null;
          country: string;
          id?: string;
          label: string;
          latitude: number;
          longitude: number;
          moved_on?: string | null;
          profile_id: string;
          source: Database['public']['Enums']['location_source'];
          timezone: string;
        };
        Update: {
          admin1?: string | null;
          climate_cell_key?: string | null;
          country?: string;
          id?: string;
          label?: string;
          latitude?: number;
          longitude?: number;
          moved_on?: string | null;
          profile_id?: string;
          source?: Database['public']['Enums']['location_source'];
          timezone?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'locations_climate_cell_key_fkey';
            columns: ['climate_cell_key'];
            isOneToOne: false;
            referencedRelation: 'climate_cells';
            referencedColumns: ['cell_key'];
          },
          {
            foreignKeyName: 'locations_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_preferences: {
        Row: {
          enabled: boolean;
          kind: Database['public']['Enums']['notification_kind'];
          profile_id: string;
          said_at: string;
        };
        Insert: {
          enabled: boolean;
          kind: Database['public']['Enums']['notification_kind'];
          profile_id: string;
          said_at?: string;
        };
        Update: {
          enabled?: boolean;
          kind?: Database['public']['Enums']['notification_kind'];
          profile_id?: string;
          said_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_preferences_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      notification_sends: {
        Row: {
          id: string;
          kind: Database['public']['Enums']['notification_channel'];
          payload_summary: string | null;
          profile_id: string;
          sent_at: string;
        };
        Insert: {
          id?: string;
          kind: Database['public']['Enums']['notification_channel'];
          payload_summary?: string | null;
          profile_id: string;
          sent_at?: string;
        };
        Update: {
          id?: string;
          kind?: Database['public']['Enums']['notification_channel'];
          payload_summary?: string | null;
          profile_id?: string;
          sent_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'notification_sends_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      planting_jobs_done: {
        Row: {
          done_on: string;
          planting_id: string;
          said_at: string;
          template_id: string;
        };
        Insert: {
          done_on: string;
          planting_id: string;
          said_at?: string;
          template_id: string;
        };
        Update: {
          done_on?: string;
          planting_id?: string;
          said_at?: string;
          template_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'planting_jobs_done_planting_id_fkey';
            columns: ['planting_id'];
            isOneToOne: false;
            referencedRelation: 'plantings';
            referencedColumns: ['id'];
          },
        ];
      };
      planting_stage_events: {
        Row: {
          actor: Database['public']['Enums']['status_actor'];
          effective_at: string;
          evidence: string | null;
          from_stage: Database['public']['Enums']['stage_key'] | null;
          id: number;
          occurred_at: string;
          planting_id: string;
          to_stage: Database['public']['Enums']['stage_key'];
        };
        Insert: {
          actor: Database['public']['Enums']['status_actor'];
          effective_at: string;
          evidence?: string | null;
          from_stage?: Database['public']['Enums']['stage_key'] | null;
          id?: number;
          occurred_at?: string;
          planting_id: string;
          to_stage: Database['public']['Enums']['stage_key'];
        };
        Update: {
          actor?: Database['public']['Enums']['status_actor'];
          effective_at?: string;
          evidence?: string | null;
          from_stage?: Database['public']['Enums']['stage_key'] | null;
          id?: number;
          occurred_at?: string;
          planting_id?: string;
          to_stage?: Database['public']['Enums']['stage_key'];
        };
        Relationships: [
          {
            foreignKeyName: 'planting_stage_events_planting_id_fkey';
            columns: ['planting_id'];
            isOneToOne: false;
            referencedRelation: 'plantings';
            referencedColumns: ['id'];
          },
        ];
      };
      planting_supply_marks: {
        Row: {
          mark: Database['public']['Enums']['readiness_mark'];
          planting_id: string;
          said_at: string;
          supply: Database['public']['Enums']['supply_kind'];
        };
        Insert: {
          mark: Database['public']['Enums']['readiness_mark'];
          planting_id: string;
          said_at?: string;
          supply: Database['public']['Enums']['supply_kind'];
        };
        Update: {
          mark?: Database['public']['Enums']['readiness_mark'];
          planting_id?: string;
          said_at?: string;
          supply?: Database['public']['Enums']['supply_kind'];
        };
        Relationships: [
          {
            foreignKeyName: 'planting_supply_marks_planting_id_fkey';
            columns: ['planting_id'];
            isOneToOne: false;
            referencedRelation: 'plantings';
            referencedColumns: ['id'];
          },
        ];
      };
      plantings: {
        Row: {
          container_id: string;
          crop_id: string;
          crop_version: number;
          cultivar: string | null;
          current_stage_key: Database['public']['Enums']['stage_key'];
          device_id: string | null;
          empty_handed_pickings: number;
          ended_at: string | null;
          ended_on: string | null;
          ending_awaits_answer: boolean;
          ending_said: boolean;
          garden_space_id: string;
          hardening_hours_shown: number | null;
          hardening_off_days_done: number;
          hardening_run_days: number | null;
          id: string;
          last_clear_night: string | null;
          last_hardened_off_on: string | null;
          last_watered_on: string | null;
          outcome_note: string | null;
          planting_year_index: number;
          propagation_method: Database['public']['Enums']['propagation_method'];
          quantity: number;
          raised_under_cover: boolean | null;
          shade_up_until: string | null;
          source: Database['public']['Enums']['planting_source'];
          stage_entered_at: string;
          started_at: string | null;
          status: Database['public']['Enums']['planting_status'];
          still_picking_said_on: string | null;
        };
        Insert: {
          container_id: string;
          crop_id: string;
          crop_version: number;
          cultivar?: string | null;
          current_stage_key: Database['public']['Enums']['stage_key'];
          device_id?: string | null;
          empty_handed_pickings?: number;
          ended_at?: string | null;
          ended_on?: string | null;
          ending_awaits_answer?: boolean;
          ending_said?: boolean;
          garden_space_id: string;
          hardening_hours_shown?: number | null;
          hardening_off_days_done?: number;
          hardening_run_days?: number | null;
          id?: string;
          last_clear_night?: string | null;
          last_hardened_off_on?: string | null;
          last_watered_on?: string | null;
          outcome_note?: string | null;
          planting_year_index?: number;
          propagation_method: Database['public']['Enums']['propagation_method'];
          quantity: number;
          raised_under_cover?: boolean | null;
          shade_up_until?: string | null;
          source: Database['public']['Enums']['planting_source'];
          stage_entered_at: string;
          started_at?: string | null;
          status?: Database['public']['Enums']['planting_status'];
          still_picking_said_on?: string | null;
        };
        Update: {
          container_id?: string;
          crop_id?: string;
          crop_version?: number;
          cultivar?: string | null;
          current_stage_key?: Database['public']['Enums']['stage_key'];
          device_id?: string | null;
          empty_handed_pickings?: number;
          ended_at?: string | null;
          ended_on?: string | null;
          ending_awaits_answer?: boolean;
          ending_said?: boolean;
          garden_space_id?: string;
          hardening_hours_shown?: number | null;
          hardening_off_days_done?: number;
          hardening_run_days?: number | null;
          id?: string;
          last_clear_night?: string | null;
          last_hardened_off_on?: string | null;
          last_watered_on?: string | null;
          outcome_note?: string | null;
          planting_year_index?: number;
          propagation_method?: Database['public']['Enums']['propagation_method'];
          quantity?: number;
          raised_under_cover?: boolean | null;
          shade_up_until?: string | null;
          source?: Database['public']['Enums']['planting_source'];
          stage_entered_at?: string;
          started_at?: string | null;
          status?: Database['public']['Enums']['planting_status'];
          still_picking_said_on?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'plantings_container_id_fkey';
            columns: ['container_id'];
            isOneToOne: false;
            referencedRelation: 'containers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'plantings_crop_id_fkey';
            columns: ['crop_id'];
            isOneToOne: false;
            referencedRelation: 'crops';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'plantings_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      profiles: {
        Row: {
          auth_user_id: string;
          created_at: string;
          daily_digest_enabled: boolean;
          digest_hour_local: number;
          first_auth_provider: Database['public']['Enums']['auth_provider'];
          id: string;
          length_unit_system: Database['public']['Enums']['unit_system'] | null;
          locale: string;
          temperature_unit: Database['public']['Enums']['temperature_unit'] | null;
          time_investment_amount: number;
          time_investment_period: Database['public']['Enums']['time_period'];
          time_investment_unit: Database['public']['Enums']['time_unit'];
          timezone: string;
          weekly_time_budget: Database['public']['Enums']['weekly_time_budget'];
        };
        Insert: {
          auth_user_id: string;
          created_at?: string;
          daily_digest_enabled?: boolean;
          digest_hour_local?: number;
          first_auth_provider: Database['public']['Enums']['auth_provider'];
          id: string;
          length_unit_system?: Database['public']['Enums']['unit_system'] | null;
          locale?: string;
          temperature_unit?: Database['public']['Enums']['temperature_unit'] | null;
          time_investment_amount?: number;
          time_investment_period?: Database['public']['Enums']['time_period'];
          time_investment_unit?: Database['public']['Enums']['time_unit'];
          timezone: string;
          weekly_time_budget?: Database['public']['Enums']['weekly_time_budget'];
        };
        Update: {
          auth_user_id?: string;
          created_at?: string;
          daily_digest_enabled?: boolean;
          digest_hour_local?: number;
          first_auth_provider?: Database['public']['Enums']['auth_provider'];
          id?: string;
          length_unit_system?: Database['public']['Enums']['unit_system'] | null;
          locale?: string;
          temperature_unit?: Database['public']['Enums']['temperature_unit'] | null;
          time_investment_amount?: number;
          time_investment_period?: Database['public']['Enums']['time_period'];
          time_investment_unit?: Database['public']['Enums']['time_unit'];
          timezone?: string;
          weekly_time_budget?: Database['public']['Enums']['weekly_time_budget'];
        };
        Relationships: [];
      };
      push_devices: {
        Row: {
          first_seen_at: string;
          last_seen_at: string;
          profile_id: string;
          token: string;
        };
        Insert: {
          first_seen_at?: string;
          last_seen_at?: string;
          profile_id: string;
          token: string;
        };
        Update: {
          first_seen_at?: string;
          last_seen_at?: string;
          profile_id?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'push_devices_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      sensor_days: {
        Row: {
          coverage: number;
          local_date: string;
          quantity: Database['public']['Enums']['sensor_quantity'];
          sensor_id: string;
          value: number;
        };
        Insert: {
          coverage: number;
          local_date: string;
          quantity: Database['public']['Enums']['sensor_quantity'];
          sensor_id: string;
          value: number;
        };
        Update: {
          coverage?: number;
          local_date?: string;
          quantity?: Database['public']['Enums']['sensor_quantity'];
          sensor_id?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'sensor_days_sensor_id_fkey';
            columns: ['sensor_id'];
            isOneToOne: false;
            referencedRelation: 'sensors';
            referencedColumns: ['id'];
          },
        ];
      };
      sensor_readings: {
        Row: {
          observed_at: string;
          quantity: Database['public']['Enums']['sensor_quantity'];
          raw_value: number | null;
          sensor_id: string;
          value: number;
        };
        Insert: {
          observed_at: string;
          quantity: Database['public']['Enums']['sensor_quantity'];
          raw_value?: number | null;
          sensor_id: string;
          value: number;
        };
        Update: {
          observed_at?: string;
          quantity?: Database['public']['Enums']['sensor_quantity'];
          raw_value?: number | null;
          sensor_id?: string;
          value?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'sensor_readings_sensor_id_fkey';
            columns: ['sensor_id'];
            isOneToOne: false;
            referencedRelation: 'sensors';
            referencedColumns: ['id'];
          },
        ];
      };
      sensor_secrets: {
        Row: {
          ciphertext: string;
          key_version: number;
          sensor_id: string;
        };
        Insert: {
          ciphertext: string;
          key_version: number;
          sensor_id: string;
        };
        Update: {
          ciphertext?: string;
          key_version?: number;
          sensor_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'sensor_secrets_sensor_id_fkey';
            columns: ['sensor_id'];
            isOneToOne: true;
            referencedRelation: 'sensors';
            referencedColumns: ['id'];
          },
        ];
      };
      sensors: {
        Row: {
          client_key: string;
          container_id: string | null;
          created_at: string;
          id: string;
          label: string;
          last_heard_at: string | null;
          location_id: string;
          profile_id: string;
          push_key_hash: string | null;
          source: Database['public']['Enums']['sensor_source'];
          vendor_ref: string | null;
        };
        Insert: {
          client_key: string;
          container_id?: string | null;
          created_at?: string;
          id?: string;
          label: string;
          last_heard_at?: string | null;
          location_id: string;
          profile_id: string;
          push_key_hash?: string | null;
          source: Database['public']['Enums']['sensor_source'];
          vendor_ref?: string | null;
        };
        Update: {
          client_key?: string;
          container_id?: string | null;
          created_at?: string;
          id?: string;
          label?: string;
          last_heard_at?: string | null;
          location_id?: string;
          profile_id?: string;
          push_key_hash?: string | null;
          source?: Database['public']['Enums']['sensor_source'];
          vendor_ref?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'sensors_container_id_fkey';
            columns: ['container_id'];
            isOneToOne: false;
            referencedRelation: 'containers';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sensors_location_id_fkey';
            columns: ['location_id'];
            isOneToOne: false;
            referencedRelation: 'locations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'sensors_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      task_candidates: {
        Row: {
          candidate_key: string | null;
          created_at: string;
          garden_space_id: string;
          id: string;
          justification: Json;
          planting_id: string | null;
          reason: string | null;
          rule_id: string;
          slot_values: Json;
          status: Database['public']['Enums']['task_candidate_status'];
          subject_task_id: string | null;
          template_id: string;
          urgency: number;
          weather_dependent: boolean;
          window_end: string;
          window_start: string;
        };
        Insert: {
          candidate_key?: string | null;
          created_at?: string;
          garden_space_id: string;
          id?: string;
          justification: Json;
          planting_id?: string | null;
          reason?: string | null;
          rule_id: string;
          slot_values: Json;
          status?: Database['public']['Enums']['task_candidate_status'];
          subject_task_id?: string | null;
          template_id: string;
          urgency: number;
          weather_dependent: boolean;
          window_end: string;
          window_start: string;
        };
        Update: {
          candidate_key?: string | null;
          created_at?: string;
          garden_space_id?: string;
          id?: string;
          justification?: Json;
          planting_id?: string | null;
          reason?: string | null;
          rule_id?: string;
          slot_values?: Json;
          status?: Database['public']['Enums']['task_candidate_status'];
          subject_task_id?: string | null;
          template_id?: string;
          urgency?: number;
          weather_dependent?: boolean;
          window_end?: string;
          window_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'task_candidates_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_candidates_planting_id_fkey';
            columns: ['planting_id'];
            isOneToOne: false;
            referencedRelation: 'plantings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_candidates_subject_task_id_fkey';
            columns: ['subject_task_id'];
            isOneToOne: false;
            referencedRelation: 'task_view';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_candidates_subject_task_id_fkey';
            columns: ['subject_task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      task_notifications: {
        Row: {
          kind: Database['public']['Enums']['notification_channel'];
          sent_at: string;
          task_id: string;
        };
        Insert: {
          kind: Database['public']['Enums']['notification_channel'];
          sent_at?: string;
          task_id: string;
        };
        Update: {
          kind?: Database['public']['Enums']['notification_channel'];
          sent_at?: string;
          task_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'task_notifications_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'task_view';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_notifications_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      task_status_events: {
        Row: {
          actor: Database['public']['Enums']['status_actor'];
          actor_profile_id: string | null;
          effective_at: string;
          from_status: Database['public']['Enums']['task_status'] | null;
          id: number;
          occurred_at: string;
          reason: Database['public']['Enums']['status_reason'] | null;
          reason_detail: string | null;
          task_id: string;
          to_status: Database['public']['Enums']['task_status'];
        };
        Insert: {
          actor: Database['public']['Enums']['status_actor'];
          actor_profile_id?: string | null;
          effective_at: string;
          from_status?: Database['public']['Enums']['task_status'] | null;
          id?: number;
          occurred_at?: string;
          reason?: Database['public']['Enums']['status_reason'] | null;
          reason_detail?: string | null;
          task_id: string;
          to_status: Database['public']['Enums']['task_status'];
        };
        Update: {
          actor?: Database['public']['Enums']['status_actor'];
          actor_profile_id?: string | null;
          effective_at?: string;
          from_status?: Database['public']['Enums']['task_status'] | null;
          id?: number;
          occurred_at?: string;
          reason?: Database['public']['Enums']['status_reason'] | null;
          reason_detail?: string | null;
          task_id?: string;
          to_status?: Database['public']['Enums']['task_status'];
        };
        Relationships: [
          {
            foreignKeyName: 'task_status_events_actor_profile_id_fkey';
            columns: ['actor_profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_status_events_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'task_view';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'task_status_events_task_id_fkey';
            columns: ['task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      tasks: {
        Row: {
          candidate_id: string;
          card_body: string;
          created_at: string;
          crop_version: number | null;
          diary_headline: string | null;
          diary_note: string | null;
          garden_space_id: string;
          headline: string;
          id: string;
          instructions: string;
          planting_id: string | null;
          slot_values: Json;
          status: Database['public']['Enums']['task_status'];
          status_changed_at: string;
          subject_task_id: string | null;
          success_criterion: string;
          template_id: string;
          urgency: number;
          weather_dependent: boolean;
          window_end: string;
          window_start: string;
        };
        Insert: {
          candidate_id: string;
          card_body: string;
          created_at?: string;
          crop_version?: number | null;
          diary_headline?: string | null;
          diary_note?: string | null;
          garden_space_id: string;
          headline: string;
          id?: string;
          instructions: string;
          planting_id?: string | null;
          slot_values: Json;
          status?: Database['public']['Enums']['task_status'];
          status_changed_at?: string;
          subject_task_id?: string | null;
          success_criterion: string;
          template_id: string;
          urgency: number;
          weather_dependent: boolean;
          window_end: string;
          window_start: string;
        };
        Update: {
          candidate_id?: string;
          card_body?: string;
          created_at?: string;
          crop_version?: number | null;
          diary_headline?: string | null;
          diary_note?: string | null;
          garden_space_id?: string;
          headline?: string;
          id?: string;
          instructions?: string;
          planting_id?: string | null;
          slot_values?: Json;
          status?: Database['public']['Enums']['task_status'];
          status_changed_at?: string;
          subject_task_id?: string | null;
          success_criterion?: string;
          template_id?: string;
          urgency?: number;
          weather_dependent?: boolean;
          window_end?: string;
          window_start?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'tasks_candidate_id_fkey';
            columns: ['candidate_id'];
            isOneToOne: true;
            referencedRelation: 'task_candidates';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_planting_id_fkey';
            columns: ['planting_id'];
            isOneToOne: false;
            referencedRelation: 'plantings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_subject_task_id_fkey';
            columns: ['subject_task_id'];
            isOneToOne: false;
            referencedRelation: 'task_view';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_subject_task_id_fkey';
            columns: ['subject_task_id'];
            isOneToOne: false;
            referencedRelation: 'tasks';
            referencedColumns: ['id'];
          },
        ];
      };
      weather_observations: {
        Row: {
          climate_cell_key: string;
          garden_space_id: string | null;
          id: number;
          observed_date: string;
          precip_mm: number | null;
          source: Database['public']['Enums']['weather_observation_source'];
          tmin_c: number | null;
        };
        Insert: {
          climate_cell_key: string;
          garden_space_id?: string | null;
          id?: number;
          observed_date: string;
          precip_mm?: number | null;
          source: Database['public']['Enums']['weather_observation_source'];
          tmin_c?: number | null;
        };
        Update: {
          climate_cell_key?: string;
          garden_space_id?: string | null;
          id?: number;
          observed_date?: string;
          precip_mm?: number | null;
          source?: Database['public']['Enums']['weather_observation_source'];
          tmin_c?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'weather_observations_climate_cell_key_fkey';
            columns: ['climate_cell_key'];
            isOneToOne: false;
            referencedRelation: 'climate_cells';
            referencedColumns: ['cell_key'];
          },
          {
            foreignKeyName: 'weather_observations_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
        ];
      };
      weather_snapshots: {
        Row: {
          climate_cell_key: string;
          fetched_at: string;
          frost_probability: number | null;
          frost_resolution: Database['public']['Enums']['frost_probability_resolution'] | null;
          id: string;
          issued_at: string;
          member_count: number | null;
          model: string;
          precip_mm: number | null;
          precip_probability: number | null;
          soil_temp_c: number | null;
          tmax_c: number | null;
          tmax_source: Database['public']['Enums']['temperature_source'] | null;
          tmin_c: number | null;
          tmin_source: Database['public']['Enums']['temperature_source'] | null;
          valid_date: string;
        };
        Insert: {
          climate_cell_key: string;
          fetched_at?: string;
          frost_probability?: number | null;
          frost_resolution?: Database['public']['Enums']['frost_probability_resolution'] | null;
          id?: string;
          issued_at: string;
          member_count?: number | null;
          model: string;
          precip_mm?: number | null;
          precip_probability?: number | null;
          soil_temp_c?: number | null;
          tmax_c?: number | null;
          tmax_source?: Database['public']['Enums']['temperature_source'] | null;
          tmin_c?: number | null;
          tmin_source?: Database['public']['Enums']['temperature_source'] | null;
          valid_date: string;
        };
        Update: {
          climate_cell_key?: string;
          fetched_at?: string;
          frost_probability?: number | null;
          frost_resolution?: Database['public']['Enums']['frost_probability_resolution'] | null;
          id?: string;
          issued_at?: string;
          member_count?: number | null;
          model?: string;
          precip_mm?: number | null;
          precip_probability?: number | null;
          soil_temp_c?: number | null;
          tmax_c?: number | null;
          tmax_source?: Database['public']['Enums']['temperature_source'] | null;
          tmin_c?: number | null;
          tmin_source?: Database['public']['Enums']['temperature_source'] | null;
          valid_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'weather_snapshots_climate_cell_key_fkey';
            columns: ['climate_cell_key'];
            isOneToOne: false;
            referencedRelation: 'climate_cells';
            referencedColumns: ['cell_key'];
          },
        ];
      };
    };
    Views: {
      task_view: {
        Row: {
          candidate_id: string | null;
          created_at: string | null;
          crop_version: number | null;
          garden_space_id: string | null;
          headline: string | null;
          id: string | null;
          instructions: string | null;
          planting_id: string | null;
          slot_values: Json | null;
          status: Database['public']['Enums']['task_status'] | null;
          status_changed_at: string | null;
          template_id: string | null;
          urgency: number | null;
          weather_dependent: boolean | null;
          window_end: string | null;
          window_start: string | null;
          window_state: string | null;
        };
        Insert: {
          candidate_id?: string | null;
          created_at?: string | null;
          crop_version?: number | null;
          garden_space_id?: string | null;
          headline?: string | null;
          id?: string | null;
          instructions?: string | null;
          planting_id?: string | null;
          slot_values?: Json | null;
          status?: Database['public']['Enums']['task_status'] | null;
          status_changed_at?: string | null;
          template_id?: string | null;
          urgency?: number | null;
          weather_dependent?: boolean | null;
          window_end?: string | null;
          window_start?: string | null;
          window_state?: never;
        };
        Update: {
          candidate_id?: string | null;
          created_at?: string | null;
          crop_version?: number | null;
          garden_space_id?: string | null;
          headline?: string | null;
          id?: string | null;
          instructions?: string | null;
          planting_id?: string | null;
          slot_values?: Json | null;
          status?: Database['public']['Enums']['task_status'] | null;
          status_changed_at?: string | null;
          template_id?: string | null;
          urgency?: number | null;
          weather_dependent?: boolean | null;
          window_end?: string | null;
          window_start?: string | null;
          window_state?: never;
        };
        Relationships: [
          {
            foreignKeyName: 'tasks_candidate_id_fkey';
            columns: ['candidate_id'];
            isOneToOne: true;
            referencedRelation: 'task_candidates';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_garden_space_id_fkey';
            columns: ['garden_space_id'];
            isOneToOne: false;
            referencedRelation: 'garden_spaces';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'tasks_planting_id_fkey';
            columns: ['planting_id'];
            isOneToOne: false;
            referencedRelation: 'plantings';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Functions: {
      add_container: {
        Args: { p_container: Json; p_space: string };
        Returns: string;
      };
      add_planting: { Args: { p_planting: Json }; Returns: string };
      add_sensor: {
        Args: {
          p_client_key: string;
          p_label: string;
          p_location_id: string;
          p_source: Database['public']['Enums']['sensor_source'];
          p_vendor_ref: string;
        };
        Returns: string;
      };
      add_space: { Args: { p_space: Json }; Returns: Json };
      advance_planting_stage: {
        Args: {
          p_on: string;
          p_planting: string;
          p_to: Database['public']['Enums']['stage_key'];
        };
        Returns: undefined;
      };
      archive_container: {
        Args: { p_container: string; p_on: string };
        Returns: undefined;
      };
      archive_garden_space: { Args: { p_space: string }; Returns: undefined };
      create_garden: { Args: { p_garden: Json }; Returns: Json };
      current_profile_id: { Args: never; Returns: string };
      end_planting: {
        Args: {
          p_ended_on?: string;
          p_last_clear_night?: string;
          p_on: string;
          p_planting: string;
          p_said?: boolean;
          p_status: Database['public']['Enums']['planting_status'];
        };
        Returns: undefined;
      };
      ensure_profile: {
        Args: {
          p_locale: string;
          p_provider: Database['public']['Enums']['auth_provider'];
          p_timezone: string;
        };
        Returns: string;
      };
      promote_candidate: {
        Args: {
          p_candidate: string;
          p_card_body: string;
          p_crop_version: number;
          p_diary_headline: string;
          p_diary_note: string;
          p_headline: string;
          p_instructions: string;
          p_success_criterion: string;
        };
        Returns: string;
      };
      purge_profile: { Args: { p_profile: string }; Returns: undefined };
      read_climate_cell: {
        Args: { p_cell_key: string };
        Returns: {
          cell_key: string;
          computed_at: string;
          derived_hardiness_zone: string | null;
          first_frost_doy_p10: number;
          first_frost_doy_p50: number;
          first_frost_doy_p90: number;
          growing_season_days: number;
          hardiness_zone: string;
          last_frost_doy_p10: number;
          last_frost_doy_p50: number;
          last_frost_doy_p90: number;
          latitude: number;
          longitude: number;
          mean_annual_extreme_min_c: number;
          soil_temp_10c_doy: number | null;
          source_note: string;
          warm_nights_doy: number | null;
          warm_soil_doy: number | null;
          warm_soil_never: boolean | null;
          zone_source: Database['public']['Enums']['zone_source'];
        }[];
        SetofOptions: {
          from: '*';
          to: 'climate_cells';
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      record_answer: { Args: { p_answer: Json }; Returns: boolean };
      record_notification: {
        Args: {
          p_channel: Database['public']['Enums']['notification_channel'];
          p_daily_cap: number;
          p_day_start: string;
          p_profile: string;
          p_summary: string;
          p_tasks: string[];
        };
        Returns: boolean;
      };
      record_rest_offer: {
        Args: { p_on: string; p_space: string };
        Returns: undefined;
      };
      record_rest_while_away: {
        Args: { p_on: string; p_space: string };
        Returns: undefined;
      };
      register_push_device: { Args: { p_token: string }; Returns: undefined };
      remove_planting: {
        Args: { p_on: string; p_planting: string };
        Returns: undefined;
      };
      remove_sensor: { Args: { p_sensor: string }; Returns: boolean };
      rename_sensor: {
        Args: { p_label: string; p_sensor: string };
        Returns: boolean;
      };
      resume_planting: { Args: { p_planting: string }; Returns: undefined };
      set_container_already_filled: {
        Args: { p_container: string; p_filled: boolean };
        Returns: undefined;
      };
      set_container_label: {
        Args: { p_container: string; p_label: string };
        Returns: undefined;
      };
      set_container_quantity: {
        Args: { p_container: string; p_quantity: number };
        Returns: undefined;
      };
      set_container_resting: {
        Args: { p_container: string; p_since: string };
        Returns: undefined;
      };
      set_container_size: {
        Args: {
          p_container: string;
          p_depth_band: Database['public']['Enums']['container_depth_band'];
          p_depth_cm: number;
          p_length_band: Database['public']['Enums']['container_length_band'];
          p_length_cm: number;
          p_volume_l: number;
          p_width_band: Database['public']['Enums']['container_length_band'];
          p_width_cm: number;
        };
        Returns: undefined;
      };
      set_container_type: {
        Args: { p_container: string; p_type: Database['public']['Enums']['container_type'] };
        Returns: undefined;
      };
      set_digest_preference: {
        Args: { p_enabled: boolean; p_hour: number };
        Returns: undefined;
      };
      set_ending_awaits_answer: {
        Args: { p_awaits: boolean; p_planting: string };
        Returns: undefined;
      };
      set_greenhouse_heating: {
        Args: {
          p_heating: Database['public']['Enums']['greenhouse_heating'];
          p_space: string;
        };
        Returns: undefined;
      };
      set_greenhouse_thermometer: {
        Args: {
          p_space: string;
          p_thermometer: Database['public']['Enums']['greenhouse_thermometer'];
        };
        Returns: undefined;
      };
      set_greenhouse_ventilation: {
        Args: {
          p_space: string;
          p_ventilation: Database['public']['Enums']['greenhouse_ventilation'];
        };
        Returns: undefined;
      };
      set_hardening_progress: {
        Args: {
          p_days: number;
          p_hours_shown?: number;
          p_on: string;
          p_planting: string;
          p_run_days?: number;
        };
        Returns: undefined;
      };
      set_job_done: {
        Args: { p_done_on: string; p_planting: string; p_template: string };
        Returns: undefined;
      };
      set_notification_preferences: {
        Args: { p_answers: Json; p_hour: number };
        Returns: undefined;
      };
      set_planting_container: {
        Args: { p_container: string; p_planting: string };
        Returns: undefined;
      };
      set_planting_empty_handed_pickings: {
        Args: { p_count: number; p_planting: string };
        Returns: undefined;
      };
      set_planting_quantity: {
        Args: { p_planting: string; p_quantity: number };
        Returns: undefined;
      };
      set_planting_raised_under_cover: {
        Args: { p_planting: string; p_raised: boolean };
        Returns: undefined;
      };
      set_planting_shade_up: {
        Args: { p_planting: string; p_until: string };
        Returns: undefined;
      };
      set_planting_sown: {
        Args: { p_on: string; p_planting: string };
        Returns: undefined;
      };
      set_planting_still_picking: {
        Args: { p_on: string; p_planting: string };
        Returns: undefined;
      };
      set_planting_unsown: {
        Args: {
          p_on: string;
          p_planting: string;
          p_stage: Database['public']['Enums']['stage_key'];
        };
        Returns: undefined;
      };
      set_planting_watered: {
        Args: { p_on: string; p_planting: string };
        Returns: undefined;
      };
      set_planting_watered_back: {
        Args: { p_on: string; p_planting: string };
        Returns: undefined;
      };
      set_space_grow_light: {
        Args: {
          p_grow_light: Database['public']['Enums']['grow_light'];
          p_space: string;
        };
        Returns: undefined;
      };
      set_space_name: {
        Args: { p_name: string; p_space: string };
        Returns: undefined;
      };
      set_space_place: {
        Args: { p_climate_cell: Json; p_place: Json; p_space: string };
        Returns: undefined;
      };
      set_space_purpose: {
        Args: {
          p_purpose: Database['public']['Enums']['space_purpose'];
          p_space: string;
        };
        Returns: undefined;
      };
      set_space_resting: {
        Args: { p_since: string; p_space: string };
        Returns: undefined;
      };
      set_space_sun: {
        Args: {
          p_hours: number;
          p_shade: Database['public']['Enums']['shade_level'];
          p_space: string;
        };
        Returns: undefined;
      };
      set_still_tending: {
        Args: { p_on: string; p_space: string };
        Returns: undefined;
      };
      set_supply_mark: {
        Args: {
          p_mark: Database['public']['Enums']['readiness_mark'];
          p_planting: string;
          p_supply: Database['public']['Enums']['supply_kind'];
        };
        Returns: undefined;
      };
      set_task_status: {
        Args: {
          p_actor: Database['public']['Enums']['status_actor'];
          p_detail: string;
          p_diary_headline?: string;
          p_diary_note?: string;
          p_effective: string;
          p_reason: Database['public']['Enums']['status_reason'];
          p_status: Database['public']['Enums']['task_status'];
          p_task: string;
        };
        Returns: boolean;
      };
      set_time_budget: {
        Args: { p_budget: Database['public']['Enums']['weekly_time_budget'] };
        Returns: undefined;
      };
      set_time_investment: {
        Args: {
          p_amount: number;
          p_period: Database['public']['Enums']['time_period'];
          p_unit: Database['public']['Enums']['time_unit'];
        };
        Returns: undefined;
      };
      set_unit_preferences: {
        Args: {
          p_length: Database['public']['Enums']['unit_system'];
          p_temperature: Database['public']['Enums']['temperature_unit'];
        };
        Returns: undefined;
      };
      task_window_state: {
        Args: {
          at_time: string;
          t: Database['public']['Tables']['tasks']['Row'];
        };
        Returns: string;
      };
      time_investment_for_band: {
        Args: { p_band: Database['public']['Enums']['weekly_time_budget'] };
        Returns: Record<string, unknown>;
      };
      trellis_approaching_window: { Args: never; Returns: string };
      trellis_name_ceiling: { Args: never; Returns: number };
      trellis_status_change: {
        Args: {
          p_actor: Database['public']['Enums']['status_actor'];
          p_from: Database['public']['Enums']['task_status'];
          p_to: Database['public']['Enums']['task_status'];
        };
        Returns: string;
      };
      trellis_task_window_state: {
        Args: {
          at_time: string;
          p_status: Database['public']['Enums']['task_status'];
          p_window_end: string;
          p_window_start: string;
        };
        Returns: string;
      };
      unend_planting: {
        Args: { p_planting: string; p_today: string };
        Returns: undefined;
      };
      unset_job_done: {
        Args: { p_planting: string; p_template: string };
        Returns: undefined;
      };
    };
    Enums: {
      agent_key_owner: 'platform' | 'user';
      auth_provider: 'google' | 'apple';
      capability_tier: 'full' | 'reduced';
      confidence: 'high' | 'medium' | 'low';
      conflict_resolution: 'higher_tier_won' | 'widened_range' | 'regional_override' | 'unresolved';
      container_depth_band:
        | 'under-10cm'
        | '10cm-20cm'
        | '20cm-30cm'
        | '30cm-60cm'
        | 'over-60cm'
        | 'under-4in'
        | '4in-8in'
        | '8in-12in'
        | '12in-24in'
        | 'over-24in';
      container_kind: 'container' | 'plot';
      container_length_band:
        | 'under-1m'
        | '1m-2m'
        | '2m-4m'
        | 'over-4m'
        | 'under-3ft'
        | '3ft-6ft'
        | '6ft-12ft'
        | 'over-12ft';
      container_material: 'terracotta' | 'plastic' | 'wood' | 'fabric' | 'metal';
      container_type: 'pot' | 'tub' | 'tray' | 'grow_bag' | 'ground' | 'raised_bed';
      correction_blast_radius:
        'cosmetic' | 'single_planting' | 'single_space' | 'zone_wide' | 'all_users';
      crop_category:
        | 'vegetable_leaf'
        | 'vegetable_root'
        | 'vegetable_fruit'
        | 'legume'
        | 'herb'
        | 'flowering_annual'
        | 'soft_fruit'
        | 'tree_fruit'
        | 'ornamental';
      crop_correction_status: 'reported' | 'triaged' | 'fixed' | 'declined';
      crop_family:
        | 'brassica'
        | 'solanaceae'
        | 'fabaceae'
        | 'apiaceae'
        | 'asteraceae'
        | 'amaranthaceae'
        | 'cucurbit'
        | 'allium'
        | 'lamiaceae'
        | 'poaceae'
        | 'rosaceae'
        | 'ericaceae'
        | 'other';
      daylength_sensitivity: 'day_neutral' | 'long_day' | 'short_day' | 'intermediate';
      days_to_maturity_basis:
        'sowing' | 'transplant' | 'last_frost' | 'bud_break' | 'planting_year';
      diary_entry_kind:
        | 'task_released'
        | 'task_completed'
        | 'task_cancelled'
        | 'task_expired'
        | 'stage_change'
        | 'weather_event'
        | 'engine_assumption'
        | 'crop_correction'
        | 'user_note';
      exposure: 'outdoor' | 'greenhouse' | 'indoor';
      flower_sex: 'perfect' | 'male' | 'female';
      frost_probability_resolution: 'multi_model' | 'ensemble' | 'observed';
      frost_tolerance: 'very_hardy' | 'hardy' | 'half_hardy' | 'tender' | 'very_tender';
      greenhouse_heating: 'none' | 'frost_free_heater' | 'thermostatic_heater';
      greenhouse_reading_kind:
        'air_temp_min' | 'air_temp_max' | 'air_temp_current' | 'relative_humidity';
      greenhouse_reading_source: 'user_reported' | 'sensor';
      greenhouse_shading: 'none' | 'shade_paint' | 'shade_cloth' | 'automatic';
      greenhouse_structure:
        | 'freestanding_glass'
        | 'freestanding_polycarbonate'
        | 'polytunnel'
        | 'lean_to'
        | 'cold_frame'
        | 'window_greenhouse';
      greenhouse_thermometer:
        'none' | 'min_max_thermometer' | 'digital_hygrometer' | 'connected_sensor';
      greenhouse_ventilation:
        'none' | 'manual_vents_only' | 'automatic_vent_openers' | 'powered_fan';
      grow_light: 'none' | 'supplemental' | 'primary';
      growing_medium: 'garden_soil' | 'raised_bed_mix' | 'soilless_potting_mix';
      growth_habit: 'indeterminate' | 'determinate';
      harvest_method:
        'single_cut' | 'cut_and_come_again' | 'successive_pick' | 'lift_whole' | 'dig';
      heat_relief: 'shade' | 'water_timing' | 'harvest_early';
      heat_stress_response: 'bolt' | 'flower_drop' | 'poor_fruit_set' | 'poor_pod_set';
      humidity_band: 'dry' | 'moderate' | 'humid' | 'avoid_high';
      indoor_viable: 'no' | 'yes' | 'yes_with_grow_light';
      late_sowing_habit:
        'counted_back_from_frost' | 'overwinters_from_autumn_sowing' | 'none' | 'not_curated';
      leaf_tone: 'leaf1' | 'leaf2' | 'leaf3' | 'leaf4';
      lifecycle:
        | 'annual'
        | 'biennial'
        | 'tender_perennial'
        | 'herbaceous_perennial'
        | 'woody_perennial'
        | 'bulb';
      location_source: 'gps' | 'manual';
      notification_channel: 'digest.quiet' | 'digest.active' | 'frost.interrupt';
      notification_kind: 'daily_message' | 'frost_warning';
      pinch_style: 'side_shoot' | 'growing_tip';
      plant_archetype:
        | 'rosette'
        | 'root'
        | 'fruiting'
        | 'vine'
        | 'herb'
        | 'allium'
        | 'brassica'
        | 'flower'
        | 'micro'
        | 'tuber'
        | 'tree';
      planting_source: 'seed' | 'seedling';
      planting_status:
        'planned' | 'active' | 'harvested' | 'failed' | 'removed' | 'overwintering' | 'dormant';
      problem_kind: 'pest' | 'disease' | 'disorder';
      problem_severity: 'low' | 'moderate' | 'high';
      propagation_method:
        | 'direct_sow'
        | 'sow_indoor_transplant'
        | 'seedling_purchase'
        | 'division'
        | 'cutting'
        | 'tuber'
        | 'set'
        | 'bulb'
        | 'crown'
        | 'bare_root'
        | 'runner'
        | 'grafted';
      readiness_mark: 'have_it' | 'need_it' | 'not_said';
      region_scope: 'country' | 'admin1' | 'hardiness_zone' | 'climate_cell';
      sensor_quantity:
        | 'rain_mm'
        | 'air_temp_min_c'
        | 'air_temp_max_c'
        | 'soil_moisture_pct'
        | 'soil_temp_c'
        | 'relative_humidity';
      sensor_source: 'ecowitt' | 'ambient_weather' | 'web_push';
      shade_level: 'none' | 'light' | 'partial' | 'heavy';
      space_placement:
        | 'balcony'
        | 'backyard'
        | 'front_yard'
        | 'rooftop'
        | 'patio'
        | 'windowsill'
        | 'room'
        | 'greenhouse_interior';
      space_purpose: 'food' | 'flowers' | 'both' | 'trying_it';
      stage_action:
        | 'water'
        | 'feed'
        | 'thin'
        | 'pot_on'
        | 'harden_off'
        | 'transplant'
        | 'support'
        | 'prune'
        | 'pinch'
        | 'pollinate'
        | 'harvest'
        | 'protect'
        | 'vent'
        | 'observe'
        | 'mulch'
        | 'divide';
      stage_entry_condition_kind:
        | 'task_completed'
        | 'user_observation'
        | 'elapsed_days'
        | 'date_relative_to_frost'
        | 'soil_temp_reached'
        | 'photoperiod_reached';
      stage_key:
        | 'sown'
        | 'germinated'
        | 'seedling'
        | 'vegetative'
        | 'flowering'
        | 'fruiting'
        | 'harvest'
        | 'senescence'
        | 'establishment'
        | 'dormant'
        | 'bud_break';
      status_actor: 'user' | 'engine' | 'agent' | 'curator' | 'system';
      status_reason:
        | 'user_completed'
        | 'user_declined'
        | 'rain_satisfied'
        | 'hard_freeze_in_window'
        | 'frost_risk_cleared'
        | 'precondition_false'
        | 'window_elapsed_no_response'
        | 'superseded_by_new_task'
        | 'crop_record_corrected'
        | 'agent_vetoed'
        | 'planting_removed'
        | 'space_archived'
        | 'space_rested'
        | 'account_purged';
      succession_habit: 'interval' | 'single_sowing';
      sun_requirement: 'full_sun' | 'partial_sun' | 'partial_shade' | 'full_shade';
      supply_kind: 'seed' | 'plant' | 'growing_medium' | 'support' | 'container';
      support_required: 'none' | 'stake' | 'cane' | 'cage' | 'trellis' | 'netting' | 'wires';
      task_candidate_status: 'proposed' | 'rejected' | 'validated' | 'approved' | 'vetoed';
      task_status: 'pending' | 'released' | 'completed' | 'cancelled' | 'expired';
      temperature_source: 'multi_model_median' | 'aggregate' | 'reanalysis';
      temperature_unit: 'celsius' | 'fahrenheit';
      time_period: 'day' | 'week' | 'every_two_weeks' | 'month' | 'year';
      time_unit: 'minute' | 'hour';
      unit_system: 'metric' | 'imperial';
      water_need: 'low' | 'moderate' | 'high';
      weather_observation_source: 'grid' | 'user_confirmed';
      weekly_time_budget: 'ten_minutes' | 'thirty_minutes' | 'one_hour' | 'two_hours' | 'hour_plus';
      zone_source: 'usda_phzm' | 'nrcan' | 'derived';
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      agent_key_owner: ['platform', 'user'],
      auth_provider: ['google', 'apple'],
      capability_tier: ['full', 'reduced'],
      confidence: ['high', 'medium', 'low'],
      conflict_resolution: ['higher_tier_won', 'widened_range', 'regional_override', 'unresolved'],
      container_depth_band: [
        'under-10cm',
        '10cm-20cm',
        '20cm-30cm',
        '30cm-60cm',
        'over-60cm',
        'under-4in',
        '4in-8in',
        '8in-12in',
        '12in-24in',
        'over-24in',
      ],
      container_kind: ['container', 'plot'],
      container_length_band: [
        'under-1m',
        '1m-2m',
        '2m-4m',
        'over-4m',
        'under-3ft',
        '3ft-6ft',
        '6ft-12ft',
        'over-12ft',
      ],
      container_material: ['terracotta', 'plastic', 'wood', 'fabric', 'metal'],
      container_type: ['pot', 'tub', 'tray', 'grow_bag', 'ground', 'raised_bed'],
      correction_blast_radius: [
        'cosmetic',
        'single_planting',
        'single_space',
        'zone_wide',
        'all_users',
      ],
      crop_category: [
        'vegetable_leaf',
        'vegetable_root',
        'vegetable_fruit',
        'legume',
        'herb',
        'flowering_annual',
        'soft_fruit',
        'tree_fruit',
        'ornamental',
      ],
      crop_correction_status: ['reported', 'triaged', 'fixed', 'declined'],
      crop_family: [
        'brassica',
        'solanaceae',
        'fabaceae',
        'apiaceae',
        'asteraceae',
        'amaranthaceae',
        'cucurbit',
        'allium',
        'lamiaceae',
        'poaceae',
        'rosaceae',
        'ericaceae',
        'other',
      ],
      daylength_sensitivity: ['day_neutral', 'long_day', 'short_day', 'intermediate'],
      days_to_maturity_basis: ['sowing', 'transplant', 'last_frost', 'bud_break', 'planting_year'],
      diary_entry_kind: [
        'task_released',
        'task_completed',
        'task_cancelled',
        'task_expired',
        'stage_change',
        'weather_event',
        'engine_assumption',
        'crop_correction',
        'user_note',
      ],
      exposure: ['outdoor', 'greenhouse', 'indoor'],
      flower_sex: ['perfect', 'male', 'female'],
      frost_probability_resolution: ['multi_model', 'ensemble', 'observed'],
      frost_tolerance: ['very_hardy', 'hardy', 'half_hardy', 'tender', 'very_tender'],
      greenhouse_heating: ['none', 'frost_free_heater', 'thermostatic_heater'],
      greenhouse_reading_kind: [
        'air_temp_min',
        'air_temp_max',
        'air_temp_current',
        'relative_humidity',
      ],
      greenhouse_reading_source: ['user_reported', 'sensor'],
      greenhouse_shading: ['none', 'shade_paint', 'shade_cloth', 'automatic'],
      greenhouse_structure: [
        'freestanding_glass',
        'freestanding_polycarbonate',
        'polytunnel',
        'lean_to',
        'cold_frame',
        'window_greenhouse',
      ],
      greenhouse_thermometer: [
        'none',
        'min_max_thermometer',
        'digital_hygrometer',
        'connected_sensor',
      ],
      greenhouse_ventilation: [
        'none',
        'manual_vents_only',
        'automatic_vent_openers',
        'powered_fan',
      ],
      grow_light: ['none', 'supplemental', 'primary'],
      growing_medium: ['garden_soil', 'raised_bed_mix', 'soilless_potting_mix'],
      growth_habit: ['indeterminate', 'determinate'],
      harvest_method: ['single_cut', 'cut_and_come_again', 'successive_pick', 'lift_whole', 'dig'],
      heat_relief: ['shade', 'water_timing', 'harvest_early'],
      heat_stress_response: ['bolt', 'flower_drop', 'poor_fruit_set', 'poor_pod_set'],
      humidity_band: ['dry', 'moderate', 'humid', 'avoid_high'],
      indoor_viable: ['no', 'yes', 'yes_with_grow_light'],
      late_sowing_habit: [
        'counted_back_from_frost',
        'overwinters_from_autumn_sowing',
        'none',
        'not_curated',
      ],
      leaf_tone: ['leaf1', 'leaf2', 'leaf3', 'leaf4'],
      lifecycle: [
        'annual',
        'biennial',
        'tender_perennial',
        'herbaceous_perennial',
        'woody_perennial',
        'bulb',
      ],
      location_source: ['gps', 'manual'],
      notification_channel: ['digest.quiet', 'digest.active', 'frost.interrupt'],
      notification_kind: ['daily_message', 'frost_warning'],
      pinch_style: ['side_shoot', 'growing_tip'],
      plant_archetype: [
        'rosette',
        'root',
        'fruiting',
        'vine',
        'herb',
        'allium',
        'brassica',
        'flower',
        'micro',
        'tuber',
        'tree',
      ],
      planting_source: ['seed', 'seedling'],
      planting_status: [
        'planned',
        'active',
        'harvested',
        'failed',
        'removed',
        'overwintering',
        'dormant',
      ],
      problem_kind: ['pest', 'disease', 'disorder'],
      problem_severity: ['low', 'moderate', 'high'],
      propagation_method: [
        'direct_sow',
        'sow_indoor_transplant',
        'seedling_purchase',
        'division',
        'cutting',
        'tuber',
        'set',
        'bulb',
        'crown',
        'bare_root',
        'runner',
        'grafted',
      ],
      readiness_mark: ['have_it', 'need_it', 'not_said'],
      region_scope: ['country', 'admin1', 'hardiness_zone', 'climate_cell'],
      sensor_quantity: [
        'rain_mm',
        'air_temp_min_c',
        'air_temp_max_c',
        'soil_moisture_pct',
        'soil_temp_c',
        'relative_humidity',
      ],
      sensor_source: ['ecowitt', 'ambient_weather', 'web_push'],
      shade_level: ['none', 'light', 'partial', 'heavy'],
      space_placement: [
        'balcony',
        'backyard',
        'front_yard',
        'rooftop',
        'patio',
        'windowsill',
        'room',
        'greenhouse_interior',
      ],
      space_purpose: ['food', 'flowers', 'both', 'trying_it'],
      stage_action: [
        'water',
        'feed',
        'thin',
        'pot_on',
        'harden_off',
        'transplant',
        'support',
        'prune',
        'pinch',
        'pollinate',
        'harvest',
        'protect',
        'vent',
        'observe',
        'mulch',
        'divide',
      ],
      stage_entry_condition_kind: [
        'task_completed',
        'user_observation',
        'elapsed_days',
        'date_relative_to_frost',
        'soil_temp_reached',
        'photoperiod_reached',
      ],
      stage_key: [
        'sown',
        'germinated',
        'seedling',
        'vegetative',
        'flowering',
        'fruiting',
        'harvest',
        'senescence',
        'establishment',
        'dormant',
        'bud_break',
      ],
      status_actor: ['user', 'engine', 'agent', 'curator', 'system'],
      status_reason: [
        'user_completed',
        'user_declined',
        'rain_satisfied',
        'hard_freeze_in_window',
        'frost_risk_cleared',
        'precondition_false',
        'window_elapsed_no_response',
        'superseded_by_new_task',
        'crop_record_corrected',
        'agent_vetoed',
        'planting_removed',
        'space_archived',
        'space_rested',
        'account_purged',
      ],
      succession_habit: ['interval', 'single_sowing'],
      sun_requirement: ['full_sun', 'partial_sun', 'partial_shade', 'full_shade'],
      supply_kind: ['seed', 'plant', 'growing_medium', 'support', 'container'],
      support_required: ['none', 'stake', 'cane', 'cage', 'trellis', 'netting', 'wires'],
      task_candidate_status: ['proposed', 'rejected', 'validated', 'approved', 'vetoed'],
      task_status: ['pending', 'released', 'completed', 'cancelled', 'expired'],
      temperature_source: ['multi_model_median', 'aggregate', 'reanalysis'],
      temperature_unit: ['celsius', 'fahrenheit'],
      time_period: ['day', 'week', 'every_two_weeks', 'month', 'year'],
      time_unit: ['minute', 'hour'],
      unit_system: ['metric', 'imperial'],
      water_need: ['low', 'moderate', 'high'],
      weather_observation_source: ['grid', 'user_confirmed'],
      weekly_time_budget: ['ten_minutes', 'thirty_minutes', 'one_hour', 'two_hours', 'hour_plus'],
      zone_source: ['usda_phzm', 'nrcan', 'derived'],
    },
  },
} as const;
