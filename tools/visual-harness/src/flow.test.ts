import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import { tokens } from '@trellis/design-tokens';
import { describe, expect, it } from 'vitest';
import { parseAllDocuments } from 'yaml';

import { whatCannotBeDriven } from './app-device.js';
import { THEMES, type Theme } from './device.js';
import { appIdIn, drivable, flowFor, literal, unreachableReason } from './flow.js';
import { APP_SURFACES, drawnSentencesOf, type AppSurface } from './surfaces.js';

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

/**
 * A panel narrow enough that the four destinations stand at the foot as a bar.
 *
 * The design system's own drawn width, and the cover panel of the captain's
 * handset is 369dp, so both sit below `layout.bandMediumFrom`.
 */
const BAR_WIDTH_DP = tokens.layout.bandMediumFrom - 1;

/**
 * A panel wide enough that the four destinations stand beside the content as a
 * rail.
 *
 * The captain's unfolded panel is 707dp, which is what every measurement in
 * this file's rail cases was taken on.
 */
const RAIL_WIDTH_DP = 707;

/**
 * A flow for one surface, on a panel that draws the bar.
 *
 * Most of this file is about what a flow says whatever panel it is driving, so
 * the narrow panel is the default and a rail case names its width.
 *
 * @param name - The surface's name.
 * @param theme - The palette.
 * @param widthDp - The panel's width, defaulting to one that draws the bar.
 * @returns The generated flow.
 */
function flow(name: string, theme: Theme, widthDp: number = BAR_WIDTH_DP): string {
  return flowFor(surface(name), theme, ANY_APP_ID, widthDp);
}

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
 * The part of a step that reads the control's name three ways and presses it.
 *
 * Two things stand in front of it and neither is a reading: the scroll that
 * brings a control below the fold into reach, which is conditional too, and the
 * assertion that the control is on the screen at all.
 *
 * @param section - The block that presses one step.
 * @returns The three readings and nothing before them.
 */
function readingsIn(section: string): string {
  const asserted = section.slice(section.indexOf('- assertVisible:'));
  return asserted.slice(asserted.indexOf('- runFlow:'));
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
 * Every text a flow waits for, read back through the YAML.
 *
 * A matcher is escaped twice on its way into a flow: once for the regular
 * expression, and once by the double-quoted scalar it is written into. Reading
 * it back undoes the second, so a test comparing against the first is comparing
 * against what Maestro will really be handed.
 *
 * @param flow - The generated text.
 * @returns The `extendedWaitUntil` matchers, in the order they are written.
 */
function waits(flow: string): readonly string[] {
  const { commands } = documents(flow);
  if (!Array.isArray(commands)) return [];
  return commands.flatMap((item: unknown) => {
    const wait = (item as { extendedWaitUntil?: { visible?: { text?: unknown } } } | null)
      ?.extendedWaitUntil;
    return typeof wait?.visible?.text === 'string' ? [wait.visible.text] : [];
  });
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
    expect(DRIVABLE.map((each) => each.name)).toContain('city');
    expect(DRIVABLE.map((each) => each.name)).toContain('garden-foot');
  });

  it.each([
    ['signin', 'sign the gardener out'],
    ['onboarding-live', 'use-onboarding.harness.ts'],
    ['season-sheet-garden', 'fixture garden'],
    ['account', "row named by the gardener's own account"],
    ['account-working', 'google-auth.harness.ts'],
    ['you-notifications-message-off', 'reach-account.harness.ts'],
    ['you-none-delivered', 'use-permission.harness.ts'],
    ['diary-loading', 'use-diary.harness.ts'],
    ['diary-filed', "gardener's own jobs"],
    ['garden-out-of-reach', 'restore.harness.ts'],
  ])('refuses %s, and says why', (name, because) => {
    expect(unreachableReason(surface(name))).toContain(because);
  });

  it('refuses to write a flow for a surface it cannot reach', () => {
    expect(() => flow('onboarding-live', 'light')).toThrow(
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
    expect(whatCannotBeDriven([surface('tasks'), surface('city')])).toBeNull();
  });
});

