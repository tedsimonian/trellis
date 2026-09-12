import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path/posix';

import { REPO_ROOT } from '@trellis/config';
import ts from 'typescript';

/**
 * What one screen of the app can reach, binding by binding, without running it.
 *
 * The harness waits for a line before the shutter, and the catalogue says which
 * module writes that line. Naming the module is not the same as saying the
 * screen draws it: a copy module is shared, so a line deleted from the screen
 * that drew it stays written for whichever other screen still takes it, and the
 * wait then runs its whole deadline down on a screen the line has gone from.
 * `READ_IT_ONCE` was the instance left open in the catalogue, claimed by `city`
 * and by `onboarding-live` out of one module; the fault of 12 September 2026 was
 * the same shape, with `How many` claimed by a counted field on the plant and by
 * the counting screen setting up.
 *
 * So this walks the app's own import graph from the binding the surface says
 * draws its line, and answers which bindings that one can reach. A binding is
 * reached where something already reached names it, so reaching one export of a
 * copy module reaches only that export: the plant screen reaching
 * `notSownUntilLine` does not reach `HOW_MANY` beside it, which is the whole
 * distinction the module grain could not make.
 *
 * **It reads the bundle the harness runs, which means the stand-ins are in it.**
 * `apps/app/metro.config.js` replaces `x.ts` with `x.harness.ts` beside it while
 * the harness flag is set, and that is how the fixture gardens and the seeded
 * season reach a screen at all, so a walk that ignored the substitution would
 * refuse surfaces the run photographs every time.
 *
 * **It follows the app's own modules and stops at a package boundary.** Every
 * line in the catalogue is written under `apps/app/src`, and a walk that
 * followed `@trellis/*` would have to reimplement package exports to answer a
 * question no surface asks. A surface naming a module outside the app is
 * refused rather than passed, because a silent pass is the failure this whole
 * check exists to end.
 */

/**
 * How a module is read, so a case can hand over a tree rather than write one to
 * disk.
 *
 * @param path - The module, relative to the repository root.
 * @returns Its source, or null where there is no such file.
 */
export type ReadModule = (path: string) => string | null;

/** Reads a module off the working tree, which is what a real run asks. */
export const moduleOnDisk: ReadModule = (path) => {
  try {
    return readFileSync(join(REPO_ROOT, path), 'utf8');
  } catch {
    return null;
  }
};

/** One declaration, which is a module and a name in it. */
export interface Binding {
  /** The module, relative to the repository root. */
  readonly module: string;
  /** The name it is declared under in that module. */
  readonly name: string;
}

/**
 * How a binding is written where one has to be named to a person.
 *
 * @param binding - The binding.
 * @returns It, as the catalogue and every failure message spell it.
 */
export function bindingNamed(binding: Binding): string {
  return `${binding.module}#${binding.name}`;
}

/**
 * The name the parser files a module under, which nothing here reads.
 *
 * The source is handed over rather than opened by the parser, so this only
 * decides whether the module is read as TypeScript or as TypeScript with JSX in
 * it. A screen is `.tsx` and a copy module is `.ts`, and reading a screen as
 * plain TypeScript would end the walk at its first tag.
 */
const PARSED_AS = 'a-module.tsx';

/** The extensions the app writes, which is what a request leaves off. */
const EXTENSIONS = ['.ts', '.tsx'] as const;

/** What a request written for the published package carries and Metro strips. */
const WRITTEN = '.js';

/** What a stand-in is called, which is the same name with this in front of the extension. */
const STAND_IN = '.harness';

/**
 * The piece of copy a node is, where it is one.
 *
 * A template literal token is the text of one piece of a template: its head, one
 * of its middles, its tail, or the whole of a template with no substitution in
 * it at all.
 *
 * @param node - The node.
 * @returns Its text, or nothing where the node is not a literal.
 */
function copyIn(node: ts.Node): string | undefined {
  if (ts.isStringLiteral(node) || ts.isTemplateLiteralToken(node)) return node.text;
  return undefined;
}

/**
 * Walks a parsed node, collecting the copy under it.
 *
 * @param node - The node to read.
 * @param written - What has been collected, added to by this.
 */
function readTheCopy(node: ts.Node, written: string[]): void {
  const piece = copyIn(node);
  if (piece !== undefined) written.push(piece);
  ts.forEachChild(node, (child) => {
    readTheCopy(child, written);
  });
}

