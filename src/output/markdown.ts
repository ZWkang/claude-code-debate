import type { DebateResult } from '../types'

const WINNER_LABELS: Record<string, string> = {
  pro: '正方',
  con: '反方',
  tie: '平局',
}

/**
 * Generate a Markdown report from a completed debate result.
 */
export function generateMarkdownReport(result: DebateResult): string {
  const lines: string[] = []
  const { config, rounds, verdict, totalCostUsd, totalDurationMs } = result

  // ── Header ───────────────────────────────────────────────────
  lines.push(`# 辩论报告: "${config.topic}"`)
  lines.push('')
  lines.push('| 项目 | 值 |')
  lines.push('|------|-----|')
  lines.push(`| **模型** | ${config.model} |`)
  lines.push(`| **轮次** | ${config.rounds} |`)
  lines.push(`| **总费用** | $${totalCostUsd.toFixed(4)} |`)
  lines.push(`| **总耗时** | ${(totalDurationMs / 1000).toFixed(1)}s |`)
  lines.push(`| **胜者** | ${WINNER_LABELS[verdict.winner] ?? verdict.winner} |`)
  lines.push(`| **最终得分** | 正方: ${verdict.finalScore.pro} — 反方: ${verdict.finalScore.con} |`)
  lines.push('')

  // ── Rounds ───────────────────────────────────────────────────
  lines.push('---')
  lines.push('')

  for (const round of rounds) {
    lines.push(`## 第 ${round.round} 轮`)
    lines.push('')

    lines.push('### 正方论点')
    lines.push('')
    lines.push(round.proArgument.content)
    lines.push('')

    lines.push('### 反方论点')
    lines.push('')
    lines.push(round.conArgument.content)
    lines.push('')

    lines.push('### 裁判评价')
    lines.push('')
    lines.push('| 正方得分 | 反方得分 | 胜者 |')
    lines.push('|----------|----------|------|')
    lines.push(`| ${round.judgeScore.proScore}/10 | ${round.judgeScore.conScore}/10 | ${WINNER_LABELS[round.judgeScore.roundWinner] ?? round.judgeScore.roundWinner} |`)
    lines.push('')
    lines.push(`> ${round.judgeScore.reasoning}`)
    lines.push('')
  }

  // ── Final Verdict ────────────────────────────────────────────
  lines.push('---')
  lines.push('')
  lines.push('## 最终裁决')
  lines.push('')
  lines.push(verdict.summary)
  lines.push('')

  if (verdict.strengths) {
    lines.push('### 核心优势')
    lines.push('')
    lines.push(`- **正方**: ${verdict.strengths.pro}`)
    lines.push(`- **反方**: ${verdict.strengths.con}`)
    lines.push('')
  }

  if (verdict.keyMoments?.length) {
    lines.push('### 关键时刻')
    lines.push('')
    for (const moment of verdict.keyMoments) {
      lines.push(`- ${moment}`)
    }
    lines.push('')
  }

  // ── Statistics ───────────────────────────────────────────────
  lines.push('---')
  lines.push('')
  lines.push('## 统计数据')
  lines.push('')

  const totalProCost = rounds.reduce((s, r) => s + r.proArgument.costUsd, 0)
  const totalConCost = rounds.reduce((s, r) => s + r.conArgument.costUsd, 0)

  lines.push('| 指标 | 正方 | 反方 |')
  lines.push('|------|------|------|')
  lines.push(`| **总费用** | $${totalProCost.toFixed(4)} | $${totalConCost.toFixed(4)} |`)
  lines.push(`| **平均得分** | ${avgScore(rounds, 'pro')} | ${avgScore(rounds, 'con')} |`)
  lines.push('')

  return lines.join('\n')
}

function avgScore(rounds: DebateResult['rounds'], side: 'pro' | 'con'): string {
  if (rounds.length === 0)
    return '0'
  const total = rounds.reduce(
    (s, r) => s + (side === 'pro' ? r.judgeScore.proScore : r.judgeScore.conScore),
    0,
  )
  return (total / rounds.length).toFixed(1)
}