describe('a generated flow', () => {
  it.each(DRIVABLE.flatMap((each) => THEMES.map((theme) => [each.name, theme] as const)))(
    '%s.%s is well formed YAML with no key written twice',
    (name, theme) => {
      const { config, commands } = documents(flow(name, theme));
      expect(config).toStrictEqual({ appId: ANY_APP_ID });
      expect(Array.isArray(commands)).toBe(true);
    },
  );

  it.each(DRIVABLE.map((each) => [each.name] as const))(
    '%s uses only commands Maestro has',
    (name) => {
      const { commands } = documents(flow(name, 'dark'));
      const named = commandsIn(commands);
      expect(named.filter((command) => !COMMANDS.has(command))).toStrictEqual([]);
      expect(named.length).toBeGreaterThan(0);
    },
  );

  it('opens cold, so a screen the last run left up cannot be photographed as this one', () => {
    const written = flow('tasks', 'light');
    expect(commandsIn(documents(written).commands).slice(0, 2)).toStrictEqual([
      'stopApp',
      'launchApp',
    ]);
  });

  it('never clears the app, because that would take the gardener their own season', () => {
    for (const each of DRIVABLE) {
      // The command and not the text: the flow says in a comment why it does
      // not clear the state, so the word is in the file on purpose. `launchApp`
      // parsing to a bare string is what proves it was written with no options.
      const commands = documents(flowFor(each, 'light', ANY_APP_ID, BAR_WIDTH_DP))
        .commands as unknown[];
      expect(commands).toContain('launchApp');
      expect(JSON.stringify(commands)).not.toContain('clearState');
    }
  });

  it.each(DRIVABLE.map((each) => [each.name, each.steps] as const))(
    '%s presses the same controls the web route presses, in the same order',
    (name, steps) => {
      const sections = stepSections(flow(name, 'light'));
      expect(sections.map((section) => section.name)).toStrictEqual([...steps]);
    },
  );

  it('reads a step three ways, narrowest first, the way the web route reads it', () => {
    const section = sectionPressing(flow('city', 'light'), 'City');
    // The same three readings `controls.ts` uses: the whole name, the name from
    // its beginning, and the name anywhere in a longer one.
    expect(section).toContain('text: "(?i)City"');
    expect(section).toContain('text: "(?i)City.*"');
    expect(section).toContain('text: "(?i).*City.*"');
    // Measured from the first conditional block that presses, because the step
    // opens by scrolling to the control if it cannot be seen and then asserting
    // the widest reading is on the screen at all.
    const blocks = readingsIn(section);
    expect(blocks.indexOf('"(?i)City"')).toBeLessThan(blocks.indexOf('"(?i).*City.*"'));
  });

  it('proves the control is on the screen before any reading of it is pressed', () => {
    const section = sectionPressing(flow('city', 'light'), 'City');
    expect(section.indexOf('- assertVisible:\n      text: "(?i).*City.*"')).toBeLessThan(
      section.indexOf('- runFlow:'),
    );
  });

  it('guards every reading on its own match, so none fires after another has pressed', () => {
    // The widest block once carried only the `notVisible` half, which a press
    // by a narrower block satisfies: the control it wants is gone because it
    // has already been pressed. Every block asks whether it matches something.
    const section = sectionPressing(flow('city', 'light'), 'City');
    const guards = readingsIn(section).split('- runFlow:').slice(1);
    expect(guards).toHaveLength(3);
    for (const guard of guards) expect(guard).toContain('visible:');
    expect(guards.filter((guard) => guard.includes('notVisible:'))).toHaveLength(2);
  });

  it('refuses a step that names more than one control rather than pressing either', () => {
    const section = sectionPressing(flow('city', 'light'), 'City');
    // `index: 1` is the second match. Asserting there is none is `pickControl`'s
    // "exactly one" rule, written in Maestro's own vocabulary.
    expect(section).toContain(
      '- assertNotVisible:\n          text: "(?i)City"\n          index: 1',
    );
  });

  it('waits for the words only this surface draws', () => {
    // Read back through the YAML rather than out of the string: a name carrying
    // a regular-expression character is escaped once for the matcher and again
    // by the double-quoted scalar it is written into, so comparing against the
    // matcher alone would be asserting the wrong half of the escaping.
    const [drawn] = drawnSentencesOf(surface('city').drawnWhen);
    expect(waits(flow('city', 'dark'))).toContain(`(?i).*${literal(drawn)}.*`);
  });

  it('proves a destination is the current one where the surface is a destination', () => {
    expect(flow('garden', 'light')).toContain(
      '- assertVisible:\n    text: "(?i)^(Garden)$"\n    selected: true',
    );
  });

  it('proves no destination is current where a sheet covers the bar, though a tab is under it', () => {
    // `season-sheet` sits over Tasks, so the browser route reads Tasks off the
    // router. The bar itself is behind the sheet, so a phone can only prove the
    // true half: nothing is showing as current.
    const sheet = surface('season-sheet');
    expect(sheet.titledWhen).toBe('Tasks');
    for (const widthDp of [BAR_WIDTH_DP, RAIL_WIDTH_DP]) {
      const written = flowFor(sheet, 'light', ANY_APP_ID, widthDp);
      expect(written).toContain(
        '- assertNotVisible:\n    text: "(?i)^(Tasks|Garden|Diary|You)$"\n    selected: true',
      );
      expect(written).not.toContain('- assertVisible:\n    text: "(?i)^(Tasks)$"');
    }
  });

  it('proves no destination is current where a bar is under the surface it pushed', () => {
    expect(flow('city', 'light')).toContain(
      '- assertNotVisible:\n    text: "(?i)^(Tasks|Garden|Diary|You)$"\n    selected: true',
    );
  });

  it.each([
    ['garden-resting', 'Garden'],
    ['city', 'You'],
  ])('proves %s came off %s, because a rail stays beside a pushed screen', (name, destination) => {
    // The chrome check used to assert that no destination was current, which
    // is true of a bar and false of a rail. `navigation.tsx` keeps the rail up
    // behind a pushed screen and says why, so on the captain's 707dp panel the
    // run reached the right screen and then refused to photograph it: eight of
    // eighteen pictures, measured 17 August 2026.
    const written = flow(name, 'light', RAIL_WIDTH_DP);
    expect(written).toContain(
      `- assertVisible:\n    text: "(?i)^(${destination})$"\n    selected: true`,
    );
    expect(written).not.toContain(
      '- assertNotVisible:\n    text: "(?i)^(Tasks|Garden|Diary|You)$"',
    );
  });

  it('asks the same question of a destination whichever way the destinations stand', () => {
    const bar = flow('garden', 'light');
    const rail = flow('garden', 'light', RAIL_WIDTH_DP);
    expect(rail).toBe(bar);
  });

  it('reads the rail width off the design system rather than restating it', () => {
    // One dp either side of the token, so the threshold cannot drift without
    // this failing. `railBeside` in `apps/app/src/layout/width.ts` is the app's
    // own reader of the same figure.
    const below = flow('city', 'light', tokens.layout.bandMediumFrom - 1);
    const at = flow('city', 'light', tokens.layout.bandMediumFrom);
    expect(below).toContain('- assertNotVisible:');
    expect(at).toContain('- assertVisible:\n    text: "(?i)^(You)$"\n    selected: true');
  });

  it.each(DRIVABLE.map((each) => [each.name] as const))(
    '%s checks it arrived after its last step and never before',
    (name) => {
      const written = flow(name, 'light');
      const arrival = written.indexOf('# The picture is named after a surface');
      expect(arrival).toBeGreaterThan(-1);
      for (const section of stepSections(written)) {
        expect(written.indexOf(section.body)).toBeLessThan(arrival);
      }
    },
  );

  it('scrolls to the words it is named after where the design system puts them below the fold', () => {
    const scroll = scrollBlockIn(flow('garden-foot', 'light'));

    expect(scroll).toContain('- scrollUntilVisible:');
    expect(scroll).toContain(drawnSentencesOf(surface('garden-foot').drawnWhen)[0]);
    expect(flow('garden', 'light')).not.toContain('# Below the fold on purpose');
  });

  it('scrolls to the sentence a surface names, where it names one', () => {
    // A surface whose subject is neither at the head nor at the foot says where
    // its own picture starts, and the phone scrolls down to that rather than to
    // the words the arrival check is written on. `garden-allotment-quiets` was
    // the one that did, and it went with the folded panel on 3 September 2026,
    // so no surface names a sentence today; it was already stated on a made-up
    // surface over one a phone can reach, because that one stood on a fixture
    // garden and no phone can reach one of those either.
    const scroll = scrollBlockIn(
      flowFor(
        { ...surface('garden-foot'), scrolledTo: { headOf: '11 containers are fine' } },
        'light',
        ANY_APP_ID,
        BAR_WIDTH_DP,
      ),
    );

    expect(scroll).toContain('11 containers are fine');
    expect(scroll).not.toContain(drawnSentencesOf(surface('garden-foot').drawnWhen)[0]);
  });

  it('scrolls to a control it cannot see before pressing it, the way the web route does', () => {
    // `garden-resting` presses the resting row, which is in the last group of
    // the bed's own settings and so sits at the foot of that screen. The browser
    // presses through the developer tools, which bring an element into view
    // first; a phone scrolls only when a command says to. It was the purpose row
    // under a space until the captain's playtest of 11 September 2026, measured
    // below the fold on both panels of the captain's handset on 17 August 2026.
    const section = sectionPressing(flow('garden-resting', 'light'), 'Resting');
    const scroll = section.indexOf('- scrollUntilVisible:');
    expect(scroll).toBeGreaterThan(-1);
    expect(scroll).toBeLessThan(section.indexOf('- assertVisible:'));
    expect(section).toContain('          optional: true');
  });

  it('scrolls only for a control that cannot be seen at all', () => {
    // Maestro scrolls a partly visible element fully into view, which would move
    // a screen the shutter is about to take. `city` presses the row naming the
    // city, which is the first row of the You tab and needs no scroll at all.
    const section = sectionPressing(flow('city', 'light'), 'City');
    const scroll = section.slice(0, section.indexOf('- scrollUntilVisible:'));
    expect(scroll).toContain('notVisible:');
  });

  it.each([
    ['light', 'Light'],
    ['dark', 'Dark'],
  ] as const)("sets the palette to %s on the app's own theme row", (theme, answer) => {
    expect(flow('tasks', theme)).toContain(
      `- assertVisible:\n    text: "(?i).*Theme, ${answer}.*"`,
    );
  });

  it('differs between the palettes only in the answer it asks the row for', () => {
    const light = flow('tasks', 'light');
    const dark = flow('tasks', 'dark');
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

  it('reaches the flow escaped, so a screen asking Am I planning for this bed? is recognised', () => {
    // `garden-resting` rather than a surface pressing a control with a question
    // mark in it, because the three that did are drawn on the sowing fixture now
    // and a fixture surface cannot be driven on a phone at all. It was
    // `garden-purpose` until the captain's playtest of 11 September 2026 took
    // the question out of the product. The escaping is one function over both
    // halves of a flow, and this is the assert half.
    expect(flow('garden-resting', 'light')).toContain('Am I planning for this bed\\\\?');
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
 * catalogue would put two minutes on the suite. These are the shapes the
 * generator can produce, which is what the check is really over: a surface with
 * no steps, one with steps under a destination, one pushed over a destination,
 * one scrolled, and a pushed screen on each of the two arrangements of the
 * destinations, because the chrome check they carry is a different command. A
 * name carrying a regular expression in it rides on `garden-resting`, which is
 * recognised by a question.
 */
const SHAPES: readonly (readonly [string, number])[] = [
  ['tasks', BAR_WIDTH_DP],
  ['garden', BAR_WIDTH_DP],
  ['city', BAR_WIDTH_DP],
  ['garden-foot', BAR_WIDTH_DP],
  ['garden-resting', BAR_WIDTH_DP],
  ['garden-resting', RAIL_WIDTH_DP],
];

describe('Maestro itself', () => {
  it.skipIf(!maestroInstalled()).each(SHAPES)(
    'accepts the flow for %s at %idp',
    (name, widthDp) => {
      const directory = mkdtempSync(join(tmpdir(), 'trellis-flow-'));
      const file = join(directory, `${name}.${String(widthDp)}.yaml`);
      writeFileSync(file, flow(name, 'dark', widthDp));
      expect(execFileSync('maestro', ['check-syntax', file], { encoding: 'utf8' }).trim()).toBe(
        'OK',
      );
    },
  );
});

/**
 * The scroll block of a flow on its own, without the arrival check under it.
 *
 * Bounded at the blank line between blocks, because the arrival check names the
 * sentence the surface is recognised by too: a slice that ran to the end of the
 * file would pass whatever the scroll had been written on.
 *
 * @param written - The whole flow.
 * @returns The block, or the empty string when the flow has no scroll in it.
 */
function scrollBlockIn(written: string): string {
  const from = written.indexOf('# Below the fold on purpose');
  if (from < 0) return '';
  const to = written.indexOf('\n\n', from);
  return to < 0 ? written.slice(from) : written.slice(from, to);
}
