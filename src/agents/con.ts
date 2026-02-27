import type { Options } from '@anthropic-ai/claude-agent-sdk'
import type { DebateRound } from '../types'
import { buildConPrompt, buildConSystemPrompt } from './prompts'

export interface AgentQueryParams {
  prompt: string
  options: Options
}

/**
 * Build query parameters for the CON agent.
 */
export function createConQuery(
  topic: string,
  round: number,
  proArgument: string,
  history: DebateRound[],
  model: string,
): AgentQueryParams {
  return {
    prompt: buildConPrompt(topic, round, proArgument, history),
    options: {
      model,
      systemPrompt: buildConSystemPrompt(),
      allowedTools: [],
      maxTurns: 1,
      permissionMode: 'plan',
    },
  }
}
