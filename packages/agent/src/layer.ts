import { createGatewayAdapter, type ModelAdapter } from './adapters/gateway.js';
import { loadModelRegistry, type ModelRegistry } from './load.js';
import type { TaskBatchReviewer, WeatherClauseWriter } from './ports.js';
import { createTaskBatchReviewer } from './review.js';
import { createWeatherClauseWriter } from './weather-clause.js';

/** Everything a caller gets, which is two ports and the registry they were routed from. */
export interface AgentLayer {
  readonly reviewer: TaskBatchReviewer;
  readonly clauseWriter: WeatherClauseWriter;
  /** Exposed so a caller can report which models a pass would use, not so it can route by hand. */
  readonly registry: ModelRegistry;
}

/** What building the layer needs from its caller. */
export interface AgentLayerOptions {
  /**
   * The clock, injected like every other clock read in this product.
   *
   * The layer runs on a schedule and writes a timestamped row per call, so
   * reading the wall clock inside it would make a pass unreproducible in
   * exactly the way plan section 16.2 forbids everywhere else.
   */
  readonly now: () => Date;
  /** The registry, when a caller has already loaded one. Read from `data/models` otherwise. */
  readonly registry?: ModelRegistry;
  /** The transport. The real gateway adapter unless a caller supplies another. */
  readonly adapter?: ModelAdapter;
}

/**
 * Builds the layer.
 *
 * The two ports share one registry and one adapter, because they share a
 * credential, a rate limit and a cost ceiling, and two copies of the registry
 * would let the two purposes disagree about which models exist.
 *
 * @param options - The clock, and optionally a registry and a transport.
 * @returns The two ports.
 */
export async function createAgentLayer(options: AgentLayerOptions): Promise<AgentLayer> {
  const registry = options.registry ?? (await loadModelRegistry());
  const adapter = options.adapter ?? createGatewayAdapter();
  const dependencies = { registry, adapter, now: options.now };
  return {
    reviewer: createTaskBatchReviewer(dependencies),
    clauseWriter: createWeatherClauseWriter(dependencies),
    registry,
  };
}
