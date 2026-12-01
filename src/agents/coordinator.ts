/**
 * Pipeline coordinator: passes shared context to each agent, records inputs,
 * outputs, explanations and confidence, and logs inter-agent messages.
 */
import type {
  AgentId,
  AgentMessage,
  AgentStatusMap,
  PipelineContext,
  PipelineResults,
} from '../types';
import { AGENT_META } from '../utils/constants';
import { delay, type Agent, type AgentResult } from './types';
import { fusionAgent } from './01-fusion';
import { createInterpretationAgent } from './02-interpretation';
import { georeferencingAgent } from './03-georeferencing';
import { damageAgent } from './04-damage';
import { spatialAgent } from './05-spatial';
import { prioritisationAgent } from './06-prioritisation';
import { planningAgent } from './07-planning';
import { qaAgent } from './08-qa';

export interface CoordinatorCallbacks {
  onStatus: (id: AgentId, status: AgentStatusMap[AgentId]) => void;
  onMessage: (message: AgentMessage) => void;
  onProgress: (done: number, total: number) => void;
}

const STEP_DELAY_MS = 110;

export function buildAgents(): Agent<AgentId>[] {
  return [
    fusionAgent,
    createInterpretationAgent(),
    georeferencingAgent,
    damageAgent,
    spatialAgent,
    prioritisationAgent,
    planningAgent,
    qaAgent,
  ] as Agent<AgentId>[];
}

export function initialStatuses(): AgentStatusMap {
  const statuses = {} as AgentStatusMap;
  AGENT_META.forEach(({ id }) => {
    statuses[id] = { status: 'idle', confidence: 0, inputs: [], explanation: '', durationMs: 0 };
  });
  return statuses;
}

export async function runPipeline(
  context: PipelineContext,
  callbacks: CoordinatorCallbacks,
): Promise<{ results: PipelineResults; statuses: AgentStatusMap; messages: AgentMessage[] }> {
  const agents = buildAgents();
  const results: PipelineResults = { ...context.results };
  const statuses = initialStatuses();
  const messages: AgentMessage[] = [];
  const shared: PipelineContext = { ...context, results, messages };

  for (let i = 0; i < agents.length; i += 1) {
    const agent = agents[i];
    const started = performance.now();
    statuses[agent.id] = {
      status: 'running',
      confidence: 0,
      inputs: agent.inputs(shared),
      explanation: '',
      durationMs: 0,
    };
    callbacks.onStatus(agent.id, { ...statuses[agent.id] });
    const message: AgentMessage = {
      id: `msg-${i}`,
      from: 'coordinator',
      to: agent.id,
      topic: 'execute',
      detail: agent.inputs(shared).join(' | '),
      at: Date.now(),
    };
    messages.push(message);
    callbacks.onMessage(message);
    try {
      const result = await agent.run(shared) as AgentResult<AgentId>;
      (results as Record<string, unknown>)[agent.id] = result.output;
      statuses[agent.id] = {
        status: 'done',
        confidence: result.confidence,
        inputs: agent.inputs(shared),
        explanation: result.explanation,
        durationMs: Math.round(performance.now() - started),
      };
      const report: AgentMessage = {
        id: `msg-${i}-out`,
        from: agent.id,
        to: i < agents.length - 1 ? agents[i + 1].id : 'operator',
        topic: 'output',
        detail: `${agent.title} → confidence ${(result.confidence * 100).toFixed(0)}%`,
        at: Date.now(),
      };
      messages.push(report);
      callbacks.onMessage(report);
    } catch (error) {
      statuses[agent.id] = {
        status: 'error',
        confidence: 0,
        inputs: agent.inputs(shared),
        explanation: '',
        durationMs: Math.round(performance.now() - started),
        error: error instanceof Error ? error.message : String(error),
      };
    }
    callbacks.onStatus(agent.id, { ...statuses[agent.id] });
    callbacks.onProgress(i + 1, agents.length);
    await delay(STEP_DELAY_MS);
  }
  return { results, statuses, messages };
}

/** Live re-run of the two downstream agents when risk weights change. */
export async function recomputeDownstream(
  context: PipelineContext,
): Promise<{ prioritisation: PipelineContext['results']['prioritisation']; planning: PipelineContext['results']['planning'] }> {
  const shared: PipelineContext = { ...context, results: { ...context.results } };
  const priority = await prioritisationAgent.run(shared);
  (shared.results as Record<string, unknown>).prioritisation = priority.output;
  const plan = await planningAgent.run(shared);
  return { prioritisation: priority.output, planning: plan.output };
}
