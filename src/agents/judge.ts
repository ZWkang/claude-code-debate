import type { Options } from '@anthropic-ai/claude-agent-sdk'
import type { DebateRound } from '../types'
import {
  buildJudgeFinalPrompt,
  buildJudgeRoundPrompt,
  buildJudgeSystemPrompt,
} from './prompts'

export interface AgentQueryParams {
  prompt: string
  options: Options
}

/**
 * Build query parameters for the judge's round scoring.
 */
export function createJudgeRoundQuery(
  topic: string,
  round: number,
  proArgument: string,
  conArgument: string,
  model: string,
): AgentQueryParams {
  return {
    prompt: buildJudgeRoundPrompt(topic, round, proArgument, conArgument),
    options: {
      model,
      systemPrompt: buildJudgeSystemPrompt(),
      allowedTools: [],
      maxTurns: 1,
      permissionMode: 'plan',
    },
  }
}

/**
 * Build query parameters for the judge's final verdict.
 */
export function createJudgeFinalQuery(
  topic: string,
  rounds: DebateRound[],
  model: string,
): AgentQueryParams {
  return {
    prompt: buildJudgeFinalPrompt(topic, rounds),
    options: {
      model,
      systemPrompt: buildJudgeSystemPrompt(),
      allowedTools: [],
      maxTurns: 1,
      permissionMode: 'plan',
    },
  }
}
