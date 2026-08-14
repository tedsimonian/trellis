import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { describe, expect, it } from 'vitest';
import { parseAllDocuments } from 'yaml';

import { whatCannotBeDriven } from './app-device.js';
import { THEMES } from './device.js';
import { appIdIn, drivable, flowFor, literal, unreachableReason } from './flow.js';
import { APP_SURFACES, type AppSurface } from './surfaces.js';

/**
 * The script that drives a real phone, checked without one.
 *
 * Everything here runs in the pure suite, because `flow.ts` takes a surface and
 * hands back text. That is the whole point of the split: a route that could
 * only be checked with a handset in the room would be a route nobody checked,
 * and this is the half that can be held every time the suite runs.
 *
 * What it cannot prove is at the foot of the file, in one test that needs
 * Maestro on the machine and is skipped where there is none.
 */

/** The package a generated flow launches, which is not what these tests are about. */
const ANY_APP_ID = 'com.example.app';

/** Every surface the driven route can reach, which is what most of this file is over. */
const DRIVABLE = drivable(APP_SURFACES);

/**
 * One surface by name, refused loudly when the catalogue no longer has it.
 *
 * A test that quietly asserted nothing about a renamed surface would be worse
 * than one that failed, because the route would still be untested and the suite
 * would still be green.
 *
 * @param name - The surface's name.
 * @returns The surface.
 */
function surface(name: string): AppSurface {
  const found = APP_SURFACES.find((candidate) => candidate.name === name);
  if (found === undefined) throw new Error(`No surface called ${name}.`);
  return found;
}

/**
 * Every Maestro command a generated flow is allowed to use.
 *
 * Written out rather than inferred, so that a typo in a command name fails the
 * suite on a machine with no Maestro on it. Maestro's own `check-syntax` is
 * what would otherwise catch it, and that needs a JVM this repository's
 * continuous integration does not have.
 */
const COMMANDS = new Set([
  'stopApp',
  'launchApp',
  'extendedWaitUntil',
  'runFlow',
  'repeat',
  'tapOn',
  'assertVisible',
  'assertNotVisible',
  'waitForAnimationToEnd',
  'scrollUntilVisible',
]);

/**
 * Every command in a flow, including the ones nested inside a condition.
 *
 * A flow is a list, and each item of it is either a bare command name or a map
 * of one command to its options. Only the `commands` of a `runFlow` or a
 * `repeat` are recursed into: a `when` holds selectors rather than commands,
 * and reading its keys as commands is how the first draft of this read
 * `notVisible` as a command Maestro does not have.
 *
 * @param list - A parsed flow's command list, or a nested one.
 * @returns The command names, in the order they are written.
 */
function commandsIn(list: unknown): readonly string[] {
  if (!Array.isArray(list)) return [];
  return list.flatMap((item) => {
    if (typeof item === 'string') return [item];
    if (typeof item !== 'object' || item === null) return [];
    const [named] = Object.entries(item as Record<string, unknown>);
    if (named === undefined) return [];
    const [key, value] = named;
    return [key, ...commandsIn((value as { commands?: unknown } | null)?.commands)];
  });
}

/**
 * One of a surface's step sections, by the control it presses.
 *
 * @param flow - The generated text.
 * @param step - The accessible name the catalogue gave.
 * @returns The block that presses it.
 */
function sectionPressing(flow: string, step: string): string {
  const found = stepSections(flow).find((section) => section.name === step);
  if (found === undefined) throw new Error(`No step presses ${step}.`);
  return found.body;
}

/**
 * The two documents a flow file holds, refusing a duplicate key.
 *
 * The duplicate is the point. A `when:` block carrying two `notVisible` keys
 * parses without complaint and silently keeps only the last, which is how the
 * first draft of the three readings was wrong, so the parse is asked to be
 * strict about exactly that.
 *
 * @param flow - The generated text.
 * @returns The configuration document and the command list.
 */
function documents(flow: string): { config: unknown; commands: unknown } {
  const parsed = parseAllDocuments(flow, { uniqueKeys: true });
  for (const document of parsed) {
    expect(document.errors.map((error) => error.message)).toStrictEqual([]);
    expect(document.warnings.map((warning) => warning.message)).toStrictEqual([]);
  }
  expect(parsed).toHaveLength(2);
  return { config: parsed[0]?.toJS(), commands: parsed[1]?.toJS() };
}

