const FRAME_LINE = /^\s+at (?:(.+?) \()?([^()]+):(\d+):(\d+)\)?$/;
const ABOVE_THE_REPOSITORY = /^.*\/(?=(?:apps|packages|node_modules)\/)/;
const OUTSIDE_THE_API = /node_modules|^node:/;

export interface CrashFrame {
  readonly function: string;
  readonly filename: string;
  readonly lineno: number;
  readonly colno: number;
  readonly in_app: boolean;
}

/**
 * Reads where an error happened, oldest call first, as Sentry orders frames. The message at the top
 * of the stack is cut off first, so none of it can be read as a frame.
 */
export function framesIn(error: unknown): readonly CrashFrame[] {
  if (!(error instanceof Error) || error.stack === undefined) return [];
  const messageAt = error.stack.indexOf(error.message);
  if (messageAt === -1) return [];
  return error.stack
    .slice(messageAt + error.message.length)
    .split('\n')
    .flatMap(frameIn)
    .reverse();
}

function frameIn(line: string): readonly CrashFrame[] {
  const found = FRAME_LINE.exec(line);
  if (found === null) return [];
  const [, name, file, lineNumber, column] = found;
  const filename = String(file).replace(ABOVE_THE_REPOSITORY, '');
  return [
    {
      function: name ?? '<anonymous>',
      filename,
      lineno: Number(lineNumber),
      colno: Number(column),
      in_app: !OUTSIDE_THE_API.test(filename),
    },
  ];
}
