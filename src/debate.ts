import type { Options } from '@anthropic-ai/claude-agent-sdk'
import type {
  Argument,
  DebateConfig,
  DebateEvent,
  DebateResult,
  DebateRound,
  FinalVerdict,
  RoundScore,
} from './types'
import process from 'node:process'
import { query } from '@anthropic-ai/claude-agent-sdk'
import {
  createConQuery,
  createJudgeFinalQuery,
  createJudgeRoundQuery,
  createProQuery,
  parseJudgeFinalResponse,
  parseJudgeRoundResponse,
} from './agents'
import { AgentExecutionError } from './utils/errors'

const MAX_RETRIES = 1

/**
 * Build the env vars to forward to the SDK query.
 * Includes ANTHROPIC_API_KEY and optionally ANTHROPIC_BASE_URL.
 */
function buildSdkEnv(config: DebateConfig): Record<string, string> {
  const env: Record<string, string> = {}
  if (process.env.ANTHROPIC_API_KEY)
    env.ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY
  if (config.apiBaseUrl)
    env.ANTHROPIC_BASE_URL = config.apiBaseUrl
  else if (process.env.ANTHROPIC_BASE_URL)
    env.ANTHROPIC_BASE_URL = process.env.ANTHROPIC_BASE_URL
  return env
}

/**
 * Merge shared env into agent query options.
 */
function withEnv(options: Options, env: Record<string, string>): Options {
  return { ...options, env: { ...options.env, ...env } }
}

/**
 * Run a multi-agent debate, yielding streaming events as the debate progresses.
 *
 * Each round follows the sequence: PRO → CON → JUDGE.
 * After all rounds, the judge delivers a final verdict.
 */
export async function* runDebate(config: DebateConfig): AsyncGenerator<DebateEvent> {
  const { topic, rounds: totalRounds, model } = config
  const sdkEnv = buildSdkEnv(config)
  const completedRounds: DebateRound[] = []
  const startTime = Date.now()
  let accumulatedCost = 0

  yield { type: 'debate_start', config }

  for (let round = 1; round <= totalRounds; round++) {
    yield { type: 'round_start', round, totalRounds }

    // ── PRO turn ───────────────────────────────────────────────
    let proArgument: Argument
    try {
      proArgument = yield* executeAgentTurn('pro', topic, round, model, completedRounds, sdkEnv)
      accumulatedCost += proArgument.costUsd
    }
    catch (err) {
      yield { type: 'error', message: String(err), role: 'pro', round }
      return
    }

    // ── CON turn ───────────────────────────────────────────────
    let conArgument: Argument
    try {
      conArgument = yield* executeAgentTurn('con', topic, round, model, completedRounds, sdkEnv, proArgument.content)
      accumulatedCost += conArgument.costUsd
    }
    catch (err) {
      yield { type: 'error', message: String(err), role: 'con', round }
      return
    }

    // ── JUDGE scoring ──────────────────────────────────────────
    let judgeScore: RoundScore
    try {
      const result = yield* executeJudgeTurn(topic, round, proArgument.content, conArgument.content, model, sdkEnv)
      judgeScore = result.score
      accumulatedCost += result.costUsd
    }
    catch (err) {
      yield { type: 'error', message: String(err), role: 'judge', round }
      return
    }

    const debateRound: DebateRound = {
      round,
      proArgument,
      conArgument,
      judgeScore,
    }
    completedRounds.push(debateRound)

    yield { type: 'round_end', round, debateRound }
  }

  // ── Final verdict ──────────────────────────────────────────
  let verdict: FinalVerdict
  let verdictCost = 0
  let verdictDuration = 0
  try {
    const verdictParams = createJudgeFinalQuery(topic, completedRounds, model)
    const verdictStream = query({ prompt: verdictParams.prompt, options: withEnv(verdictParams.options, sdkEnv) })
    const { text, costUsd, durationMs, isError, errors } = await consumeStream(verdictStream)
    verdictCost = costUsd
    verdictDuration = durationMs
    accumulatedCost += verdictCost

    if (isError) {
      throw new AgentExecutionError('judge', totalRounds, errors.join('; '))
    }

    verdict = parseJudgeFinalResponse(text)
  }
  catch (err) {
    yield { type: 'error', message: `Final verdict failed: ${String(err)}` }
    return
  }

  yield { type: 'verdict', verdict, costUsd: verdictCost, durationMs: verdictDuration }

  const result: DebateResult = {
    config,
    rounds: completedRounds,
    verdict,
    totalCostUsd: accumulatedCost,
    totalDurationMs: Date.now() - startTime,
  }

  yield { type: 'debate_end', result }
}

