import { createGatewayAdapter, type ModelAdapter } from './adapters/gateway.js';
import { loadModelRegistry, type ModelRegistry } from './load.js';
import type { TaskBatchReviewer, WeatherClauseWriter } from './ports.js';
import { createTaskBatchReviewer } from './review.js';
import { createWeatherClauseWriter } from './weather-clause.js';

export interface AgentLayer {
  readonly reviewer: TaskBatchReviewer;
  readonly clauseWriter: WeatherClauseWriter;
  readonly registry: ModelRegistry;
}

export interface AgentLayerOptions {
  readonly now: () => Date;
  readonly registry?: ModelRegistry;
  readonly adapter?: ModelAdapter;
}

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
