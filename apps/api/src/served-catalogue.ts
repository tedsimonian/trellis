import { loadCatalogue, type PlantRecord } from '@trellis/catalogue';

/**
 * Reads the whole catalogue from the repository. Refuses a record that does not validate, and an
 * empty catalogue, because setup cannot be finished without a plant to choose.
 */
export async function readServedCatalogue(): Promise<readonly PlantRecord[]> {
  const { records, failures } = await loadCatalogue();
  if (failures.length > 0) {
    throw new Error(failures.map(({ file, problem }) => `${file}: ${problem}`).join('\n'));
  }
  if (records.length === 0) throw new Error('The catalogue holds no plants.');
  return records;
}
