import type { DebateConfig } from './types'
import { writeFileSync } from 'node:fs'
import process from 'node:process'
import cac from 'cac'
import { runDebate } from './debate'
import { generateMarkdownReport } from './output/markdown'
import { renderDebate } from './output/terminal'
import { loadEnvFile } from './utils/env'
import { ApiKeyMissingError } from './utils/errors'

// Load .env file before anything else
loadEnvFile()

const cli = cac('claude-code-debate')

cli
  .command('<topic>', 'Start a multi-agent debate on the given topic')
  .option('-r, --rounds <rounds>', 'Number of debate rounds', { default: 3 })
  .option('-o, --output <path>', 'Output Markdown report to file')
  .option('-m, --model <model>', 'Claude model to use', { default: 'sonnet' })
  .option('--base-url <url>', 'Anthropic API base URL (or set ANTHROPIC_BASE_URL)')
  .option('-v, --verbose', 'Enable verbose logging', { default: false })
  .action(async (topic: string, options: { rounds: number, output?: string, model: string, baseUrl?: string, verbose: boolean }) => {
    // Validate API key
    if (!process.env.ANTHROPIC_API_KEY) {
      throw new ApiKeyMissingError()
    }

    const config: DebateConfig = {
      topic,
      rounds: Number(options.rounds),
      model: options.model,
      apiBaseUrl: options.baseUrl || process.env.ANTHROPIC_BASE_URL,
      outputPath: options.output,
      verbose: options.verbose,
    }

    // Handle Ctrl+C gracefully
    const abortController = new AbortController()
    process.on('SIGINT', () => {
      console.log('\n\nDebate interrupted by user.')
      abortController.abort()
      process.exit(130)
    })

    // Run the debate and render to terminal
    const events = runDebate(config)
    const result = await renderDebate(events)

    // Write Markdown report if requested
    if (result && config.outputPath) {
      const markdown = generateMarkdownReport(result)
      writeFileSync(config.outputPath, markdown, 'utf-8')
      console.log(`Report saved to: ${config.outputPath}`)
    }
  })

cli.help()
cli.version('0.0.1')

cli.parse()