/**
 * Execute a single debater turn (PRO or CON) with retry logic.
 * Yields streaming events and returns the collected Argument.
 */
async function* executeAgentTurn(
  role: 'pro' | 'con',
  topic: string,
  round: number,
  model: string,
  history: DebateRound[],
  sdkEnv: Record<string, string>,
  proArgument?: string,
): AsyncGenerator<DebateEvent, Argument> {
  yield { type: 'agent_start', role, round }

  let lastError: unknown

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const params = role === 'pro'
        ? createProQuery(topic, round, history, model)
        : createConQuery(topic, round, proArgument!, history, model)

      const agentStream = query({ prompt: params.prompt, options: withEnv(params.options, sdkEnv) })
      const textChunks: string[] = []
      let costUsd = 0
      let durationMs = 0
      let isError = false
      const errors: string[] = []

      for await (const msg of agentStream) {
        if (msg.type === 'assistant' && msg.message?.content) {
          for (const block of msg.message.content) {
            if (block.type === 'text') {
              textChunks.push(block.text)
              yield { type: 'agent_text', role, text: block.text }
            }
          }
        }
        else if (msg.type === 'result') {
          costUsd = msg.total_cost_usd ?? 0
          durationMs = msg.duration_ms ?? 0
          isError = msg.is_error ?? false
          if (msg.subtype !== 'success' && 'errors' in msg) {
            errors.push(...(msg.errors ?? []))
          }
        }
      }

      if (isError) {
        throw new AgentExecutionError(role, round, errors.join('; '))
      }

      const argument: Argument = {
        role,
        round,
        content: textChunks.join(''),
        costUsd,
        durationMs,
      }

      yield { type: 'agent_end', role, round, costUsd, durationMs }
      return argument
    }
    catch (err) {
      lastError = err
      if (attempt < MAX_RETRIES)
        continue
    }
  }

  throw lastError instanceof AgentExecutionError
    ? lastError
    : new AgentExecutionError(role, round, String(lastError))
}

/**
 * Execute the judge's round-scoring turn with streaming events.
 */
async function* executeJudgeTurn(
  topic: string,
  round: number,
  proContent: string,
  conContent: string,
  model: string,
  sdkEnv: Record<string, string>,
): AsyncGenerator<DebateEvent, { score: RoundScore, costUsd: number, durationMs: number }> {
  yield { type: 'agent_start', role: 'judge', round }

  const params = createJudgeRoundQuery(topic, round, proContent, conContent, model)
  const judgeStream = query({ prompt: params.prompt, options: withEnv(params.options, sdkEnv) })
  const textChunks: string[] = []
  let costUsd = 0
  let durationMs = 0
  let isError = false
  const errors: string[] = []

  for await (const msg of judgeStream) {
    if (msg.type === 'assistant' && msg.message?.content) {
      for (const block of msg.message.content) {
        if (block.type === 'text') {
          textChunks.push(block.text)
        }
      }
    }
    else if (msg.type === 'result') {
      costUsd = msg.total_cost_usd ?? 0
      durationMs = msg.duration_ms ?? 0
      isError = msg.is_error ?? false
      if (msg.subtype !== 'success' && 'errors' in msg) {
        errors.push(...(msg.errors ?? []))
      }
    }
  }

  if (isError) {
    throw new AgentExecutionError('judge', round, errors.join('; '))
  }

  const fullText = textChunks.join('')
  const score = parseJudgeRoundResponse(fullText)

  yield { type: 'agent_end', role: 'judge', round, costUsd, durationMs }
  return { score, costUsd, durationMs }
}

/**
 * Simple non-generator stream consumer for cases where
 * we don't need to yield events (e.g., final verdict).
 */
async function consumeStream(stream: AsyncGenerator<any, void>): Promise<{
  text: string
  costUsd: number
  durationMs: number
  isError: boolean
  errors: string[]
}> {
  const textParts: string[] = []
  let costUsd = 0
  let durationMs = 0
  let isError = false
  const errors: string[] = []

  for await (const msg of stream) {
    if (msg.type === 'assistant' && msg.message?.content) {
      for (const block of msg.message.content) {
        if (block.type === 'text') {
          textParts.push(block.text)
        }
      }
    }
    else if (msg.type === 'result') {
      costUsd = msg.total_cost_usd ?? 0
      durationMs = msg.duration_ms ?? 0
      isError = msg.is_error ?? false
      if (msg.subtype !== 'success' && 'errors' in msg) {
        errors.push(...(msg.errors ?? []))
      }
    }
  }

  return { text: textParts.join(''), costUsd, durationMs, isError, errors }
}
