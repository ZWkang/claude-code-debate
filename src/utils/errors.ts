/**
 * Base error class for debate-related errors.
 */
export class DebateError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'DebateError'
  }
}

/**
 * Thrown when the ANTHROPIC_API_KEY environment variable is missing.
 */
export class ApiKeyMissingError extends DebateError {
  constructor() {
    super(
      'ANTHROPIC_API_KEY environment variable is not set. '
      + 'Please set it before running the debate CLI.',
    )
    this.name = 'ApiKeyMissingError'
  }
}

/**
 * Thrown when an agent query fails during execution.
 */
export class AgentExecutionError extends DebateError {
  readonly role: 'pro' | 'con' | 'judge'
  readonly round: number

  constructor(role: 'pro' | 'con' | 'judge', round: number, cause: string) {
    super(`Agent [${role.toUpperCase()}] failed in round ${round}: ${cause}`)
    this.name = 'AgentExecutionError'
    this.role = role
    this.round = round
  }
}