/**
 * Every piece of copy a module writes, which is what it can be said to say.
 *
 * The string literals and nothing else, taken off the real TypeScript parser
 * rather than off a reader of this harness's own. Comments are dropped because
 * prose about a label is not the label: `garden/copy.ts` says "How many
 * characters stand in the field" in a doc comment, and a check reading the file
 * whole would let that sentence vouch for a field the screen no longer draws.
 * Identifiers are dropped for the same reason a fold of case is safe here and
 * not in the file at large: a constant called `TEMPERATURE` is not the word
 * `Temperature` on a row.
 *
 * A template is read as the pieces between its substitutions rather than whole,
 * so a line that only looks continuous because a slot was skipped over cannot
 * match. That is what lets a curated sentence such as the one a waiting plant
 * draws be recognised by the half in front of its first slot.
 *
 * @param source - The module's own text.
 * @returns Each literal, with the escapes a piece of copy carries resolved,
 *   which is what the parser hands back.
 */
export function linesWrittenIn(source: string): readonly string[] {
  const written: string[] = [];
  readTheCopy(parsed(source), written);
  return written;
}

/**
 * A module, read the once.
 *
 * @param source - Its text.
 * @returns The parsed file.
 */
function parsed(source: string): ts.SourceFile {
  return ts.createSourceFile(PARSED_AS, source, ts.ScriptTarget.Latest, false, ts.ScriptKind.TSX);
}

/** What a module imports under one name. */
interface Imported {
  /** The request as the module wrote it. */
  readonly request: string;
  /** The name in the module it asks for, or `*` for the whole of it. */
  readonly name: string;
}

/** One top-level declaration, read for everything this module asks of it. */
interface Declared {
  /** The copy under it, which is what a surface's line is matched against. */
  readonly copy: readonly string[];
  /** The names under it, which is what reaching it reaches. */
  readonly mentions: readonly string[];
}

/** A module, read for what it declares and what it takes from elsewhere. */
interface ModuleFacts {
  /** Each top-level declaration, by the name it is declared under. */
  readonly declares: ReadonlyMap<string, Declared>;
  /** Each name it takes from another module. */
  readonly takes: ReadonlyMap<string, Imported>;
  /** Each name it passes on from another module, by the name it passes it on as. */
  readonly passesOn: ReadonlyMap<string, Imported>;
  /** The modules it passes on whole, which name nothing to follow. */
  readonly passesOnEverythingFrom: readonly string[];
}

/** What a default export is named, which is the name an importer asks for. */
const DEFAULT = 'default';

/** What a namespace import asks for, which is the module rather than a name in it. */
const EVERYTHING = '*';

/**
 * Adds one declaration under the name it is declared as, read for its copy and
 * for the names it mentions.
 *
 * Both are taken here, at the one point the parsed node is in hand, so the tree
 * itself is never kept: a module is parsed once, answers both questions, and the
 * nodes are let go of. The generated season is one declaration of two hundred
 * thousand characters, and holding its tree for every module the walk touches is
 * the difference between a check that costs seconds and one that costs a
 * gigabyte.
 *
 * @param declares - What has been collected so far.
 * @param name - The name.
 * @param node - The declaration.
 */
function declare(declares: Map<string, Declared>, name: string, node: ts.Node): void {
  const copy: string[] = [];
  readTheCopy(node, copy);
  const already = declares.get(name);
  const mentions = namesMentionedBy(node);
  if (already === undefined) declares.set(name, { copy, mentions });
  else {
    declares.set(name, {
      copy: [...already.copy, ...copy],
      mentions: [...already.mentions, ...mentions],
    });
  }
}

/**
 * Reads the named half of an import into what the module takes.
 *
 * A namespace import takes the module whole, because the screen can reach any
 * name on it without writing that name down here.
 *
 * @param bindings - The names it takes, or the one name it takes them all under.
 * @param request - The module it asks.
 * @param takes - What has been collected so far, added to by this.
 */
function readImportedNames(
  bindings: ts.NamedImportBindings,
  request: string,
  takes: Map<string, Imported>,
): void {
  if (ts.isNamespaceImport(bindings)) {
    takes.set(bindings.name.text, { request, name: EVERYTHING });
    return;
  }
  for (const element of bindings.elements) {
    if (element.isTypeOnly) continue;
    takes.set(element.name.text, { request, name: (element.propertyName ?? element.name).text });
  }
}

/**
 * Reads one import statement into what the module takes.
 *
 * @param statement - The import.
 * @param request - The module it asks.
 * @param takes - What has been collected so far, added to by this.
 */
