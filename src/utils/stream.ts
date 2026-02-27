import type {
  Query,
  SDKAssistantMessage,
  SDKResultMessage,
} from '@anthropic-ai/claude-agent-sdk'

/**
 * Result collected from consuming a query's message stream.
 */
export interface CollectedResult {
  /** Concatenated text output from the assistant */
  text: string
  /** API cost in USD */
  costUsd: number
  /** Wall-clock duration in milliseconds */
  durationMs: number
  /** Whether execution ended in an error */
  isError: boolean
  /** Error messages, if any */
  errors: string[]
}

/**
 * Consume all messages from an SDK query stream, extracting text content
 * and metadata. Optionally invokes `onText` for each text chunk.
 */
export async function collectQueryResult(
  queryStream: Query,
  onText?: (chunk: string) => void,
): Promise<CollectedResult> {
  const textParts: string[] = []
  let costUsd = 0
  let durationMs = 0
  let isError = false
  const errors: string[] = []

  for await (const msg of queryStream) {
    switch (msg.type) {
      case 'assistant':
        handleAssistantMessage(msg as SDKAssistantMessage, textParts, onText)
        break
      case 'result':
        ({ costUsd, durationMs, isError } = handleResultMessage(msg as SDKResultMessage, errors))
        break
      // Other message types (system, status, etc.) are ignored
    }
  }

  return {
    text: textParts.join(''),
    costUsd,
    durationMs,
    isError,
    errors,
  }
}

/**
 * Extract text content blocks from an assistant message.
 */
function handleAssistantMessage(
  msg: SDKAssistantMessage,
  textParts: string[],
  onText?: (chunk: string) => void,
): void {
  if (!msg.message?.content)
    return

  for (const block of msg.message.content) {
    if (block.type === 'text') {
      textParts.push(block.text)
      onText?.(block.text)
    }
  }
}

/**
 * Extract cost, duration, and error info from a result message.
 */
function handleResultMessage(
  msg: SDKResultMessage,
  errors: string[],
): { costUsd: number, durationMs: number, isError: boolean } {
  const costUsd = msg.total_cost_usd ?? 0
  const durationMs = msg.duration_ms ?? 0
  const isError = msg.is_error ?? false

  if (msg.subtype !== 'success' && 'errors' in msg) {
    errors.push(...(msg.errors ?? []))
  }

  return { costUsd, durationMs, isError }
}
