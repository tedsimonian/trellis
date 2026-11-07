import { provenanceGroupsOf, type CropRecord, type ProvenanceGroup } from '../schema.js';

export function citedGroups(record: CropRecord): readonly ProvenanceGroup[] {
  return provenanceGroupsOf(record).map(({ group }) => group);
}