function readImport(
  statement: ts.ImportDeclaration,
  request: string,
  takes: Map<string, Imported>,
): void {
  const clause = statement.importClause;
  // A type is erased before the bundle is written, so it draws nothing and
  // reaching one would let a name that is only a shape vouch for a line. The
  // phase rather than the deprecated flag, and only the type phase: a deferred
  // import is a value import that is evaluated late, so it still draws.
  if (clause === undefined || clause.phaseModifier === ts.SyntaxKind.TypeKeyword) return;
  if (clause.name !== undefined) takes.set(clause.name.text, { request, name: DEFAULT });
  const bindings = clause.namedBindings;
  if (bindings !== undefined) readImportedNames(bindings, request, takes);
}

/**
 * The module an export statement names, where it names one at all.
 *
 * @param statement - The export.
 * @returns The request it makes, or `undefined` where it names no module.
 */
function moduleNamedBy(statement: ts.ExportDeclaration): string | undefined {
  const specifier = statement.moduleSpecifier;
  if (specifier === undefined || !ts.isStringLiteral(specifier)) return undefined;
  return specifier.text;
}

/**
 * Reads the named half of a re-export into what the module passes on.
 *
 * @param elements - The names it re-exports.
 * @param request - The module they come from.
 * @param passesOn - What has been collected so far, added to by this.
 */
function readReExports(
  elements: readonly ts.ExportSpecifier[],
  request: string,
  passesOn: Map<string, Imported>,
): void {
  for (const element of elements) {
    if (element.isTypeOnly) continue;
    passesOn.set(element.name.text, { request, name: (element.propertyName ?? element.name).text });
  }
}

/**
 * Reads one export statement into what the module passes on.
 *
 * @param statement - The export.
 * @param facts - What has been collected so far, added to by this.
 */
function readExport(
  statement: ts.ExportDeclaration,
  facts: {
    readonly passesOn: Map<string, Imported>;
    readonly passesOnEverythingFrom: string[];
  },
): void {
  if (statement.isTypeOnly) return;
  const request = moduleNamedBy(statement);
  const clause = statement.exportClause;
  // A bare re-export names nothing to follow, so the module goes on whole.
  if (clause === undefined) {
    if (request !== undefined) facts.passesOnEverythingFrom.push(request);
    return;
  }
  // `export { A }` with no module names a declaration in this one, which is
  // already collected under its own name and needs nothing passed on.
  if (request === undefined || !ts.isNamedExports(clause)) return;
  readReExports(clause.elements, request, facts.passesOn);
}

/**
 * Reads a statement that names another module into what this one takes from it.
 *
 * @param statement - The statement.
 * @param facts - What has been collected so far, added to by this.
 * @returns Whether the statement was one of those, so the caller can stop.
 */
function readWhatItTakes(
  statement: ts.Statement,
  facts: {
    readonly takes: Map<string, Imported>;
    readonly passesOn: Map<string, Imported>;
    readonly passesOnEverythingFrom: string[];
  },
): boolean {
  if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
    readImport(statement, statement.moduleSpecifier.text, facts.takes);
    return true;
  }
  if (ts.isExportDeclaration(statement)) {
    readExport(statement, facts);
    return true;
  }
  return false;
}

/**
 * Reads a variable statement into what the module declares.
 *
 * One statement can declare more than one name, both because it can hold more
 * than one declaration and because a declaration can take a value apart.
 *
 * @param statement - The variable statement.
 * @param declares - What has been collected so far, added to by this.
 */
function readDeclaredVariables(
  statement: ts.VariableStatement,
  declares: Map<string, Declared>,
): void {
  for (const declaration of statement.declarationList.declarations) {
    for (const name of namesBoundBy(declaration.name)) declare(declares, name, declaration);
  }
}

/**
 * Reads a statement that declares a name into what this module declares.
 *
 * A statement that declares nothing leaves the map alone, which is every other
 * kind of statement a module can hold.
 *
 * @param statement - The statement.
 * @param declares - What has been collected so far, added to by this.
 */
function readWhatItDeclares(statement: ts.Statement, declares: Map<string, Declared>): void {
  if (ts.isExportAssignment(statement)) {
    declare(declares, DEFAULT, statement.expression);
    return;
  }
  if (ts.isVariableStatement(statement)) {
    readDeclaredVariables(statement, declares);
    return;
  }
  if (ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) {
    declare(declares, statement.name?.text ?? DEFAULT, statement);
  }
}

