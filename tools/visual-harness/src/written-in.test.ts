import { describe, expect, it } from 'vitest';

import { APP_SURFACES, drawnSentencesOf, type AppSurface } from './surfaces.js';
import {
  linesWrittenIn,
  moduleOnDisk,
  refuseCopyNobodyWrites,
  waitingOnCopyNobodyWrites,
  writesTheLine,
  type ReadModule,
} from './written-in.js';

/**
 * The check that a surface's readiness copy is still written where it says.
 *
 * It exists because of what the fault costs when nothing catches it. The harness
 * waits for a line it expects a screen to draw, and a line the app stopped
 * drawing ends no wait: the deadline runs out and the run blames the bundler, or
 * the shutter opens late on a half-drawn screen and files the picture under the
 * name of the surface that never arrived. There is no emulator on this machine,
 * so that picture is the only evidence anybody has.
 *
 * Every case here hands the check a module rather than writing one to disk, and
 * the surfaces are the real ones out of the catalogue, so a case is about a
 * screen the harness will really be asked for.
 */

/**
 * The surface of that name, out of the real catalogue.
 *
 * @param name - What the harness calls it.
 * @returns The surface.
 */
function surfaceNamed(name: string): AppSurface {
  const found = APP_SURFACES.find((surface) => surface.name === name);
  if (found === undefined) throw new Error(`No surface is called ${name}.`);
  return found;
}

/**
 * A reader that answers with one module's source and nothing else.
 *
 * @param module - The module it answers for.
 * @param source - What that module says.
 * @returns The reader.
 */
function holding(module: string, source: string): ReadModule {
  return (asked) => (asked === module ? source : null);
}

/**
 * The same module, with one piece of its copy taken out.
 *
 * Which is the fault this whole check is about: a label the screen stopped
 * drawing, whose words went with it.
 *
 * @param surface - The surface whose module is being emptied.
 * @param line - The line to take out of it.
 * @returns A reader answering with the emptied module.
 */
function withTheLineTakenOut(surface: AppSurface, line: string): ReadModule {
  const source = moduleOnDisk(surface.writtenIn);
  if (source === null) throw new Error(`${surface.writtenIn} is not there to empty.`);
  return holding(surface.writtenIn, source.split(line).join('a word nothing draws'));
}

describe('linesWrittenIn', () => {
  it('reads the copy a module declares', () => {
    expect(linesWrittenIn("export const ADD_MORE = 'Add more';")).toContain('Add more');
  });

  it('reads nothing out of a comment, which is what let a dead label look alive', () => {
    const source = `
      /** How many characters stand in the field. */
      // How many of them there are.
      export const ROOM = 'Room for two more';
    `;
    expect(linesWrittenIn(source)).toEqual(['Room for two more']);
    expect(writesTheLine(source, 'How many')).toBe(false);
  });

  it('reads a template as the pieces around its slots, so no line straddles one', () => {
    const source = 'const line = `I will not sow it until ${opensOn}, and no later.`;';
    expect(writesTheLine(source, 'I will not sow it until')).toBe(true);
    expect(writesTheLine(source, 'until opensOn, and no later')).toBe(false);
  });

  it('reads a template holding a template, because copy nests', () => {
    const source = 'const line = `A frost is coming. ${`Not ${when} the morning.`}`;';
    expect(writesTheLine(source, 'A frost is coming.')).toBe(true);
    expect(writesTheLine(source, 'the morning.')).toBe(true);
  });

  it('is not led out of the code by a quote inside a pattern', () => {
    const source = "const bare = /['\"]/u; export const ROW = 'Resting';";
    expect(writesTheLine(source, 'Resting')).toBe(true);
  });

  it('is not led out of the code by a pattern after a keyword, which is not a division', () => {
    const source = "function q(s) { return /['\"]/u.test(s); } const ROW = 'Resting';";
    expect(writesTheLine(source, 'Resting')).toBe(true);
  });

  it('divides after a value, so a quote after one still opens a piece of copy', () => {
    const source = "const half = total / 2; const ROW = 'Resting';";
    expect(writesTheLine(source, 'Resting')).toBe(true);
  });

  it('is not led out of the code by a comment marker inside a piece of copy', () => {
    const source = "export const OPEN_METEO = 'https://open-meteo.com'; const ROW = 'City';";
    expect(writesTheLine(source, 'City')).toBe(true);
  });

  it('folds case, the way the page is asked the same question', () => {
    expect(writesTheLine("const ROW = 'Temperature';", 'TEMPERATURE')).toBe(true);
  });

  it('will not have a line vouched for by an identifier of the same name', () => {
    expect(writesTheLine('export const Temperature = TEMPERATURE;', 'Temperature')).toBe(false);
  });
});

describe('waitingOnCopyNobodyWrites', () => {
  it('says nothing where every surface names a module that still writes its line', () => {
    expect(waitingOnCopyNobodyWrites(APP_SURFACES, moduleOnDisk)).toEqual([]);
  });

  it('names the surface, the line and the module when the line is taken out of it', () => {
    const surface = surfaceNamed('garden-plant');
    const [line] = drawnSentencesOf(surface.drawnWhen);

    const broken = waitingOnCopyNobodyWrites([surface], withTheLineTakenOut(surface, line));

    expect(broken).toHaveLength(1);
    expect(broken[0]).toContain('garden-plant');
    expect(broken[0]).toContain(JSON.stringify(line));
    expect(broken[0]).toContain(surface.writtenIn);
  });

  it('names every line of a surface recognised by more than one', () => {
    const surface = surfaceNamed('you');
    const lines = drawnSentencesOf(surface.drawnWhen);
    expect(lines.length).toBeGreaterThan(1);

    const broken = waitingOnCopyNobodyWrites([surface], holding(surface.writtenIn, ''));

    expect(broken).toHaveLength(lines.length);
    for (const line of lines) {
      expect(broken.some((one) => one.includes(JSON.stringify(line)))).toBe(true);
    }
  });

  it('says the module is not there, rather than that the line moved', () => {
    const surface = surfaceNamed('garden-plant');

    const [only] = waitingOnCopyNobodyWrites([surface], () => null);

    expect(only).toContain('there is no such module');
    expect(only).toContain(surface.writtenIn);
  });

  it('holds the device route to the same claim, on the one surface that makes it', () => {
    const surface = surfaceNamed('garden');
    const onDevice = surface.drawnWhenOnDevice;
    if (onDevice === undefined) throw new Error('garden no longer names a line for a phone.');

    const broken = waitingOnCopyNobodyWrites([surface], (asked) =>
      asked === onDevice.writtenIn ? '' : moduleOnDisk(asked),
    );

    expect(broken).toHaveLength(1);
    expect(broken[0]).toContain('the device route');
    expect(broken[0]).toContain(JSON.stringify(onDevice.line));
  });
});

describe('refuseCopyNobodyWrites', () => {
  it('lets a run whose copy is all still written go on', () => {
    expect(() => {
      refuseCopyNobodyWrites(APP_SURFACES, moduleOnDisk);
    }).not.toThrow();
  });

  it('stops the run, naming the surface whose picture would have been of nothing', () => {
    const surface = surfaceNamed('garden-plant');
    const [line] = drawnSentencesOf(surface.drawnWhen);

    expect(() => {
      refuseCopyNobodyWrites([surface], withTheLineTakenOut(surface, line));
    }).toThrow(/garden-plant/u);
  });
});
