import type { SDKAssistantMessage, SDKResultMessage } from '@anthropic-ai/claude-agent-sdk'

/**
 * Create a mock SDK message stream that yields an assistant message
 * followed by a success result message.
 */
export async function* createMockQueryStream(
  text: string,
  costUsd: number = 0.01,
  durationMs: number = 1000,
): AsyncGenerator<SDKAssistantMessage | SDKResultMessage, void> {
  yield {
    type: 'assistant',
    message: {
      content: [{ type: 'text', text }],
    } as any,
    parent_tool_use_id: null,
    uuid: crypto.randomUUID() as any,
    session_id: 'mock-session',
  } satisfies SDKAssistantMessage

  yield {
    type: 'result',
    subtype: 'success',
    result: text,
    total_cost_usd: costUsd,
    duration_ms: durationMs,
    duration_api_ms: durationMs,
    is_error: false,
    num_turns: 1,
    stop_reason: 'end_turn',
    usage: { input_tokens: 100, output_tokens: 50 } as any,
    modelUsage: {},
    permission_denials: [],
    uuid: crypto.randomUUID() as any,
    session_id: 'mock-session',
  } satisfies SDKResultMessage
}

/**
 * Create a mock SDK stream that simulates an error.
 */
export async function* createMockErrorStream(
  errorMessage: string,
): AsyncGenerator<SDKResultMessage, void> {
  yield {
    type: 'result',
    subtype: 'error_during_execution',
    total_cost_usd: 0,
    duration_ms: 500,
    duration_api_ms: 500,
    is_error: true,
    num_turns: 0,
    stop_reason: null,
    usage: { input_tokens: 0, output_tokens: 0 } as any,
    modelUsage: {},
    permission_denials: [],
    errors: [errorMessage],
    uuid: crypto.randomUUID() as any,
    session_id: 'mock-session',
  } satisfies SDKResultMessage
}