/**
 * Reads one statement of a module into what it declares and what it takes.
 *
 * Those are the two halves and a statement is in one of them: it brings a name
 * in from another module, or it declares one here.
 *
 * @param statement - The statement.
 * @param facts - What has been collected so far, added to by this.
 */
function readStatement(
  statement: ts.Statement,
  facts: {
    readonly declares: Map<string, Declared>;
    readonly takes: Map<string, Imported>;
    readonly passesOn: Map<string, Imported>;
    readonly passesOnEverythingFrom: string[];
  },
): void {
  if (readWhatItTakes(statement, facts)) return;
  readWhatItDeclares(statement, facts.declares);
}

/**
 * The names one binding pattern binds, which is one for a plain name and as many
 * as it takes apart for a pattern.
 *
 * @param name - The binding name or pattern.
 * @returns Every name it binds.
 */
function namesBoundBy(name: ts.BindingName): readonly string[] {
  if (ts.isIdentifier(name)) return [name.text];
  const bound: string[] = [];
  const walk = (node: ts.Node): void => {
    if (ts.isBindingElement(node)) bound.push(...namesBoundBy(node.name));
    else ts.forEachChild(node, walk);
  };
  ts.forEachChild(name, walk);
  return bound;
}

/**
 * Every module already read, by its own text.
 *
 * The reading is a pure function of the source, so two readers handing over the
 * same module answer out of one parse. That is what keeps a test case that
 * overlays one module from paying to parse the app again, and the harness runs
 * in a process that lives for one run.
 */
const ALREADY_READ = new Map<string, ModuleFacts>();

/**
 * What a module declares, takes and passes on.
 *
 * @param source - The module's own text.
 * @returns Its facts.
 */
function factsOf(source: string): ModuleFacts {
  const already = ALREADY_READ.get(source);
  if (already !== undefined) return already;
  const read = readTheModule(source);
  ALREADY_READ.set(source, read);
  return read;
}

/**
 * What a module declares, takes and passes on, read rather than remembered.
 *
 * @param source - The module's own text.
 * @returns Its facts.
 */
function readTheModule(source: string): ModuleFacts {
  const declares = new Map<string, Declared>();
  const takes = new Map<string, Imported>();
  const passesOn = new Map<string, Imported>();
  const passesOnEverythingFrom: string[] = [];
  for (const statement of parsed(source).statements) {
    readStatement(statement, { declares, takes, passesOn, passesOnEverythingFrom });
  }
  return { declares, takes, passesOn, passesOnEverythingFrom };
}

/**
 * The names one declaration mentions, which is what reaching it reaches.
 *
 * The names and nothing that only looks like one. A property after a dot, the
 * key of a pair and the name of an attribute are all identifiers to the parser
 * and none of them can be a binding: `theme.garden` mentions `theme` alone, so a
 * module that exports something called `garden` is not reached by it.
 *
 * @param node - The declaration.
 * @returns Every name under it.
 */
function namesMentionedBy(node: ts.Node): readonly string[] {
  const mentioned: string[] = [];
  const walk = (inner: ts.Node): void => {
    if (ts.isPropertyAccessExpression(inner)) {
      walk(inner.expression);
      return;
    }
    if (ts.isQualifiedName(inner)) {
      walk(inner.left);
      return;
    }
    if (ts.isPropertyAssignment(inner)) {
      if (ts.isComputedPropertyName(inner.name)) walk(inner.name);
      walk(inner.initializer);
      return;
    }
    if (ts.isJsxAttribute(inner)) {
      if (inner.initializer !== undefined) walk(inner.initializer);
      return;
    }
    if (ts.isIdentifier(inner)) {
      mentioned.push(inner.text);
      return;
    }
    ts.forEachChild(inner, walk);
  };
  ts.forEachChild(node, walk);
  return mentioned;
}

/**
 * The module a request lands on, resolved the way the harness's own bundler
 * resolves it.
 *
 * Three steps, and each is Metro's: a request written for the published package
 * loses its `.js`, the extension the app leaves off is put back, and a stand-in
 * beside the module replaces it unless the request named the file outright,
 * which is how a stand-in reaches the module it stands in for.
 * `apps/app/metro.config.js` is the original and says why each step is there.
 *
 * @param from - The module that wrote the request.
 * @param request - The request as it wrote it.
 * @param read - How a module is read.
 * @returns The module it lands on, or null where it leaves the app or lands on
 *   nothing.
 */
