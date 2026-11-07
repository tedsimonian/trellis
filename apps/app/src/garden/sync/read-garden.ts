import {
  STORED_CELL_COLUMNS,
  STORED_GREENHOUSE_COLUMNS,
  STORED_SPACE_COLUMNS,
} from '@trellis/db/garden-read';

import { forecastFor } from '../../season/season-for';
import { supabase } from '../../backend/supabase';

import type { GardenReadSteps, ReadAnswer } from './restore';

// Row level security with no policy assumes a default deny, so rows are silently suppressed and a
// read comes back empty, not failed. https://www.postgresql.org/docs/current/sql-createpolicy.html

const READ_TIMEOUT_MS = 10_000;

const PROFILE_COLUMNS = 'time_investment_amount,time_investment_unit,time_investment_period';

async function readSpaces(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('garden_spaces')
    .select(STORED_SPACE_COLUMNS)
    .is('archived_at', null)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

async function readGreenhouses(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('greenhouse_profiles')
    .select(STORED_GREENHOUSE_COLUMNS)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

async function readProfile(): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

async function readCell(cellKey: string): Promise<ReadAnswer> {
  const { data, error, status } = await supabase
    .from('climate_cells')
    .select(STORED_CELL_COLUMNS)
    .eq('cell_key', cellKey)
    .abortSignal(AbortSignal.timeout(READ_TIMEOUT_MS));
  return { data, error, status };
}

export const gardenReadSteps: GardenReadSteps = {
  readSpaces,
  readGreenhouses,
  readProfile,
  readCell,
  readForecast: forecastFor,
};
