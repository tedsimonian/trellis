import { describe, expect, it } from 'vitest';

import { APP_SURFACES, drawnSentencesOf, type AppSurface } from './surfaces.js';
import {
  linesWrittenIn,
  moduleOnDisk,
  refuseCopyNobodyWrites,
  waitingOnCopyNobodyWrites,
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

/**
 * The same module, with one declaration taken out and everything else kept.
 *
 * Which is what a deleted label really looks like: the constant goes and every
 * other sentence in the module, including any that happens to hold the same
 * words, stays exactly where it was.
 *
 * @param surface - The surface whose module is losing a declaration.
 * @param declaration - The line of source to take out.
 * @returns A reader answering with the module, one declaration lighter.
 */
function withTheDeclarationTakenOut(surface: AppSurface, declaration: string): ReadModule {
  const source = moduleOnDisk(surface.writtenIn);
  if (source === null) throw new Error(`${surface.writtenIn} is not there to empty.`);
  if (!source.includes(declaration)) {
    throw new Error(`${surface.writtenIn} no longer declares ${declaration}.`);
  }
  return holding(surface.writtenIn, source.split(declaration).join(''));
}

describe('linesWrittenIn', () => {
  it('reads the copy a module declares', () => {
    expect(linesWrittenIn("export const ADD_MORE = 'Add more';")).toEqual(['Add more']);
  });

  it('reads nothing out of a comment, which is what let a dead label look alive', () => {
    const source = `
      /** How many characters stand in the field. */
      // How many of them there are.
      export const ROOM = 'Room for two more';
    `;
    expect(linesWrittenIn(source)).toEqual(['Room for two more']);
  });

  it('reads a template as the pieces around its slots, so no line straddles one', () => {
    const source = 'const line = `I will not sow it until ${opensOn}, and no later.`;';
    expect(linesWrittenIn(source)).toEqual(['I will not sow it until ', ', and no later.']);
  });

  it('reads a template holding a template, because copy nests', () => {
    const source = 'const line = `A frost is coming. ${`Not ${when} the morning.`}`;';
    expect(linesWrittenIn(source)).toContain('A frost is coming. ');
    expect(linesWrittenIn(source)).toContain(' the morning.');
  });

  it('resolves the escapes a piece of copy carries, rather than spelling them out', () => {
    expect(linesWrittenIn("const ROW = 'Caf\\u00e9';")).toEqual(['Café']);
    expect(linesWrittenIn("const ROW = 'Two\\nlines';")).toEqual(['Two\nlines']);
  });

  it('is not led out of the code by a quote inside a pattern', () => {
    const source = "const bare = /['\"]/u; export const ROW = 'Resting';";
    expect(linesWrittenIn(source)).toEqual(['Resting']);
  });

  it('is not led out of the code by a pattern after a keyword, which is not a division', () => {
    const source = "function q(s) { return /['\"]/u.test(s); } const ROW = 'Resting';";
    expect(linesWrittenIn(source)).toEqual(['Resting']);
  });

  it('divides after a value, so a quote after one still opens a piece of copy', () => {
    const source = "const half = total / 2; const ROW = 'Resting';";
    expect(linesWrittenIn(source)).toEqual(['Resting']);
  });

  it('is not led out of the code by a comment marker inside a piece of copy', () => {
    const source = "export const OPEN_METEO = 'https://open-meteo.com'; const ROW = 'City';";
    expect(linesWrittenIn(source)).toEqual(['https://open-meteo.com', 'City']);
  });

  it('reads no identifier, because a constant named for a word is not the word', () => {
    expect(linesWrittenIn('export const Temperature = TEMPERATURE;')).toEqual([]);
  });
});

describe('waitingOnCopyNobodyWrites', () => {
  it('says nothing where every surface names a module that still writes its line', () => {
    expect(waitingOnCopyNobodyWrites(APP_SURFACES, 'web', moduleOnDisk)).toEqual([]);
  });

  it('names the surface, the line and the module when the line is taken out of it', () => {
    const surface = surfaceNamed('garden-plant');
    const [line] = drawnSentencesOf(surface.drawnWhen);

    const broken = waitingOnCopyNobodyWrites([surface], 'web', withTheLineTakenOut(surface, line));

    expect(broken).toHaveLength(1);
    expect(broken[0]).toContain('garden-plant');
    expect(broken[0]).toContain(JSON.stringify(line));
    expect(broken[0]).toContain(surface.writtenIn);
  });

  // The whole of the substring fault, on the surface that had it. `HOW_MANY` is
  // the counting screen's own label and `QUESTION_LABEL` in the same module says
  // `what and how many`, so a check looking for the line anywhere inside a piece
  // of copy was vouched for by a sentence about a different question entirely.
  it('is not vouched for by a longer sentence in the same module', () => {
    const surface = surfaceNamed('onboarding-how-many');
    const [line] = drawnSentencesOf(surface.drawnWhen);
    const withoutTheLabel = withTheDeclarationTakenOut(
      surface,
      `export const HOW_MANY = '${line}';`,
    );

    const source = withoutTheLabel(surface.writtenIn);
    expect(source).not.toBeNull();
    expect(linesWrittenIn(source ?? '')).toContain('what and how many');

    const broken = waitingOnCopyNobodyWrites([surface], 'web', withoutTheLabel);

    expect(broken).toHaveLength(1);
    expect(broken[0]).toContain('onboarding-how-many');
    expect(broken[0]).toContain(JSON.stringify(line));
  });

  it('names every line of a surface recognised by more than one', () => {
    const surface = surfaceNamed('you');
    const lines = drawnSentencesOf(surface.drawnWhen);
    expect(lines.length).toBeGreaterThan(1);

    const broken = waitingOnCopyNobodyWrites([surface], 'web', holding(surface.writtenIn, ''));

    expect(broken).toHaveLength(lines.length);
    for (const line of lines) {
      expect(broken.some((one) => one.includes(JSON.stringify(line)))).toBe(true);
    }
  });

  it('says the module is not there, rather than that the line moved', () => {
    const surface = surfaceNamed('garden-plant');

    const [only] = waitingOnCopyNobodyWrites([surface], 'web', () => null);

    expect(only).toContain('there is no such module');
    expect(only).toContain(surface.writtenIn);
  });

  it('holds the device route to the same claim, on the one surface that makes it', () => {
    const surface = surfaceNamed('garden');
    const onDevice = surface.drawnWhenOnDevice;
    if (onDevice === undefined) throw new Error('garden no longer names a line for a phone.');

    const broken = waitingOnCopyNobodyWrites([surface], 'device', (asked) =>
      asked === onDevice.writtenIn ? '' : moduleOnDisk(asked),
    );

    expect(broken).toHaveLength(1);
    expect(broken[0]).toContain('The device route');
    expect(broken[0]).toContain(JSON.stringify(onDevice.line));
  });

  // A false refusal stops work that was fine and teaches the next person to
  // route around the check, so each route is answerable only for what it waits
  // on. `garden` is the one surface with a line per route, and its browser line
  // is the seeded space's own name rather than product copy.
  it('refuses a route for its own line and never for the line the other one waits on', () => {
    const surface = surfaceNamed('garden');
    const onDevice = surface.drawnWhenOnDevice;
    if (onDevice === undefined) throw new Error('garden no longer names a line for a phone.');
    const withoutTheSeededName = (asked: string): string | null =>
      asked === surface.writtenIn ? '' : moduleOnDisk(asked);

    expect(waitingOnCopyNobodyWrites([surface], 'device', withoutTheSeededName)).toEqual([]);
    expect(waitingOnCopyNobodyWrites([surface], 'web', withoutTheSeededName)).toHaveLength(1);
  });

  // The exception is asked for rather than assumed, so a surface that has not
  // asked is held to the whole piece even where the words are plainly there.
  it('holds a surface that declares no fragment to the whole of a piece', () => {
    const surface = surfaceNamed('onboarding-question-1');
    expect(surface.recognisedByPartOfALine).toBeUndefined();
    const onlyTheLongerSentence = holding(
      surface.writtenIn,
      "export const KINDS = { pot: 'Pots or containers' };",
    );

    expect(waitingOnCopyNobodyWrites([surface], 'web', onlyTheLongerSentence)).toHaveLength(1);
  });

  it('lets a surface that declares one be recognised by part of a piece', () => {
    const surface = surfaceNamed('day-resting');
    expect(surface.recognisedByPartOfALine).toBe(true);
    const theClauseItIsAssembledFrom = holding(
      surface.writtenIn,
      "const RAIN_COVERS_WATERING_TODAY = 'rain today covers the watering';",
    );

    expect(waitingOnCopyNobodyWrites([surface], 'web', theClauseItIsAssembledFrom)).toEqual([]);
  });

  // A design system name comes back off the page as its own copy while the label
  // is drawn in capitals, so the catalogue states the copy and the fold is what
  // lets the same sentence answer for both.
  it('folds case, the way the page is asked the same question', () => {
    const surface = surfaceNamed('onboarding-question-1');
    const [line] = drawnSentencesOf(surface.drawnWhen);
    const shouted = holding(surface.writtenIn, `const TITLE = '${line.toUpperCase()}';`);

    expect(waitingOnCopyNobodyWrites([surface], 'web', shouted)).toEqual([]);
  });

  it('will not have a line vouched for by an identifier of the same name', () => {
    const surface = surfaceNamed('onboarding-question-1');
    const [line] = drawnSentencesOf(surface.drawnWhen);
    const namedButNeverWritten = holding(surface.writtenIn, `export const ${line} = TITLE;`);

    expect(waitingOnCopyNobodyWrites([surface], 'web', namedButNeverWritten)).toHaveLength(1);
  });
});

describe('refuseCopyNobodyWrites', () => {
  it('lets a run whose copy is all still written go on', () => {
    expect(() => {
      refuseCopyNobodyWrites(APP_SURFACES, 'web', moduleOnDisk);
    }).not.toThrow();
  });

  it('stops the run, naming the surface whose picture would have been of nothing', () => {
    const surface = surfaceNamed('garden-plant');
    const [line] = drawnSentencesOf(surface.drawnWhen);

    expect(() => {
      refuseCopyNobodyWrites([surface], 'web', withTheLineTakenOut(surface, line));
    }).toThrow(/garden-plant/u);
  });

  // The phone draws the build installed on it and this reads the working tree,
  // so the same reading would refuse a run the handset would have completed. The
  // claim is still answered, by `waitingOnCopyNobodyWrites` above and by the
  // catalogue sweep, which is where a statement about the checkout belongs.
  it('lets a phone run through, whatever the working tree says about the line', () => {
    const surface = surfaceNamed('garden-plant');
    const [line] = drawnSentencesOf(surface.drawnWhen);
    const emptied = withTheLineTakenOut(surface, line);

    expect(waitingOnCopyNobodyWrites([surface], 'device', emptied)).toHaveLength(1);
    expect(() => {
      refuseCopyNobodyWrites([surface], 'device', emptied);
    }).not.toThrow();
  });

  it('lets a phone run through where the line a phone waits on has gone too', () => {
    const surface = surfaceNamed('garden');
    const onDevice = surface.drawnWhenOnDevice;
    if (onDevice === undefined) throw new Error('garden no longer names a line for a phone.');
    const withoutTheHeading = (asked: string): string | null =>
      asked === onDevice.writtenIn ? '' : moduleOnDisk(asked);

    expect(waitingOnCopyNobodyWrites([surface], 'device', withoutTheHeading)).toHaveLength(1);
    expect(() => {
      refuseCopyNobodyWrites([surface], 'device', withoutTheHeading);
    }).not.toThrow();
  });
});