export function moduleRequested(from: string, request: string, read: ReadModule): string | null {
  if (!request.startsWith('.')) return null;
  const namesItsOwnFile = EXTENSIONS.some((extension) => request.endsWith(extension));
  const asked = request.endsWith(WRITTEN) ? request.slice(0, -WRITTEN.length) : request;
  const base = normalize(join(dirname(from), asked));
  const landed = [
    ...(namesItsOwnFile ? [base] : []),
    ...EXTENSIONS.map((extension) => `${base}${extension}`),
    ...EXTENSIONS.map((extension) => `${base}/index${extension}`),
  ].find((candidate) => read(candidate) !== null);
  if (landed === undefined) return null;
  if (namesItsOwnFile) return landed;
  const extension = EXTENSIONS.find((candidate) => landed.endsWith(candidate));
  if (extension === undefined) return landed;
  const standIn = `${landed.slice(0, -extension.length)}${STAND_IN}${extension}`;
  return read(standIn) === null ? landed : standIn;
}

/** Answers what one binding reaches, reading and parsing each module the once. */
export type ReachedFrom = (entry: Binding) => ReadonlySet<string>;

/** Where one binding leads, resolved once and then read as many times as asked. */
interface Edges {
  /** The bindings it names. */
  readonly toBindings: readonly Binding[];
  /** The modules it takes whole, which a namespace import and a bare re-export do. */
  readonly toWholeModules: readonly string[];
}

/** Nothing to follow, which is what a module the walk cannot read leads to. */
const NOWHERE: Edges = { toBindings: [], toWholeModules: [] };

/**
 * A reader of the app's import graph.
 *
 * Every module is read and parsed on its first mention and never again, and so
 * is every binding's own list of what it leads to, because the catalogue's
 * sixty-five surfaces stand on about twenty screens and the largest of those
 * reaches most of the app. Without that second cache the generated season, which
 * is one declaration of two hundred thousand characters, is walked once per
 * screen rather than once.
 *
 * @param read - How a module is read.
 * @returns What each binding reaches, as the names `bindingNamed` writes.
 */
