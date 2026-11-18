import path from 'node:path';

import { REPO_ROOT } from '@trellis/config';
import ts from 'typescript';

const APP_TSCONFIG = path.join(REPO_ROOT, 'apps/app/tsconfig.json');

const WIRE_FILE = path.join(REPO_ROOT, 'apps/app/src/model/wire-season.ts');

const KEYS_FILE = path.join(REPO_ROOT, 'apps/app/src/device/device-keys.ts');

const STORED_TYPE = 'WireSeededSeason';

const KEY_NAME = 'SEASON_KEY';

const INDENT = '  ';

const WIRE_PRIMITIVE = ts.TypeFlags.StringLike | ts.TypeFlags.NumberLike | ts.TypeFlags.BooleanLike;

const NAMED_DECLARATION = ts.SymbolFlags.Interface | ts.SymbolFlags.Class;

type Lines = readonly string[];

interface Walk {
  readonly program: ts.Program;
  readonly checker: ts.TypeChecker;
  readonly open: ReadonlySet<ts.Type>;
}

export interface StoredSeason {
  readonly seasonKey: string;
  readonly shape: readonly string[];
}

function appProgram(): ts.Program {
  const config = ts.readConfigFile(APP_TSCONFIG, (file) => ts.sys.readFile(file));
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, path.dirname(APP_TSCONFIG));
  return ts.createProgram({ rootNames: [WIRE_FILE, KEYS_FILE], options: parsed.options });
}

function exportsOf(program: ts.Program, file: string): readonly ts.Symbol[] {
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file);
  const module = source === undefined ? undefined : checker.getSymbolAtLocation(source);
  return module === undefined ? [] : checker.getExportsOfModule(module);
}

function exportedSymbol(program: ts.Program, file: string, name: string): ts.Symbol {
  const found = exportsOf(program, file).find((one) => one.name === name);
  if (found === undefined) {
    throw new Error(
      `${path.relative(REPO_ROOT, file)} no longer exports ${name}. Teach tools/season-key/src/shape.ts where it went.`,
    );
  }
  return found;
}

function seasonKeyIn(program: ts.Program): string {
  const key = exportedSymbol(program, KEYS_FILE, KEY_NAME);
  const type = program.getTypeChecker().getTypeOfSymbol(key);
  if (!type.isStringLiteral()) throw new Error(`${KEY_NAME} is no longer one string literal.`);
  return type.value;
}

function inCodeUnitOrder(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}

function indented(lines: Lines): Lines {
  return lines.map((line) => `${INDENT}${line}`);
}

function attached(prefix: string, lines: Lines, suffix = ''): Lines {
  const last = lines.length - 1;
  return lines.map(
    (line, index) => `${index === 0 ? prefix : ''}${line}${index === last ? suffix : ''}`,
  );
}

function isOptional(property: ts.Symbol): boolean {
  return (property.getFlags() & ts.SymbolFlags.Optional) !== 0;
}

function isLibraryClass(type: ts.Type, walk: Walk): boolean {
  const symbol = type.getSymbol();
  if (symbol === undefined || (symbol.getFlags() & NAMED_DECLARATION) === 0) return false;
  return (symbol.getDeclarations() ?? []).every((one) =>
    walk.program.isSourceFileDefaultLibrary(one.getSourceFile()),
  );
}

function wirePrimitivesOf(type: ts.Type): readonly ts.Type[] {
  if (!type.isIntersection()) return [];
  return type.types.filter((one) => (one.getFlags() & WIRE_PRIMITIVE) !== 0);
}

function isComposite(type: ts.Type): boolean {
  return (type.getFlags() & ts.TypeFlags.Object) !== 0 || type.isIntersection();
}

function membersLines(members: readonly ts.Type[], walk: Walk): Lines {
  const shapes = members.map((member) => shapeOf(member, walk));
  if (shapes.length === 1) return shapes.flat();
  if (shapes.every((lines) => lines.length === 1)) return [shapes.flat().sort().join(' | ')];
  return shapes
    .map((lines) => attached('| ', lines))
    .sort((left, right) => inCodeUnitOrder(left.join('\n'), right.join('\n')))
    .flat();
}

function propertyTypes(property: ts.Symbol, walk: Walk): readonly ts.Type[] {
  const type = walk.checker.getTypeOfSymbol(property);
  const members = type.isUnion() ? type.types : [type];
  if (!isOptional(property)) return members;
  return members.filter((one) => (one.getFlags() & ts.TypeFlags.Undefined) === 0);
}

function propertyLines(property: ts.Symbol, walk: Walk): Lines {
  const name = `${walk.checker.symbolToString(property)}${isOptional(property) ? '?' : ''}: `;
  return attached(name, membersLines(propertyTypes(property, walk), walk));
}

function objectLines(type: ts.Type, walk: Walk): Lines {
  const inner: Walk = { ...walk, open: new Set([...walk.open, type]) };
  const indexes = walk.checker
    .getIndexInfosOfType(type)
    .flatMap((info) =>
      attached(`[key: ${walk.checker.typeToString(info.keyType)}]: `, shapeOf(info.type, inner)),
    );
  const properties = [...walk.checker.getPropertiesOfType(type)]
    .sort((left, right) => inCodeUnitOrder(left.name, right.name))
    .flatMap((property) => propertyLines(property, inner));
  const members = [...indexes, ...properties];
  return members.length === 0 ? ['{}'] : ['{', ...indented(members), '}'];
}

function arrayLines(array: ts.TypeReference, walk: Walk): Lines {
  const [element = walk.checker.getUnknownType()] = walk.checker.getTypeArguments(array);
  const lines = shapeOf(element, walk);
  if (!element.isUnion()) return attached('', lines, '[]');
  return lines.length === 1 ? attached('(', lines, ')[]') : ['(', ...indented(lines), ')[]'];
}

function compositeLines(type: ts.Type, walk: Walk): Lines {
  if (walk.checker.isArrayType(type)) return arrayLines(type as ts.TypeReference, walk);
  if (walk.open.has(type)) return [`<recursive ${walk.checker.typeToString(type)}>`];
  if (isLibraryClass(type, walk)) return [walk.checker.typeToString(type)];
  return objectLines(type, walk);
}

function shapeOf(type: ts.Type, walk: Walk): Lines {
  if (type.isUnion()) return membersLines(type.types, walk);
  const primitives = wirePrimitivesOf(type);
  if (primitives.length > 0) return membersLines(primitives, walk);
  return isComposite(type) ? compositeLines(type, walk) : [walk.checker.typeToString(type)];
}

/**
 * Reads `SEASON_KEY` and the shape of the season the phone stores under it. The shape lists every
 * field the stored JSON carries, sorted, with a brand dropped: a branded string is a string on the
 * wire.
 */
export function readStoredSeason(): StoredSeason {
  const program = appProgram();
  const checker = program.getTypeChecker();
  const stored = checker.getDeclaredTypeOfSymbol(exportedSymbol(program, WIRE_FILE, STORED_TYPE));
  return {
    seasonKey: seasonKeyIn(program),
    shape: shapeOf(stored, { program, checker, open: new Set() }),
  };
}
