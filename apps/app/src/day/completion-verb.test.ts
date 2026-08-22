import path from 'node:path';

import { TASK_FAMILY_VALUES, type TaskFamily } from '@trellis/domain';
import { COMPLETION_WORDS_BY_FAMILY, TEMPLATES, familyOf } from '@trellis/task-engine';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

import { jobPrimaryLabel, whichDayQuestion } from './copy';

/**
 * The gate that makes a job type impossible to add without its own verb.
 *
 * The captain settled on 2026-08-10 that every kind of job gets a past-tense
 * verb and that a new kind cannot ship without one. The second half is the part
 * that needs a mechanism: a verb the copy could fall back on is a verb a later
 * job type would quietly never get, and the flat "Which day did you do it?" the
 * app used to ask would be back with nothing failing.
 *
 * So the mechanism is the compiler. `COMPLETION_WORDS_BY_FAMILY` is a
 * `Record<TaskFamily, CompletionWords>`, which is exhaustive by construction,
 * and a family added to `data/enums/task_family.yaml` without an entry stops
 * the build. Both forms of the phrase live on that one entry, so the same gate
 * covers the question a late job is asked and the claim the task detail view's
 * primary makes; neither can be added without the other.
 *
 * This suite compiles probes through the app's real TypeScript configuration
 * rather than asserting that the record looks exhaustive, which is the same
 * shape as `import-bans.test.ts` and for the same reason: a gate nobody has
 * seen refuse anything is a gate nobody knows still works.
 */

/** The app's own configuration, which is two levels above this file. */
const APP_ROOT = path.join(import.meta.dirname, '..', '..');

/** Where a probe pretends to sit, so it compiles under the app's own configuration. */
const PROBE_FILE = path.join(import.meta.dirname, 'completion-verb-probe.ts');

/** A job type that does not exist, which is what "a new one" means here. */
const NEW_FAMILY = 'compost.turn';

/** The two words a new job type has to declare, as the probe writes them. */
const NEW_WORDS = "{ asked: 'turn it', claimed: 'turned it' }";

/**
 * The probe, with or without words for the job type it invents.
 *
 * Both halves declare the same widened union, so the only difference between a
 * probe that compiles and one that does not is whether the new job type carries
 * its own words. That is the whole claim under test.
 *
 * @param words - The words for the new job type, or null to leave it out.
 * @returns The probe's source.
 */
function probeSource(words: string | null): string {
  const entry = words === null ? '' : `, '${NEW_FAMILY}': ${words}`;
  return [
    "import type { TaskFamily } from '@trellis/domain';",
    "import { COMPLETION_WORDS_BY_FAMILY, type CompletionWords } from '@trellis/task-engine';",
    `type Widened = TaskFamily | '${NEW_FAMILY}';`,
    `export const words: Readonly<Record<Widened, CompletionWords>> = { ...COMPLETION_WORDS_BY_FAMILY${entry} };`,
    '',
  ].join('\n');
}

/** The app's compiler options, read from the configuration the build uses. */
function appCompilerOptions(): ts.CompilerOptions {
  const configPath = path.join(APP_ROOT, 'tsconfig.json');
  const read = ts.readConfigFile(configPath, (file) => ts.sys.readFile(file));
  const parsed = ts.parseJsonConfigFileContent(
    read.config,
    ts.sys,
    APP_ROOT,
    undefined,
    configPath,
  );
  return { ...parsed.options, noEmit: true };
}

/**
 * Type-checks one probe and reports what the compiler refused.
 *
 * The probe is served from memory at a path inside `src/day`, so the workspace
 * import resolves to the real module rather than to a stand-in for it.
 *
 * @param source - The probe's source.
 * @returns Every diagnostic the compiler raised in the probe, as flat messages.
 */
function refusals(source: string): readonly string[] {
  const options = appCompilerOptions();
  const host = ts.createCompilerHost(options, true);
  const readFile = host.readFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const getSourceFile = host.getSourceFile.bind(host);

  host.fileExists = (fileName) => fileName === PROBE_FILE || fileExists(fileName);
  host.readFile = (fileName) => (fileName === PROBE_FILE ? source : readFile(fileName));
  host.getSourceFile = (fileName, languageVersion, onError, shouldCreate) =>
    fileName === PROBE_FILE
      ? ts.createSourceFile(fileName, source, languageVersion, true)
      : getSourceFile(fileName, languageVersion, onError, shouldCreate);

  const program = ts.createProgram([PROBE_FILE], options, host);
  const probe = program.getSourceFile(PROBE_FILE);
  return program
    .getSemanticDiagnostics(probe)
    .map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '));
}

describe('the verb every job type carries', () => {
  it('covers every job type the engine can emit', () => {
    const missing = TASK_FAMILY_VALUES.filter((family) => {
      const words = COMPLETION_WORDS_BY_FAMILY[family];
      return words.asked.trim() === '' || words.claimed.trim() === '';
    });

    expect(missing).toStrictEqual([]);
  });

  it('names the work rather than the tap, in the words the design system uses', () => {
    // The scenario the design system draws, verbatim, and four more families
    // whose verbs come from their own templates in the task catalogue.
    expect(whichDayQuestion('pot_on')).toBe('Which day did you pot it on?');
    expect(whichDayQuestion('transplant')).toBe('Which day did you plant it out?');
    expect(whichDayQuestion('water.outdoor')).toBe('Which day did you water it?');
    expect(whichDayQuestion('frost.protect')).toBe('Which day did you cover it?');
    expect(whichDayQuestion('harvest')).toBe('Which day did you pick it?');
  });

  it('claims the same work on the task detail view, in the perfect', () => {
    // The specimen `timeline-task-detail.html` draws, verbatim, and four more
    // families whose claims come from the same entries the questions above do.
    expect(jobPrimaryLabel('sow.direct')).toBe('I have sown them');
    expect(jobPrimaryLabel('pot_on')).toBe('I have potted it on');
    expect(jobPrimaryLabel('transplant')).toBe('I have planted it out');
    expect(jobPrimaryLabel('water.outdoor')).toBe('I have watered it');
    expect(jobPrimaryLabel('harvest')).toBe('I have picked it');
  });

  it('reaches every job the catalogue can actually write', () => {
    // The whole path a released task takes to its verb: the template it was
    // written from, the family that template belongs to, and the verb for it.
    // The record above covers families that have no template yet; this covers
    // the ones that do, which is what a gardener can be looking at today.
    const asked = TEMPLATES.map((template) => whichDayQuestion(familyOf(template.id)));

    expect(asked.every((question) => question.length > 0)).toBe(true);
  });

  it('asks a question of every job type and never falls back to a flat one', () => {
    const asked = TASK_FAMILY_VALUES.map((family: TaskFamily) => whichDayQuestion(family));

    expect(asked).not.toContain('Which day did you do it?');
    expect(asked.every((question) => question.startsWith('Which day did you '))).toBe(true);
  });
});

describe('adding a job type without its words', () => {
  it('does not compile', () => {
    const messages = refusals(probeSource(null));

    expect(messages).not.toStrictEqual([]);
    expect(messages.join(' ')).toContain(NEW_FAMILY);
  });

  it('compiles once the new job type is given both', () => {
    // The control. Without it the failure above would also pass on a probe that
    // was broken for some entirely different reason.
    expect(refusals(probeSource(NEW_WORDS))).toStrictEqual([]);
  });
});
