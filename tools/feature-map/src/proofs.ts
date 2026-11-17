export interface ProofSources {
  readonly tracked: readonly string[];
  readonly scripts: ReadonlySet<string>;
  readonly read: (file: string) => Promise<string>;
}

const SCRIPT_PREFIX = 'pnpm ';

const STEP_SEPARATOR = ' › ';

const SKILLS_FOLDER = '.claude/skills';

const FEATURES_FOLDER = 'features';

const MARKDOWN = '.md';

/** Finds the one file whose path ends with what a proof names, so a proof can name a test by its file name alone. */
function fileNamed(name: string, tracked: readonly string[]): string {
  const matches = tracked.filter((file) => file === name || file.endsWith(`/${name}`));
  const [only] = matches;
  if (only === undefined) throw new Error(`${name} does not exist.`);
  if (matches.length > 1)
    throw new Error(`${name} names ${String(matches.length)} files. Give more of its path.`);
  return only;
}

/** Checks a skill step, written `skill › feature › Step`, against the bold `**Step.**` that opens it in that skill's feature file. */
async function stepFault(proof: string, sources: ProofSources): Promise<string | null> {
  const [skill = '', feature = '', step = ''] = proof.split(STEP_SEPARATOR);
  const file = `${SKILLS_FOLDER}/${skill}/${FEATURES_FOLDER}/${feature}${MARKDOWN}`;
  if (!sources.tracked.includes(file)) return `${file} does not exist.`;
  const text = await sources.read(file);
  return text.includes(`**${step}.**`) ? null : `${file} has no step **${step}.**`;
}

function scriptFault(proof: string, sources: ProofSources): string | null {
  const script = proof.slice(SCRIPT_PREFIX.length);
  return sources.scripts.has(script) ? null : `package.json has no script ${script}.`;
}

async function faultOf(proof: string, sources: ProofSources): Promise<string | null> {
  if (proof.startsWith(SCRIPT_PREFIX)) return scriptFault(proof, sources);
  if (proof.includes(STEP_SEPARATOR)) return stepFault(proof, sources);
  fileNamed(proof, sources.tracked);
  return null;
}

/** Returns what is wrong with one proof, or null when it names a script, a skill step or a file that exists. */
export async function proofFault(proof: string, sources: ProofSources): Promise<string | null> {
  try {
    return await faultOf(proof, sources);
  } catch (error: unknown) {
    return error instanceof Error ? error.message : String(error);
  }
}
