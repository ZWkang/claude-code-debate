import chalk from 'chalk'
import ora from 'ora'
import type { DebateEvent, DebateResult } from '../types'

const ROLE_COLORS = {
  pro: chalk.green,
  con: chalk.red,
  judge: chalk.yellow,
} as const

const ROLE_LABELS = {
  pro: '🟢 正方',
  con: '🔴 反方',
  judge: '⚖️  裁判',
} as const

const WINNER_LABELS: Record<string, string> = {
  pro: '正方',
  con: '反方',
  tie: '平局',
}

/**
 * Render a debate event stream to the terminal with formatted, colored output.
 * Returns the final DebateResult when the stream completes.
 */
export async function renderDebate(
  events: AsyncIterable<DebateEvent>,
): Promise<DebateResult | undefined> {
  const spinner = ora({ spinner: 'dots' })
  let result: DebateResult | undefined
  let currentRole: string | undefined

  for await (const event of events) {
    switch (event.type) {
      case 'debate_start': {
        const { config } = event
        console.log()
        console.log(chalk.bold.cyan('┌─────────────────────────────────────────────────┐'))
        console.log(chalk.bold.cyan(`│  辩题: ${truncateTitle(config.topic, 40)}`))
        console.log(chalk.bold.cyan(`│  轮次: ${config.rounds} │ 模型: ${config.model}`))
        console.log(chalk.bold.cyan('└─────────────────────────────────────────────────┘'))
        console.log()
        break
      }

      case 'round_start': {
        console.log(chalk.bold.cyan(`\n═══ 第 ${event.round} 轮 / 共 ${event.totalRounds} 轮 ═══\n`))
        break
      }

      case 'agent_start': {
        currentRole = event.role
        spinner.text = `${ROLE_LABELS[event.role]} 思考中...`
        spinner.start()
        break
      }

      case 'agent_text': {
        if (spinner.isSpinning)
          spinner.stop()

        if (currentRole !== event.role) {
          currentRole = event.role
        }

        const colorFn = ROLE_COLORS[event.role]
        process.stdout.write(colorFn(event.text))
        break
      }

      case 'agent_end': {
        if (spinner.isSpinning)
          spinner.stop()
        console.log()
        break
      }

      case 'round_end': {
        const { judgeScore } = event.debateRound
        console.log()
        console.log(chalk.yellow.bold(`  ⚖️  裁判 — 第 ${event.round} 轮:`))
        console.log(chalk.yellow(
          `  正方: ${judgeScore.proScore}/10 │ 反方: ${judgeScore.conScore}/10 │ 本轮胜者: ${WINNER_LABELS[judgeScore.roundWinner] ?? judgeScore.roundWinner}`,
        ))
        console.log(chalk.dim(`  "${judgeScore.reasoning}"`))
        console.log()
        break
      }

      case 'verdict': {
        const { verdict } = event
        console.log(chalk.bold.cyan('\n═══════════════════════════════════════════════════'))
        console.log(chalk.bold.cyan('                    最终裁决'))
        console.log(chalk.bold.cyan('═══════════════════════════════════════════════════\n'))

        const winnerLabel = verdict.winner === 'tie'
          ? chalk.yellow.bold('平局')
          : verdict.winner === 'pro'
            ? chalk.green.bold('正方胜出')
            : chalk.red.bold('反方胜出')

        console.log(`  胜者: ${winnerLabel} (正方: ${verdict.finalScore.pro} vs 反方: ${verdict.finalScore.con})`)
        console.log()
        console.log(chalk.dim(`  ${verdict.summary}`))
        console.log()

        if (verdict.strengths) {
          console.log(chalk.green(`  正方优势: ${verdict.strengths.pro}`))
          console.log(chalk.red(`  反方优势: ${verdict.strengths.con}`))
        }

        if (verdict.keyMoments?.length) {
          console.log()
          console.log(chalk.dim('  关键时刻:'))
          for (const moment of verdict.keyMoments) {
            console.log(chalk.dim(`    • ${moment}`))
          }
        }
        console.log()
        break
      }

      case 'debate_end': {
        result = event.result
        const cost = result.totalCostUsd.toFixed(4)
        const duration = (result.totalDurationMs / 1000).toFixed(1)
        console.log(chalk.dim(
          `📊 费用: $${cost} │ 耗时: ${duration}s │ 轮次: ${result.config.rounds}`,
        ))
        console.log()
        break
      }

      case 'error': {
        if (spinner.isSpinning)
          spinner.stop()
        const location = event.role
          ? `[${WINNER_LABELS[event.role] ?? event.role}${event.round ? ` 第${event.round}轮` : ''}]`
          : ''
        console.error(chalk.red.bold(`\n✗ 错误 ${location}: ${event.message}\n`))
        break
      }
    }
  }

  return result
}

function truncateTitle(title: string, maxLen: number): string {
  if (title.length <= maxLen)
    return `"${title}"`.padEnd(maxLen + 2)
  return `"${title.slice(0, maxLen - 1)}…"`
}
