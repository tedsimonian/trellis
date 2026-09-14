import { formatArtefact, type GeneratedArtefact } from '@trellis/artefacts';

import { catchUpSql, planCatchUp, type ShippedEnums } from './catch-up.js';
import { banner, docBlock, sqlComment } from './prose.js';

import type { EnumSource } from './enum-source.js';

function toPascalCase(name: string): string {
  return name
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

function toCamelCase(name: string): string {
  const pascal = toPascalCase(name);
  return pascal.charAt(0).toLowerCase() + pascal.slice(1);
}

function toConstantCase(name: string): string {
  return name.toUpperCase().replace(/[^A-Z0-9]+/g, '_');
}

function literal(source: EnumSource, value: string | number): string {
  return source.value_type === 'integer' ? String(value) : `'${String(value)}'`;
}

function generateDomainEnums(sources: readonly EnumSource[]): GeneratedArtefact {
  const parts: string[] = [banner('//'), '', "import { z } from 'zod';", ''];

  for (const source of sources) {
    const pascal = toPascalCase(source.name);
    const camel = toCamelCase(source.name);
    const constant = toConstantCase(source.name);
    const values = source.values.map((entry) => literal(source, entry.value));

    parts.push(docBlock(source.summary));
    parts.push(`export const ${constant}_VALUES = [${values.join(', ')}] as const;`);
    parts.push('');
    parts.push(`export type ${pascal} = (typeof ${constant}_VALUES)[number];`);
    parts.push('');
    if (source.value_type === 'integer') {
      const literals = values.map((value) => `z.literal(${value})`).join(', ');
      parts.push(`export const ${camel}Schema = z.union([${literals}]);`);
    } else {
      parts.push(`export const ${camel}Schema = z.enum(${constant}_VALUES);`);
    }
    parts.push('');
  }

  parts.push('/** Everything the linter and the schema generators need about a vocabulary. */');
  parts.push('export interface EnumDefinition {');
  parts.push('  readonly name: string;');
  parts.push("  readonly scope: 'crop' | 'database' | 'engine' | 'shared';");
  parts.push("  readonly valueType: 'string' | 'integer';");
  parts.push('  readonly postgresType: string | null;');
  parts.push('  readonly ordered: boolean;');
  parts.push('  readonly summary: string;');
  parts.push('  readonly values: readonly EnumValueDefinition[];');
  parts.push('}');
  parts.push('');
  parts.push('/** One value, with the prose that justifies its existence. */');
  parts.push('export interface EnumValueDefinition {');
  parts.push('  readonly value: string | number;');
  parts.push('  readonly rationale: string;');
  parts.push('  /** Present when the value is declared but no curated record uses it yet. */');
  parts.push('  readonly reserved: string | null;');
  parts.push('}');
  parts.push('');
  parts.push('/**');
  parts.push(' * Every enumeration, keyed by name.');
  parts.push(' *');
  parts.push(' * The cross-crop consistency linter reads this to check that every declared');
  parts.push(' * value is either used by a record or carries a written reserved note.');
  parts.push(' */');
  parts.push('export const ENUM_DEFINITIONS: Readonly<Record<string, EnumDefinition>> = {');
  for (const source of sources) {
    parts.push(`  ${source.name}: {`);
    parts.push(`    name: '${source.name}',`);
    parts.push(`    scope: '${source.scope}',`);
    parts.push(`    valueType: '${source.value_type}',`);
    parts.push(
      `    postgresType: ${source.postgres_type === null ? 'null' : `'${source.postgres_type}'`},`,
    );
    parts.push(`    ordered: ${String(source.ordered)},`);
    parts.push(`    summary: ${JSON.stringify(source.summary.replace(/\s+/g, ' ').trim())},`);
    parts.push('    values: [');
    for (const entry of source.values) {
      const reserved =
        entry.reserved === undefined
          ? 'null'
          : JSON.stringify(entry.reserved.replace(/\s+/g, ' ').trim());
      parts.push(
        `      { value: ${literal(source, entry.value)}, rationale: ${JSON.stringify(
          entry.rationale.replace(/\s+/g, ' ').trim(),
        )}, reserved: ${reserved} },`,
      );
    }
    parts.push('    ],');
    parts.push('  },');
  }
  parts.push('};');
  parts.push('');

  return { path: 'packages/domain/src/generated/enums.ts', contents: parts.join('\n') };
}

function generatePostgresEnums(sources: readonly EnumSource[]): GeneratedArtefact {
  const parts: string[] = [banner('--'), ''];

  for (const source of sources) {
    if (source.postgres_type === null) {
      continue;
    }
    parts.push(sqlComment(source.summary));
    const values = source.values.map((entry) => `  '${String(entry.value)}'`).join(',\n');
    parts.push(`CREATE TYPE ${source.postgres_type} AS ENUM (\n${values}\n);`);
    parts.push('');
  }

  return { path: 'supabase/migrations/0001_enums.sql', contents: parts.join('\n') };
}

/** No structured-output provider enforces a numeric bound, so one in a schema is stripped before the request is sent. */
function generateJsonSchemaEnums(sources: readonly EnumSource[]): GeneratedArtefact {
  const defs: Record<string, unknown> = {};
  for (const source of sources) {
    defs[source.name] = {
      description: source.summary.replace(/\s+/g, ' ').trim(),
      type: source.value_type === 'integer' ? 'integer' : 'string',
      enum: source.values.map((entry) => entry.value),
    };
  }

  const contents = [
    banner('//'),
    '',
    '/**',
    ' * JSON Schema `$defs` for every closed vocabulary, for use as structured-model',
    ' * output constraints. Referenced as `{ "$ref": "#/$defs/<name>" }`.',
    ' */',
    `export const ENUM_JSON_SCHEMA_DEFS = ${JSON.stringify(defs, null, 2)} as const;`,
    '',
  ].join('\n');

  return { path: 'packages/domain/src/generated/enum-json-schema.ts', contents };
}

function generateShippedEnums(ledger: ShippedEnums): GeneratedArtefact {
  const parts: string[] = [
    banner('//'),
    '',
    "import type { ShippedEnums } from '../catch-up.js';",
    '',
    docBlock(
      `Every Postgres enum label a migration has put in front of a deployed
       database, in label order. Growing a vocabulary appends here and writes a
       numbered catch-up migration beside 0001_enums.sql; nothing else may
       change, because a label that has shipped cannot be removed or moved.`,
    ),
    'export const SHIPPED_ENUMS: ShippedEnums = {',
  ];

  for (const [type, values] of Object.entries(ledger)) {
    const labels = values.map((value) => `'${value}'`).join(', ');
    parts.push(`  ${type}: [${labels}],`);
  }

  parts.push('};', '');
  return { path: 'tools/codegen/src/generated/shipped-enums.ts', contents: parts.join('\n') };
}

export interface CatchUpContext {
  readonly shipped: ShippedEnums;
  readonly nextMigrationId: string;
}

export async function generateAll(
  sources: readonly EnumSource[],
  context: CatchUpContext,
): Promise<readonly GeneratedArtefact[]> {
  const plan = planCatchUp(sources, context.shipped);

  const artefacts = [
    generateDomainEnums(sources),
    generatePostgresEnums(sources),
    generateJsonSchemaEnums(sources),
    generateShippedEnums(plan.ledger),
  ];

  if (plan.steps.length > 0) {
    artefacts.push({
      path: `supabase/migrations/${context.nextMigrationId}_enum_catchup.sql`,
      contents: catchUpSql(plan.steps),
    });
  }

  return Promise.all(artefacts.map(formatArtefact));
}
