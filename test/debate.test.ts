import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DebateEvent } from '../src/types'
import { createMockQueryStream } from './fixtures/mock-stream'

// Mock the SDK's query function
vi.mock('@anthropic-ai/claude-agent-sdk', () => ({
  query: vi.fn(),
}))

import { query } from '@anthropic-ai/claude-agent-sdk'

const mockQuery = vi.mocked(query)

beforeEach(() => {
  mockQuery.mockReset()
})

describe('runDebate', () => {
  it('should emit correct event sequence for a single-round debate', async () => {
    const proResponse = 'Pro argument for regulation.'
    const conResponse = 'Con argument against regulation.'
    const judgeRoundResponse = JSON.stringify({
      proScore: 7,
      conScore: 8,
      reasoning: 'Con was more convincing.',
      roundWinner: 'con',
    })
    const judgeFinalResponse = JSON.stringify({
      winner: 'con',
      finalScore: { pro: 7, con: 8 },
      summary: 'Con wins the debate.',
      strengths: { pro: 'Good logic', con: 'Better evidence' },
      keyMoments: ['Con rebuttal in round 1'],
    })

    mockQuery
      .mockReturnValueOnce(createMockQueryStream(proResponse) as any)
      .mockReturnValueOnce(createMockQueryStream(conResponse) as any)
      .mockReturnValueOnce(createMockQueryStream(judgeRoundResponse) as any)
      .mockReturnValueOnce(createMockQueryStream(judgeFinalResponse) as any)

    const { runDebate } = await import('../src/debate')

    const config = {
      topic: 'AI regulation',
      rounds: 1,
      model: 'sonnet',
      verbose: false,
    }

    const events: DebateEvent[] = []
    for await (const event of runDebate(config)) {
      events.push(event)
    }

    const eventTypes = events.map(e => e.type)

    expect(eventTypes).toContain('debate_start')
    expect(eventTypes).toContain('round_start')
    expect(eventTypes).toContain('agent_start')
    expect(eventTypes).toContain('agent_text')
    expect(eventTypes).toContain('agent_end')
    expect(eventTypes).toContain('round_end')
    expect(eventTypes).toContain('verdict')
    expect(eventTypes).toContain('debate_end')

    expect(events[0].type).toBe('debate_start')
    if (events[0].type === 'debate_start') {
      expect(events[0].config.topic).toBe('AI regulation')
    }

    const lastEvent = events[events.length - 1]
    expect(lastEvent.type).toBe('debate_end')
    if (lastEvent.type === 'debate_end') {
      expect(lastEvent.result.rounds).toHaveLength(1)
      expect(lastEvent.result.verdict.winner).toBe('con')
    }

    expect(mockQuery).toHaveBeenCalledTimes(4)
  })

  it('should pass correct context to agents', async () => {
    const proResponse = 'Pro says yes.'
    const conResponse = 'Con says no.'
    const judgeRoundResponse = JSON.stringify({
      proScore: 7,
      conScore: 7,
      reasoning: 'Tie.',
      roundWinner: 'tie',
    })
    const judgeFinalResponse = JSON.stringify({
      winner: 'tie',
      finalScore: { pro: 7, con: 7 },
      summary: 'Even debate.',
      strengths: { pro: 'Logic', con: 'Evidence' },
      keyMoments: [],
    })

    mockQuery
      .mockReturnValueOnce(createMockQueryStream(proResponse) as any)
      .mockReturnValueOnce(createMockQueryStream(conResponse) as any)
      .mockReturnValueOnce(createMockQueryStream(judgeRoundResponse) as any)
      .mockReturnValueOnce(createMockQueryStream(judgeFinalResponse) as any)

    const { runDebate } = await import('../src/debate')

    const events: DebateEvent[] = []
    for await (const event of runDebate({ topic: 'Test topic', rounds: 1, model: 'sonnet', verbose: false })) {
      events.push(event)
    }

    // Verify pro was called with the topic
    const firstCall = mockQuery.mock.calls[0]
    expect(firstCall[0].prompt).toContain('Test topic')

    // Verify con was called with the pro's argument
    const secondCall = mockQuery.mock.calls[1]
    expect(secondCall[0].prompt).toContain('Pro says yes.')
  })
})
