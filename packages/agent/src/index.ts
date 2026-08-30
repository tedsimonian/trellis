/**
 * The AI layer, and the only place in this repository that names a model.
 *
 * Three layers, and the boundary between them is what makes the rule testable.
 * A call site names a *purpose* and gets back a `Result`. The router turns a
 * purpose into a model, using the registry in `data/models` and the capability
 * contract. The adapter is the one directory allowed to import a provider SDK,
 * which ESLint enforces rather than hopes for.
 *
 * Nothing here throws for a model-side failure. A provider outage, a capability
 * shortfall and a schema violation are all expected business outcomes in this
 * product, and every one of them arrives at the caller as a stated failure with
 * an `agent_runs` row beside it.
 *
 * The adapter's own module is exported so the probe command can build one,
 * because probing is the one job that is about the transport. What is not
 * exported anywhere is a provider SDK type: the adapter's interface is this
 * package's own, so a caller holding one still cannot name `ai` or a provider.
 */

export * from './adapters/gateway.js';
export * from './capabilities.js';
export * from './catalogue.js';
export * from './gardener-text.js';
export * from './judgement.js';
export * from './layer.js';
export * from './load.js';
export * from './pass.js';
export * from './ports.js';
export * from './probe.js';
export * from './prompt.js';
export * from './registry.js';
export * from './review.js';
export * from './router.js';
export * from './usage.js';
export * from './weather-clause.js';