export function whatEachScreenReaches(read: ReadModule): ReachedFrom {
  const sources = new Map<string, string | null>();
  const facts = new Map<string, ModuleFacts | null>();
  const edges = new Map<string, Edges>();
  const wholeModules = new Map<string, Edges>();
  const answered = new Map<string, ReadonlySet<string>>();

  // Resolution asks for a module to find out whether it is there, and it asks
  // for up to five of them per request, so a reader handed straight to it reads
  // the whole app several times over. Measured before this cache: one screen
  // read 1083 files and twenty-nine megabytes for an app of three.
  const readOnce: ReadModule = (module) => {
    const already = sources.get(module);
    if (already !== undefined) return already;
    const source = read(module);
    sources.set(module, source);
    return source;
  };

  const factsFor = (module: string): ModuleFacts | null => {
    const already = facts.get(module);
    if (already !== undefined) return already;
    const source = readOnce(module);
    const found = source === null ? null : factsOf(source);
    facts.set(module, found);
    return found;
  };

  const led = (from: string, taken: Imported, into: Edges): Edges => {
    const further = moduleRequested(from, taken.request, readOnce);
    if (further === null) return into;
    if (taken.name === EVERYTHING)
      return { ...into, toWholeModules: [...into.toWholeModules, further] };
    return { ...into, toBindings: [...into.toBindings, { module: further, name: taken.name }] };
  };

  const wholeOf = (module: string): Edges => {
    const already = wholeModules.get(module);
    if (already !== undefined) return already;
    const found = factsFor(module);
    if (found === null) return NOWHERE;
    const names = [...found.declares.keys(), ...found.passesOn.keys()];
    let out: Edges = { toBindings: names.map((name) => ({ module, name })), toWholeModules: [] };
    for (const request of found.passesOnEverythingFrom) {
      out = led(module, { request, name: EVERYTHING }, out);
    }
    wholeModules.set(module, out);
    return out;
  };

  // A name the module does not declare is one it took from somewhere else, or
  // one a bare re-export answers for without naming it.
  const edgesTakingTheName = (module: string, found: ModuleFacts, name: string): Edges => {
    const taken = found.takes.get(name) ?? found.passesOn.get(name);
    if (taken !== undefined) return led(module, taken, NOWHERE);
    let out: Edges = NOWHERE;
    for (const request of found.passesOnEverythingFrom) {
      out = led(module, { request, name }, out);
    }
    return out;
  };

  // A name the module does declare reaches what its own declarations mention: a
  // declaration beside it, or a name it took from another module. A mention that
  // is neither is a global or a parameter and leads nowhere.
  const edgesMentionedBy = (
    module: string,
    found: ModuleFacts,
    mentions: readonly string[],
  ): Edges => {
    let out: Edges = NOWHERE;
    for (const name of new Set(mentions)) {
      if (found.declares.has(name)) {
        out = { ...out, toBindings: [...out.toBindings, { module, name }] };
        continue;
      }
      const taken = found.takes.get(name);
      if (taken !== undefined) out = led(module, taken, out);
    }
    return out;
  };

  const edgesFrom = (binding: Binding): Edges => {
    const named = bindingNamed(binding);
    const already = edges.get(named);
    if (already !== undefined) return already;
    const found = factsFor(binding.module);
    if (found === null) return NOWHERE;
    const declarations = found.declares.get(binding.name);
    const out =
      declarations === undefined
        ? edgesTakingTheName(binding.module, found, binding.name)
        : edgesMentionedBy(binding.module, found, declarations.mentions);
    edges.set(named, out);
    return out;
  };

  const walk = (entry: Binding): ReadonlySet<string> => {
    const reached = new Set<string>();
    const whole = new Set<string>();
    const waitingBindings: Binding[] = [entry];
    const waitingModules: string[] = [];
    const take = (out: Edges): void => {
      waitingBindings.push(...out.toBindings);
      waitingModules.push(...out.toWholeModules);
    };
    while (waitingBindings.length > 0 || waitingModules.length > 0) {
      const module = waitingModules.pop();
      if (module !== undefined) {
        if (!whole.has(module)) {
          whole.add(module);
          take(wholeOf(module));
        }
        continue;
      }
      const binding = waitingBindings.pop();
      if (binding === undefined) break;
      const named = bindingNamed(binding);
      if (reached.has(named)) continue;
      reached.add(named);
      take(edgesFrom(binding));
    }
    return reached;
  };

  return (entry) => {
    const named = bindingNamed(entry);
    const already = answered.get(named);
    if (already !== undefined) return already;
    const reached = walk(entry);
    answered.set(named, reached);
    return reached;
  };
}

/**
 * The copy each of a module's own declarations writes.
 *
 * The same reading `linesWrittenIn` takes of the module whole, kept one
 * declaration at a time, so the question can be which declaration writes a line
 * rather than whether the module does. That is the difference between a claim
 * bound to the screen and a claim bound to the file: `onboarding/copy.ts` writes
 * `HOW_MANY` for the counting screen and `LOCATION_PROMISE` for the place
 * question, and a screen that reaches one of them reaches neither the other nor
 * the file.
 *
 * @param source - The module's own text.
 * @returns The copy under each top-level declaration, by its name.
 */
export function copyByBinding(source: string): ReadonlyMap<string, readonly string[]> {
  const copy = new Map<string, readonly string[]>();
  for (const [name, declared] of factsOf(source).declares) copy.set(name, declared.copy);
  return copy;
}

/**
 * The bindings of a module that write one line.
 *
 * The same fold and the same whole-piece rule the catalogue's claim is held to,
 * asked one declaration at a time.
 *
 * @param copy - The copy each of that module's declarations writes.
 * @param line - The line.
 * @param partOfALine - Whether the line is deliberately part of a longer piece.
 * @returns Every name in that module whose declaration writes it.
 */
export function bindingsWriting(
  copy: ReadonlyMap<string, readonly string[]>,
  line: string,
  partOfALine: boolean,
): readonly string[] {
  const looked = folded(line);
  const writing: string[] = [];
  for (const [name, pieces] of copy) {
    const writes = pieces.some((piece) =>
      partOfALine ? folded(piece).includes(looked) : folded(piece) === looked,
    );
    if (writes) writing.push(name);
  }
  return writing;
}

/**
 * A piece of copy and a line, folded so the two can be compared.
 *
 * Case, because a design system name comes back off the page as its own copy
 * while the label is drawn in capitals, and folding it is what lets a catalogue
 * state the copy. The ends, because a piece beside a template's slot carries the
 * space that separates it from the value.
 *
 * @param text - Either of them.
 * @returns It, folded.
 */
export function folded(text: string): string {
  return text.trim().toLowerCase();
}
