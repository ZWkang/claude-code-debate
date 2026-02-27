import { describe, expect, it } from 'vitest'
import { generateMarkdownReport } from '../src/output/markdown'
import type { DebateResult } from '../src/types'

describe('generateMarkdownReport', () => {
  const mockResult: DebateResult = {
    config: {
      topic: 'AI 应该被监管',
      rounds: 2,
      model: 'sonnet',
      verbose: false,
    },
    rounds: [
      {
        round: 1,
        proArgument: {
          role: 'pro',
          round: 1,
          content: '监管对安全至关重要。',
          costUsd: 0.01,
          durationMs: 2000,
        },
        conArgument: {
          role: 'con',
          round: 1,
          content: '监管会扼杀创新。',
          costUsd: 0.012,
          durationMs: 2500,
        },
        judgeScore: {
          proScore: 7,
          conScore: 7.5,
          reasoning: '双方都提出了有效的观点。',
          roundWinner: 'con',
        },
      },
      {
        round: 2,
        proArgument: {
          role: 'pro',
          round: 2,
          content: '安全必须放在首位。',
          costUsd: 0.011,
          durationMs: 1800,
        },
        conArgument: {
          role: 'con',
          round: 2,
          content: '市场自我调节更有效。',
          costUsd: 0.013,
          durationMs: 2200,
        },
        judgeScore: {
          proScore: 8,
          conScore: 7,
          reasoning: '正方本轮论证更有力。',
          roundWinner: 'pro',
        },
      },
    ],
    verdict: {
      winner: 'tie',
      finalScore: { pro: 15, con: 14.5 },
      summary: '一场势均力敌的辩论，双方都展现了各自的优势。',
      strengths: {
        pro: '安全论证有力',
        con: '创新观点出色',
      },
      keyMoments: [
        '正方的开场安全论证',
        '反方的创新辩护',
      ],
    },
    totalCostUsd: 0.046,
    totalDurationMs: 8500,
  }

  it('should include the debate topic in the title', () => {
    const report = generateMarkdownReport(mockResult)
    expect(report).toContain('# 辩论报告: "AI 应该被监管"')
  })

  it('should include metadata table in Chinese', () => {
    const report = generateMarkdownReport(mockResult)
    expect(report).toContain('| **模型** | sonnet |')
    expect(report).toContain('| **轮次** | 2 |')
    expect(report).toContain('| **胜者** | 平局 |')
  })

  it('should include all round arguments', () => {
    const report = generateMarkdownReport(mockResult)
    expect(report).toContain('## 第 1 轮')
    expect(report).toContain('## 第 2 轮')
    expect(report).toContain('监管对安全至关重要。')
    expect(report).toContain('监管会扼杀创新。')
    expect(report).toContain('安全必须放在首位。')
  })

  it('should include judge scores per round', () => {
    const report = generateMarkdownReport(mockResult)
    expect(report).toContain('7/10')
    expect(report).toContain('7.5/10')
    expect(report).toContain('双方都提出了有效的观点。')
  })

  it('should include final verdict section in Chinese', () => {
    const report = generateMarkdownReport(mockResult)
    expect(report).toContain('## 最终裁决')
    expect(report).toContain('势均力敌')
  })

  it('should include strengths in Chinese', () => {
    const report = generateMarkdownReport(mockResult)
    expect(report).toContain('安全论证有力')
    expect(report).toContain('创新观点出色')
  })

  it('should include key moments in Chinese', () => {
    const report = generateMarkdownReport(mockResult)
    expect(report).toContain('关键时刻')
    expect(report).toContain('正方的开场安全论证')
  })

  it('should include statistics table in Chinese', () => {
    const report = generateMarkdownReport(mockResult)
    expect(report).toContain('## 统计数据')
    expect(report).toContain('平均得分')
  })
})
