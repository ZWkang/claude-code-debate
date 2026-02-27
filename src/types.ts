/**
 * Configuration for a debate session.
 */
export interface DebateConfig {
  /** The debate topic / proposition */
  topic: string
  /** Number of debate rounds (default: 3) */
  rounds: number
  /** Claude model identifier (default: 'sonnet') */
  model: string
  /** Optional Anthropic API base URL override */
  apiBaseUrl?: string
  /** Optional file path for Markdown report output */
  outputPath?: string
  /** Enable verbose logging */
  verbose: boolean
}

/**
 * A single argument made by an agent in one turn.
 */
export interface Argument {
  /** Which agent produced this argument */
  role: 'pro' | 'con'
  /** 1-based round number */
  round: number
  /** The argument text content */
  content: string
  /** API cost in USD for this turn */
  costUsd: number
  /** Wall-clock duration in milliseconds */
  durationMs: number
}

/**
 * Judge's evaluation of a single round.
 */
export interface RoundScore {
  /** Score for the pro side (0-10) */
  proScore: number
  /** Score for the con side (0-10) */
  conScore: number
  /** Judge's reasoning for the scores */
  reasoning: string
  /** Winner of this round */
  roundWinner: 'pro' | 'con' | 'tie'
}

/**
 * A complete debate round containing both arguments and the judge's score.
 */
export interface DebateRound {
  /** 1-based round number */
  round: number
  proArgument: Argument
  conArgument: Argument
  judgeScore: RoundScore
}

/**
 * The judge's final verdict after all rounds.
 */
export interface FinalVerdict {
  /** Overall debate winner */
  winner: 'pro' | 'con' | 'tie'
  /** Final cumulative scores */
  finalScore: { pro: number, con: number }
  /** Summary of the entire debate */
  summary: string
  /** Key strengths of each side */
  strengths: { pro: string, con: string }
  /** Notable moments in the debate */
  keyMoments: string[]
}

/**
 * Complete result of a finished debate.
 */
export interface DebateResult {
  config: DebateConfig
  rounds: DebateRound[]
  verdict: FinalVerdict
  /** Total API cost in USD */
  totalCostUsd: number
  /** Total wall-clock duration in milliseconds */
  totalDurationMs: number
}

// ── Streaming event types ──────────────────────────────────────────

export interface DebateStartEvent {
  type: 'debate_start'
  config: DebateConfig
}

export interface RoundStartEvent {
  type: 'round_start'
  round: number
  totalRounds: number
}

export interface AgentStartEvent {
  type: 'agent_start'
  role: 'pro' | 'con' | 'judge'
  round: number
}

export interface AgentTextEvent {
  type: 'agent_text'
  role: 'pro' | 'con' | 'judge'
  text: string
}

export interface AgentEndEvent {
  type: 'agent_end'
  role: 'pro' | 'con' | 'judge'
  round: number
  costUsd: number
  durationMs: number
}

export interface RoundEndEvent {
  type: 'round_end'
  round: number
  debateRound: DebateRound
}

export interface VerdictEvent {
  type: 'verdict'
  verdict: FinalVerdict
  costUsd: number
  durationMs: number
}

export interface DebateEndEvent {
  type: 'debate_end'
  result: DebateResult
}

export interface DebateErrorEvent {
  type: 'error'
  message: string
  role?: 'pro' | 'con' | 'judge'
  round?: number
}

/** Union of all debate streaming events. */
export type DebateEvent
  = | DebateStartEvent
    | RoundStartEvent
    | AgentStartEvent
    | AgentTextEvent
    | AgentEndEvent
    | RoundEndEvent
    | VerdictEvent
    | DebateEndEvent
    | DebateErrorEvent
