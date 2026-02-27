import type { Options } from '@anthropic-ai/claude-agent-sdk'
import type { DebateRound } from '../types'
import { buildProPrompt, buildProSystemPrompt } from './prompts'

export interface AgentQueryParams {
  prompt: string
  options: Options
}

/**
 * Build query parameters for the PRO agent.
 */
export function createProQuery(
  topic: string,
  round: number,
  history: DebateRound[],
  model: string,
): AgentQueryParams {
  return {
    prompt: buildProPrompt(topic, round, history),
    options: {
      model,
      systemPrompt: buildProSystemPrompt(),
      allowedTools: [],
      maxTurns: 1,
      permissionMode: 'plan',
    },
  }
}
