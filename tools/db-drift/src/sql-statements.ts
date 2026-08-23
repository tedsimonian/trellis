/**
 * A stretch of SQL that has to be read as a whole rather than character by
 * character: a comment, a string, a quoted identifier, or a dollar-quoted body.
 */
interface Region {
  /**
   * Where the region starting at this index ends, or null when none starts here.
   *
   * The answer is one past the last character, so a caller can carry on from it.
   */
  readonly endOf: (sql: string, index: number) => number | null;
  /** Whether the region's own text survives, or is replaced by a single space. */
  readonly keepsItsText: boolean;
}

/**
 * What opens a dollar-quoted body: `$$`, or `$tag$` with an identifier in it.
 *
 * Sticky, so it can only ever match at the index it is pointed at. Every
 * dollar quote in `supabase/migrations` today is the bare `$$` form.
 */
const DOLLAR_TAG = /\$(?:[A-Za-z_][A-Za-z0-9_]*)?\$/y;

/**
 * Where a `--` comment ends, which is at the end of its line.
 *
 * @param sql - The whole text.
 * @param index - Where to look.
 * @returns One past the comment, or null when no comment starts here.
 */
function endOfLineComment(sql: string, index: number): number | null {
  if (!sql.startsWith('--', index)) return null;
  const newline = sql.indexOf('\n', index);
  return newline === -1 ? sql.length : newline;
}

/**
 * Where a block comment ends.
 *
 * Postgres nests these and this does not, deliberately. Nothing in
 * `supabase/migrations` nests one, and both sides of every comparison this
 * module serves are two renderings of the same text, so a stretch read the same
 * wrong way twice cancels out. What must never happen is the two sides reading
 * it differently, and one function used for both is what rules that out.
 *
 * @param sql - The whole text.
 * @param index - Where to look.
 * @returns One past the comment, or null when no comment starts here.
 */
function endOfBlockComment(sql: string, index: number): number | null {
  if (!sql.startsWith('/*', index)) return null;
  const close = sql.indexOf('*/', index + '/*'.length);
  return close === -1 ? sql.length : close + '*/'.length;
}

/**
 * Where a run delimited by one repeated character ends, doubling being an escape.
 *
 * Both `'it''s'` and `"a ""quoted"" name"` work this way, which is why one
 * function serves the two of them.
 *
 * @param sql - The whole text.
 * @param index - Where the opening delimiter is.
 * @param delimiter - The single character that opens and closes it.
 * @returns One past the run, or null when it does not open here.
 */
function endOfDelimitedRun(sql: string, index: number, delimiter: string): number | null {
  if (sql.charAt(index) !== delimiter) return null;
  for (let at = index + 1; at < sql.length; at += 1) {
    if (sql.charAt(at) !== delimiter) continue;
    if (sql.charAt(at + 1) !== delimiter) return at + 1;
    at += 1;
  }
  return sql.length;
}

/**
 * Where a dollar-quoted body ends, which is at its own opening tag repeated.
 *
 * @param sql - The whole text.
 * @param index - Where to look.
 * @returns One past the body, or null when none starts here.
 */
function endOfDollarQuote(sql: string, index: number): number | null {
  DOLLAR_TAG.lastIndex = index;
  const tag = DOLLAR_TAG.exec(sql)?.[0];
  if (tag === undefined) return null;
  const close = sql.indexOf(tag, index + tag.length);
  return close === -1 ? sql.length : close + tag.length;
}

/**
 * The regions, in the order they are tried.
 *
 * Comments first, because `--` is two characters that mean nothing on their own
 * and a string opened inside one is not a string.
 */
const REGIONS: readonly Region[] = [
  { endOf: endOfLineComment, keepsItsText: false },
  { endOf: endOfBlockComment, keepsItsText: false },
  { endOf: (sql, index) => endOfDelimitedRun(sql, index, "'"), keepsItsText: true },
  { endOf: (sql, index) => endOfDelimitedRun(sql, index, '"'), keepsItsText: true },
  { endOf: endOfDollarQuote, keepsItsText: true },
];

/** One region found at an index, and where it ends. */
interface FoundRegion {
  readonly end: number;
  readonly text: string;
}

/**
 * The region starting at an index, if one does.
 *
 * @param sql - The whole text.
 * @param index - Where to look.
 * @returns What it contributes and where it ends, or null when no region starts here.
 */
function regionAt(sql: string, index: number): FoundRegion | null {
  for (const region of REGIONS) {
    const end = region.endOf(sql, index);
    if (end === null) continue;
    return { end, text: region.keepsItsText ? sql.slice(index, end) : ' ' };
  }
  return null;
}

/** Collapses the runs of whitespace one pass through the scanner leaves behind. */
const WHITESPACE_RUN = /\s+/g;

/**
 * Splits SQL into statements with their comments and their whitespace taken out.
 *
 * What this exists for is comparing a migration file against what a hosted
 * project recorded itself running. Those two are the same text put through two
 * different renderings: the Supabase CLI splits a file into statements, keeps
 * the comments that lead each one, drops the trailing semicolon, and stores the
 * result in `supabase_migrations.schema_migrations`. Comparing that array
 * against the file as written would report every migration ever applied as
 * different, over a semicolon and a blank line.
 *
 * Comments go because a comment cannot change a schema. A generated migration
 * carries a great deal of prose that is rewritten whenever the prose improves,
 * and a check that shouted every time somebody fixed a sentence would be muted
 * within a week.
 *
 * @param sql - One migration file, or the statements a project recorded, joined.
 * @returns One entry per statement, in order, with empty ones dropped.
 */
export function sqlStatementsIn(sql: string): readonly string[] {
  const statements: string[] = [];
  let current = '';
  let index = 0;
  while (index < sql.length) {
    const region = regionAt(sql, index);
    if (region !== null) {
      current += region.text;
      index = region.end;
      continue;
    }
    const character = sql.charAt(index);
    if (character === ';') {
      statements.push(current);
      current = '';
    } else current += character;
    index += 1;
  }
  statements.push(current);
  return statements
    .map((statement) => statement.replaceAll(WHITESPACE_RUN, ' ').trim())
    .filter((statement) => statement !== '');
}