/**
 * The part of a flow that presses one of the surface's own steps.
 *
 * The generator heads each one with a comment naming the step, which is what a
 * person reads when a capture stops part way through, so the sections are found
 * by those comments rather than by counting presses.
 *
 * @param flow - The generated text.
 * @returns Each step's name and the block that presses it, in order.
 */
function stepSections(flow: string): readonly { name: string; body: string }[] {
  const parts = flow.split(/^# Step \d+ of \d+: (.*)$/mu);
  const sections: { name: string; body: string }[] = [];
  for (let index = 1; index < parts.length; index += 2) {
    sections.push({ name: parts[index] ?? '', body: parts[index + 1] ?? '' });
  }
  return sections;
}

describe('what a phone can be driven to', () => {
  it('reaches every surface that needs no stand-in', () => {
    expect(DRIVABLE.map((each) => each.name)).toContain('tasks');
    expect(DRIVABLE.map((each) => each.name)).toContain('task-detail-expanded');
    expect(DRIVABLE.map((each) => each.name)).toContain('garden-foot');
  });

  it.each([
    ['signin', 'sign the gardener out'],
    ['onboarding-live', 'localStorage'],
    ['season-sheet-garden', 'fixture garden'],
    ['account-working', 'google-auth.harness.ts'],
    ['daily-message', 'message-entry.harness.ts'],
    ['diary-loading', 'use-diary.harness.ts'],
    ['diary-filed', "gardener's own jobs"],
  ])('refuses %s, and says why', (name, because) => {
    expect(unreachableReason(surface(name))).toContain(because);
  });

  it('refuses to write a flow for a surface it cannot reach', () => {
    expect(() => flowFor(surface('onboarding-live'), 'light', ANY_APP_ID)).toThrow(
      /^onboarding-live cannot be driven on a phone, because /u,
    );
  });

  it('tells a run what it cannot have before the phone is touched, in one message', () => {
    const said = whatCannotBeDriven([
      surface('tasks'),
      surface('signin'),
      surface('diary-loading'),
    ]);
    expect(said).toContain('2 of the surfaces asked for');
    expect(said).toContain('  signin:');
    expect(said).toContain('  diary-loading:');
    expect(said).not.toContain('  tasks:');
  });

  it('says nothing about a run that named only what it can reach', () => {
    expect(whatCannotBeDriven([surface('tasks'), surface('place')])).toBeNull();
  });
});

describe('a generated flow', () => {
  it.each(DRIVABLE.flatMap((each) => THEMES.map((theme) => [each.name, theme] as const)))(
    '%s.%s is well formed YAML with no key written twice',
    (name, theme) => {
      const { config, commands } = documents(flowFor(surface(name), theme, ANY_APP_ID));
      expect(config).toStrictEqual({ appId: ANY_APP_ID });
      expect(Array.isArray(commands)).toBe(true);
    },
  );

  it.each(DRIVABLE.map((each) => [each.name] as const))(
    '%s uses only commands Maestro has',
    (name) => {
      const { commands } = documents(flowFor(surface(name), 'dark', ANY_APP_ID));
      const named = commandsIn(commands);
      expect(named.filter((command) => !COMMANDS.has(command))).toStrictEqual([]);
      expect(named.length).toBeGreaterThan(0);
    },
  );

  it('opens cold, so a screen the last run left up cannot be photographed as this one', () => {
    const flow = flowFor(surface('tasks'), 'light', ANY_APP_ID);
    expect(commandsIn(documents(flow).commands).slice(0, 2)).toStrictEqual([
      'stopApp',
      'launchApp',
    ]);
  });

  it('never clears the app, because that would take the gardener their own season', () => {
    for (const each of DRIVABLE) {
      // The command and not the text: the flow says in a comment why it does
      // not clear the state, so the word is in the file on purpose. `launchApp`
      // parsing to a bare string is what proves it was written with no options.
      const commands = documents(flowFor(each, 'light', ANY_APP_ID)).commands as unknown[];
      expect(commands).toContain('launchApp');
      expect(JSON.stringify(commands)).not.toContain('clearState');
    }
  });

  it.each(DRIVABLE.map((each) => [each.name, each.steps] as const))(
    '%s presses the same controls the web route presses, in the same order',
    (name, steps) => {
      const sections = stepSections(flowFor(surface(name), 'light', ANY_APP_ID));
      expect(sections.map((section) => section.name)).toStrictEqual([...steps]);
    },
  );

  it('reads a step three ways, narrowest first, the way the web route reads it', () => {
    const section = sectionPressing(flowFor(surface('place'), 'light', ANY_APP_ID), 'Zone');
    // The same three readings `controls.ts` uses: the whole name, the name from
    // its beginning, and the name anywhere in a longer one.
    expect(section).toContain('text: "(?i)Zone"');
    expect(section).toContain('text: "(?i)Zone.*"');
    expect(section).toContain('text: "(?i).*Zone.*"');
    // Measured from the first conditional block, because the step opens by
    // asserting the widest reading is on the screen at all.
    const blocks = section.slice(section.indexOf('- runFlow:'));
    expect(blocks.indexOf('"(?i)Zone"')).toBeLessThan(blocks.indexOf('"(?i).*Zone.*"'));
  });

  it('proves the control is on the screen before any reading of it is pressed', () => {
    const section = sectionPressing(flowFor(surface('place'), 'light', ANY_APP_ID), 'Zone');
    expect(section.indexOf('- assertVisible:\n      text: "(?i).*Zone.*"')).toBeLessThan(
      section.indexOf('- runFlow:'),
    );
  });

  it('guards every reading on its own match, so none fires after another has pressed', () => {
    // The widest block once carried only the `notVisible` half, which a press
    // by a narrower block satisfies: the control it wants is gone because it
    // has already been pressed. Every block asks whether it matches something.
    const section = sectionPressing(flowFor(surface('place'), 'light', ANY_APP_ID), 'Zone');
    const guards = section.split('- runFlow:').slice(1);
    expect(guards).toHaveLength(3);
    for (const guard of guards) expect(guard).toContain('visible:');
    expect(guards.filter((guard) => guard.includes('notVisible:'))).toHaveLength(2);
  });

  it('refuses a step that names more than one control rather than pressing either', () => {
    const section = sectionPressing(flowFor(surface('place'), 'light', ANY_APP_ID), 'Zone');
    // `index: 1` is the second match. Asserting there is none is `pickControl`'s
    // "exactly one" rule, written in Maestro's own vocabulary.
    expect(section).toContain(
      '- assertNotVisible:\n          text: "(?i)Zone"\n          index: 1',
    );
  });

  it('waits for the words only this surface draws', () => {
    expect(flowFor(surface('place'), 'dark', ANY_APP_ID)).toContain(
      `text: "(?i).*${literal(surface('place').drawnWhen)}.*"`,
    );
  });

  it('proves a destination is the current one where the surface is a destination', () => {
    const flow = flowFor(surface('garden'), 'light', ANY_APP_ID);
    expect(flow).toContain('- assertVisible:\n    text: "(?i)^(Garden)$"\n    selected: true');
  });

  it('proves no destination is current where a sheet covers the bar, though a tab is under it', () => {
    // `season-sheet` sits over Tasks, so the browser route reads Tasks off the
    // router. The bar itself is behind the sheet, so a phone can only prove the
    // true half: nothing is showing as current.
    const sheet = surface('season-sheet');
    expect(sheet.titledWhen).toBe('Tasks');
    const flow = flowFor(sheet, 'light', ANY_APP_ID);
    expect(flow).toContain(
      '- assertNotVisible:\n    text: "(?i)^(Tasks|Garden|Diary|You)$"\n    selected: true',
    );
    expect(flow).not.toContain('- assertVisible:\n    text: "(?i)^(Tasks)$"');
  });

  it('proves no destination is current where the surface is pushed over one', () => {
    const flow = flowFor(surface('task-detail'), 'light', ANY_APP_ID);
    expect(flow).toContain(
      '- assertNotVisible:\n    text: "(?i)^(Tasks|Garden|Diary|You)$"\n    selected: true',
    );
  });

  it.each(DRIVABLE.map((each) => [each.name] as const))(
    '%s checks it arrived after its last step and never before',
    (name) => {
      const flow = flowFor(surface(name), 'light', ANY_APP_ID);
      const arrival = flow.indexOf('# The picture is named after a surface');
      expect(arrival).toBeGreaterThan(-1);
      for (const section of stepSections(flow)) {
        expect(flow.indexOf(section.body)).toBeLessThan(arrival);
      }
    },
  );

  it('scrolls to the words it is named after where the design system puts them below the fold', () => {
    expect(flowFor(surface('garden-foot'), 'light', ANY_APP_ID)).toContain('- scrollUntilVisible:');
    expect(flowFor(surface('garden'), 'light', ANY_APP_ID)).not.toContain('- scrollUntilVisible:');
  });

  it.each([
    ['light', 'Light'],
    ['dark', 'Dark'],
  ] as const)("sets the palette to %s on the app's own theme row", (theme, answer) => {
    const flow = flowFor(surface('tasks'), theme, ANY_APP_ID);
    expect(flow).toContain(`- assertVisible:\n    text: "(?i).*Theme, ${answer}.*"`);
  });

  it('differs between the palettes only in the answer it asks the row for', () => {
    const light = flowFor(surface('tasks'), 'light', ANY_APP_ID);
    const dark = flowFor(surface('tasks'), 'dark', ANY_APP_ID);
    expect(light.replaceAll('Theme, Light', 'Theme, Dark').replace(', light.', ', dark.')).toBe(
      dark,
    );
  });
});

describe('a name with a regular expression in it', () => {
  it('is matched as the words it is and not as a pattern', () => {
    expect(literal('Why now?')).toBe('Why now\\?');
    expect(literal('Zone 5a (measured)')).toBe('Zone 5a \\(measured\\)');
    expect(literal('a.b')).toBe('a\\.b');
  });

  it('reaches the flow escaped, so a control called Why now? is pressed and not guessed at', () => {
    expect(flowFor(surface('task-detail-expanded'), 'light', ANY_APP_ID)).toContain(
      'text: "(?i)Why now\\\\?"',
    );
  });
});

describe('the application identifier', () => {
  it('is read out of the file that declares it', () => {
    const source = readFileSync(join(REPO_ROOT, 'apps/app/app.config.ts'), 'utf8');
    expect(appIdIn(source)).toBe('com.tedsimonian.trellis');
  });

  it('says which file to read when the declaration has moved', () => {
    expect(() => appIdIn('const SOMETHING_ELSE = 1;')).toThrow(/apps\/app\/app\.config\.ts/u);
  });
});

/**
 * Whether Maestro is on this machine.
 *
 * The syntax check below is the only thing in this file that needs it, and
 * continuous integration deliberately runs no workflow that needs a service or
 * a tool beyond the ones in the lockfile. So the check runs where a person
 * capturing surfaces already has Maestro and is skipped where nobody would.
 */
function maestroInstalled(): boolean {
  try {
    execFileSync('maestro', ['--version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

/**
 * The shapes a generated flow comes in, one surface each.
 *
 * Every flow rather than a sample would be right and is not affordable: Maestro
 * starts a JVM per file and takes about five seconds over each, so the whole
 * catalogue would put two minutes on the suite. These four are the shapes the
 * generator can produce, which is what the check is really over: a surface with
 * no steps, one with steps under a destination, one pushed over a destination
 * with a name carrying a regular expression in it, and one scrolled.
 */
const SHAPES = ['tasks', 'garden', 'task-detail-expanded', 'garden-foot'];

describe('Maestro itself', () => {
  it.skipIf(!maestroInstalled()).each(SHAPES)('accepts the flow for %s', (name) => {
    const directory = mkdtempSync(join(tmpdir(), 'trellis-flow-'));
    const file = join(directory, `${name}.yaml`);
    writeFileSync(file, flowFor(surface(name), 'dark', ANY_APP_ID));
    expect(execFileSync('maestro', ['check-syntax', file], { encoding: 'utf8' }).trim()).toBe('OK');
  });
});
