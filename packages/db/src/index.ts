export { byMigrationOrder, loadMigrations, loadAuthShim } from './migrations.js';
export type { Migration } from './migrations.js';
export { createProbeDatabase, runProbes, formatProbeReport } from './probes.js';
export type { ProbeReport, ProbeResult, ProbeExpectation } from './probes.js';
export {
  CLIENT_ROLES,
  runsWithInvokerRights,
  viewsThatBypassRowLevelSecurity,
} from './reachable-through-a-view.js';
export type {
  ViewLeak,
  ViewReach,
  WithheldTable,
  WithholdingReason,
} from './reachable-through-a-view.js';
export {
  compareSchemas,
  isBehindTheSchema,
  lackedFactCount,
  readSchemaFromMigrations,
  readSchemaShape,
  SCHEMA_QUESTIONS,
} from './schema.js';
export type {
  SchemaComparison,
  SchemaExtra,
  SchemaGap,
  SchemaQuestion,
  SchemaShape,
  UnrepairableFacts,
} from './schema.js';
