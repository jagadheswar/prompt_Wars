import type { AgentId, AgentOutputMap, PipelineContext } from '../types';

export interface AgentResult<K extends AgentId> {
  output: AgentOutputMap[K];
  explanation: string;
  confidence: number;
}

/** Every agent implements exactly this contract. */
export interface Agent<K extends AgentId> {
  readonly id: K;
  readonly title: string;
  inputs(context: PipelineContext): string[];
  run(context: PipelineContext): Promise<AgentResult<K>>;
}

export type AnyAgent = Agent<AgentId>;

export const delay = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));
