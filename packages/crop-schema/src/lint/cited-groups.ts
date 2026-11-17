import { provenanceGroupsOf, type CropRecord, type ProvenanceGroup } from '../schema.js';

export function citedGroups(crop: CropRecord): readonly ProvenanceGroup[] {
  return provenanceGroupsOf(crop).map(({ group }) => group);
}
