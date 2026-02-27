import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import process from 'node:process'

/**
 * Load environment variables from a `.env` file in the current working directory.
 * Does not override existing environment variables.
 */
export function loadEnvFile(cwd: string = process.cwd()): void {
  const envPath = resolve(cwd, '.env')
  if (!existsSync(envPath))
    return

  const content = readFileSync(envPath, 'utf-8')

  for (const line of content.split('\n')) {
    const trimmed = line.trim()

    // Skip empty lines and comments
    if (!trimmed || trimmed.startsWith('#'))
      continue

    const eqIndex = trimmed.indexOf('=')
    if (eqIndex === -1)
      continue

    const key = trimmed.slice(0, eqIndex).trim()
    let value = trimmed.slice(eqIndex + 1).trim()

    // Strip surrounding quotes
    if ((value.startsWith('"') && value.endsWith('"'))
      || (value.startsWith('\'') && value.endsWith('\''))) {
      value = value.slice(1, -1)
    }

    // Don't override existing env vars
    if (process.env[key] === undefined) {
      process.env[key] = value
    }
  }
}
