import { describe, expect, it } from 'vitest'
import {
  buildConPrompt,
  buildConSystemPrompt,
  buildJudgeFinalPrompt,
  buildJudgeRoundPrompt,
  buildJudgeSystemPrompt,
  buildProPrompt,
  buildProSystemPrompt,
  parseJudgeFinalResponse,
  parseJudgeRoundResponse,
} from '../src/agents/prompts'
import type { DebateRound } from '../src/types'

describe('pro agent prompts', () => {
  it('should build system prompt with role guidance in Chinese', () => {
    const prompt = buildProSystemPrompt()
    expect(prompt).toContain('正方辩手')
    expect(prompt).toContain('支持')
    expect(prompt).toContain('300-500')
    expect(prompt).toContain('中文')
  })

  it('should build opening round prompt without history', () => {
    const prompt = buildProPrompt('AI 监管', 1, [])
    expect(prompt).toContain('AI 监管')
    expect(prompt).toContain('开场轮次')
    expect(prompt).not.toContain('历史轮次')
  })

  it('should build later round prompt with history', () => {
    const history = [createMockRound(1)]
    const prompt = buildProPrompt('AI 监管', 2, history)
    expect(prompt).toContain('第 2 轮')
    expect(prompt).toContain('历史轮次')
    expect(prompt).toContain('第 1 轮')
  })
})

describe('con agent prompts', () => {
  it('should build system prompt with opposition role in Chinese', () => {
    const prompt = buildConSystemPrompt()
    expect(prompt).toContain('反方辩手')
    expect(prompt).toContain('反对')
  })

  it('should include pro argument in prompt', () => {
    const prompt = buildConPrompt('AI 监管', 1, '正方论点文本', [])
    expect(prompt).toContain('正方论点文本')
    expect(prompt).toContain('AI 监管')
  })
})

describe('judge agent prompts', () => {
  it('should build system prompt with scoring dimensions', () => {
    const prompt = buildJudgeSystemPrompt()
    expect(prompt).toContain('逻辑性')
    expect(prompt).toContain('证据')
    expect(prompt).toContain('说服力')
    expect(prompt).toContain('反驳质量')
    expect(prompt).toContain('JSON')
  })

  it('should build round scoring prompt with both arguments', () => {
    const prompt = buildJudgeRoundPrompt('AI 监管', 1, '正方论点', '反方论点')
    expect(prompt).toContain('正方论点')
    expect(prompt).toContain('反方论点')
    expect(prompt).toContain('proScore')
    expect(prompt).toContain('conScore')
  })

  it('should build final verdict prompt with all rounds', () => {
    const rounds = [createMockRound(1), createMockRound(2)]
    const prompt = buildJudgeFinalPrompt('AI 监管', rounds)
    expect(prompt).toContain('第 1 轮')
    expect(prompt).toContain('第 2 轮')
    expect(prompt).toContain('winner')
    expect(prompt).toContain('finalScore')
  })
})

describe('judge response parsing', () => {
  it('should parse round score from clean JSON', () => {
    const json = '{"proScore": 7.5, "conScore": 8.0, "reasoning": "辩论精彩", "roundWinner": "con"}'
    const result = parseJudgeRoundResponse(json)
    expect(result.proScore).toBe(7.5)
    expect(result.conScore).toBe(8)
    expect(result.reasoning).toBe('辩论精彩')
    expect(result.roundWinner).toBe('con')
  })

  it('should parse round score from markdown-fenced JSON', () => {
    const text = '以下是我的评价：\n```json\n{"proScore": 6, "conScore": 7, "reasoning": "比分接近", "roundWinner": "con"}\n```'
    const result = parseJudgeRoundResponse(text)
    expect(result.proScore).toBe(6)
    expect(result.conScore).toBe(7)
  })

  it('should parse final verdict from JSON', () => {
    const json = JSON.stringify({
      winner: 'pro',
      finalScore: { pro: 22, con: 20 },
      summary: '正方整体胜出',
      strengths: { pro: '逻辑严密', con: '证据充分' },
      keyMoments: ['第一轮开场'],
    })
    const result = parseJudgeFinalResponse(json)
    expect(result.winner).toBe('pro')
    expect(result.finalScore.pro).toBe(22)
    expect(result.keyMoments).toHaveLength(1)
  })
})

// ── Test helper ────────────────────────────────────────────────────

function createMockRound(round: number): DebateRound {
  return {
    round,
    proArgument: {
      role: 'pro',
      round,
      content: `正方第 ${round} 轮论点`,
      costUsd: 0.01,
      durationMs: 1000,
    },
    conArgument: {
      role: 'con',
      round,
      content: `反方第 ${round} 轮论点`,
      costUsd: 0.01,
      durationMs: 1000,
    },
    judgeScore: {
      proScore: 7,
      conScore: 8,
      reasoning: `第 ${round} 轮评价`,
      roundWinner: 'con',
    },
  }
}
