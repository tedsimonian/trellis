export interface FeatureNode {
  readonly id: string;
  readonly proofs: readonly string[] | null;
  readonly markedUnproven: boolean;
}

export interface FeatureMap {
  readonly nodes: readonly FeatureNode[];
  readonly screens: ReadonlyMap<string, string>;
}

export const FEATURE_MAP_PATH = 'FEATURE-MAP.md';

const CHART = /```mermaid\n([\s\S]*?)\n```/;

const LABELLED_NODE = /^\s*(\w+)\["([^"]*)"\](:::unproven)?/gm;

const CLICK = /^\s*click\s+(\w+)\s+"([^"]+)"/gm;

const PROVEN = '✓ ';

const UNPROVEN = '✗ unproven';

const LINE_BREAK = '<br/>';

/** Reads a box's proofs from its label, one per line that starts with ✓: an empty list for a ✗ unproven line, or null when no line says either. */
function proofsIn(label: string): readonly string[] | null {
  const lines = label.split(LINE_BREAK);
  const proofs = lines
    .filter((line) => line.startsWith(PROVEN))
    .map((line) => line.slice(PROVEN.length));
  if (proofs.length > 0) return proofs;
  return lines.includes(UNPROVEN) ? [] : null;
}

/** Reads the one Mermaid flowchart in the feature map: each labelled box with its proofs, and the screen file each `click` line names. */
export function parsedMap(document: string): FeatureMap {
  const chart = CHART.exec(document)?.[1];
  if (chart === undefined) throw new Error(`${FEATURE_MAP_PATH} has no mermaid chart.`);
  const nodes = [...chart.matchAll(LABELLED_NODE)].map(([, id = '', label = '', marked]) => ({
    id,
    proofs: proofsIn(label),
    markedUnproven: marked !== undefined,
  }));
  const screens = new Map(
    [...chart.matchAll(CLICK)].map(([, id = '', file = '']) => [file, id] as const),
  );
  return { nodes, screens };
}
