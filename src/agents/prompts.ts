import type { DebateRound, RoundScore } from '../types'

// ── History formatting ─────────────────────────────────────────────

function formatHistory(rounds: DebateRound[]): string {
  if (rounds.length === 0)
    return ''

  const lines = rounds.map((r) => {
    return [
      `--- 第 ${r.round} 轮 ---`,
      `[正方]: ${r.proArgument.content}`,
      `[反方]: ${r.conArgument.content}`,
      `[裁判]: 正方 ${r.judgeScore.proScore}/10, 反方 ${r.judgeScore.conScore}/10 — ${r.judgeScore.reasoning}`,
    ].join('\n')
  })

  return `\n\n## 历史轮次\n\n${lines.join('\n\n')}`
}

// ── Pro Agent ──────────────────────────────────────────────────────

export function buildProSystemPrompt(): string {
  return [
    '你是一场结构化辩论中的正方辩手。',
    '你的角色是支持并论证给定的命题。',
    '',
    '要求：',
    '- 提出清晰、有逻辑的论点，并辅以证据和实例。',
    '- 如果有前几轮的反方观点，请针对性地进行反驳。',
    '- 回答字数控制在 300-500 字之间。',
    '- 论证要有说服力，但保持学术诚信。',
    '- 结构清晰：包含明确的论点、支撑论据和总结。',
    '- 不要使用 markdown 标题，请用流畅的段落表达。',
    '- 所有内容必须使用中文输出。',
  ].join('\n')
}

export function buildProPrompt(
  topic: string,
  round: number,
  history: DebateRound[],
): string {
  const historyText = formatHistory(history)
  const roundCtx = round === 1
    ? '这是开场轮次，请展示你最有力的开场论点。'
    : `这是第 ${round} 轮。请在之前论点的基础上深化论证，并回应反方的观点。`

  return [
    `## 辩论主题\n\n"${topic}"`,
    `\n## 你的任务\n\n你正在为此命题进行正方论证。${roundCtx}`,
    historyText,
    '\n请开始你的论述。',
  ].join('\n')
}

// ── Con Agent ──────────────────────────────────────────────────────

export function buildConSystemPrompt(): string {
  return [
    '你是一场结构化辩论中的反方辩手。',
    '你的角色是反对并驳斥给定的命题。',
    '',
    '要求：',
    '- 提出清晰、有逻辑的反驳论点，并辅以证据和实例。',
    '- 直接针对本轮正方的论点进行反驳。',
    '- 回答字数控制在 300-500 字之间。',
    '- 论证要有说服力，但保持学术诚信。',
    '- 结构清晰：包含明确的反驳要点和有力的总结。',
    '- 不要使用 markdown 标题，请用流畅的段落表达。',
    '- 所有内容必须使用中文输出。',
  ].join('\n')
}

export function buildConPrompt(
  topic: string,
  round: number,
  proArgument: string,
  history: DebateRound[],
): string {
  const historyText = formatHistory(history)
  const roundCtx = round === 1
    ? '这是开场轮次，请反驳正方的开场论点。'
    : `这是第 ${round} 轮。请在之前反驳的基础上深化论证，并回应正方的新观点。`

  return [
    `## 辩论主题\n\n"${topic}"`,
    `\n## 本轮正方论点\n\n${proArgument}`,
    `\n## 你的任务\n\n你正在对此命题进行反方论证。${roundCtx}`,
    historyText,
    '\n请开始你的反驳。',
  ].join('\n')
}

// ── Judge Agent (Round Scoring) ────────────────────────────────────

export function buildJudgeSystemPrompt(): string {
  return [
    '你是一场结构化辩论中的公正裁判。',
    '',
    '你需要从以下四个维度对双方进行评分（每项 0-10 分）：',
    '- 逻辑性(Logic)：推理的连贯性和严密性',
    '- 证据(Evidence)：实例和数据的质量与相关性',
    '- 说服力(Persuasion)：整体的论证力度和修辞技巧',
    '- 反驳质量(Rebuttal)：回应对方论点的有效程度',
    '',
    '每方的总分为四个维度的平均值，保留一位小数。',
    '',
    '你必须且只能输出合法的 JSON，不要添加 markdown 格式或 JSON 之外的任何解释文字。',
    '所有文本字段（如 reasoning、summary 等）必须使用中文。',
  ].join('\n')
}

export function buildJudgeRoundPrompt(
  topic: string,
  round: number,
  proArgument: string,
  conArgument: string,
): string {
  return [
    `## 辩论主题\n\n"${topic}"`,
    `\n## 第 ${round} 轮论点`,
    `\n### 正方:\n${proArgument}`,
    `\n### 反方:\n${conArgument}`,
    '\n## 你的任务',
    '\n评估双方论点，仅输出以下 JSON 结构：',
    '```json',
    '{',
    '  "proScore": <0-10的数字，保留一位小数>,',
    '  "conScore": <0-10的数字，保留一位小数>,',
    '  "reasoning": "<2-3句中文评价>",',
    '  "roundWinner": "pro" | "con" | "tie"',
    '}',
    '```',
  ].join('\n')
}

// ── Judge Agent (Final Verdict) ────────────────────────────────────

export function buildJudgeFinalPrompt(
  topic: string,
  rounds: DebateRound[],
): string {
  const roundSummaries = rounds.map((r) => {
    return [
      `### 第 ${r.round} 轮`,
      `**正方** (${r.judgeScore.proScore}/10): ${truncate(r.proArgument.content, 200)}`,
      `**反方** (${r.judgeScore.conScore}/10): ${truncate(r.conArgument.content, 200)}`,
      `**裁判**: ${r.judgeScore.reasoning}`,
    ].join('\n')
  })

  const totalPro = rounds.reduce((s, r) => s + r.judgeScore.proScore, 0)
  const totalCon = rounds.reduce((s, r) => s + r.judgeScore.conScore, 0)

  return [
    `## 辩论主题\n\n"${topic}"`,
    `\n## 各轮总结\n\n${roundSummaries.join('\n\n')}`,
    `\n## 累计得分\n\n正方: ${totalPro} | 反方: ${totalCon}`,
    '\n## 你的任务',
    '\n作出最终裁决。仅输出以下 JSON 结构（所有文本字段用中文）：',
    '```json',
    '{',
    '  "winner": "pro" | "con" | "tie",',
    '  "finalScore": { "pro": <数字>, "con": <数字> },',
    '  "summary": "<3-5句中文综合总结>",',
    '  "strengths": { "pro": "<正方核心优势>", "con": "<反方核心优势>" },',
    '  "keyMoments": ["<关键时刻1>", "<关键时刻2>", ...]',
    '}',
    '```',
  ].join('\n')
}

// ── Utility ────────────────────────────────────────────────────────

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen)
    return text
  return `${text.slice(0, maxLen)}…`
}

/**
 * Parse a JSON score response from the judge, handling markdown fences.
 */
export function parseJudgeRoundResponse(text: string): RoundScore {
  const parsed = safeJsonParse(extractJson(text))
  return {
    proScore: Number(parsed.proScore),
    conScore: Number(parsed.conScore),
    reasoning: String(parsed.reasoning),
    roundWinner: parsed.roundWinner as RoundScore['roundWinner'],
  }
}

/**
 * Parse the final verdict JSON from the judge.
 */
export function parseJudgeFinalResponse(text: string): {
  winner: 'pro' | 'con' | 'tie'
  finalScore: { pro: number, con: number }
  summary: string
  strengths: { pro: string, con: string }
  keyMoments: string[]
} {
  return safeJsonParse(extractJson(text))
}

function extractJson(text: string): string {
  // Try to extract JSON from markdown code fences
  const fenceMatch = text.match(/```[^\n]*\n([\s\S]*?)\n?```/)
  if (fenceMatch)
    return fenceMatch[1].trim()

  // Try to find raw JSON object
  const braceMatch = text.match(/\{[\s\S]*\}/)
  if (braceMatch)
    return braceMatch[0]

  return text.trim()
}

/**
 * Attempt JSON.parse with fallback: sanitize control characters inside
 * string values that the model sometimes leaves unescaped.
 */
function safeJsonParse(raw: string): any {
  try {
    return JSON.parse(raw)
  }
  catch {
    // Sanitize unescaped control characters inside JSON string values:
    // replace real newlines/tabs inside strings with their escaped forms
    const sanitized = raw.replace(
      /("(?:[^"\\]|\\.)*")/g,
      (match) => {
        return match
          .replace(/(?<!\\)\n/g, '\\n')
          .replace(/(?<!\\)\r/g, '\\r')
          .replace(/(?<!\\)\t/g, '\\t')
      },
    )

    try {
      return JSON.parse(sanitized)
    }
    catch {
      // Last resort: try to extract fields with regex
      return extractFieldsFallback(raw)
    }
  }
}

/**
 * Fallback parser: extract known fields via regex when JSON is malformed.
 * Works for both round scores and final verdicts.
 */
function extractFieldsFallback(raw: string): Record<string, any> {
  const result: Record<string, any> = {}

  const numFields = ['proScore', 'conScore']
  for (const field of numFields) {
    const m = raw.match(new RegExp(`"${field}"\\s*:\\s*([\\d.]+)`))
    if (m)
      result[field] = Number(m[1])
  }

  const strFields = ['reasoning', 'roundWinner', 'winner', 'summary']
  for (const field of strFields) {
    const m = raw.match(new RegExp(`"${field}"\\s*:\\s*"((?:[^"\\\\]|\\\\.)*)"`))
    if (m)
      result[field] = m[1].replace(/\\"/g, '"').replace(/\\n/g, '\n')
  }

  // finalScore object
  const scoreMatch = raw.match(/"finalScore"\s*:\s*\{\s*"pro"\s*:\s*([\d.]+)\s*,\s*"con"\s*:\s*([\d.]+)\s*\}/)
  if (scoreMatch)
    result.finalScore = { pro: Number(scoreMatch[1]), con: Number(scoreMatch[2]) }

  // strengths object
  const proStr = raw.match(/"strengths"\s*:\s*\{[^}]*"pro"\s*:\s*"((?:[^"\\]|\\.)*)"/)
  const conStr = raw.match(/"strengths"\s*:\s*\{[^}]*"con"\s*:\s*"((?:[^"\\]|\\.)*)"/)
  if (proStr || conStr)
    result.strengths = { pro: proStr?.[1] ?? '', con: conStr?.[1] ?? '' }

  // keyMoments array - extract all quoted strings in the array
  const momentsMatch = raw.match(/"keyMoments"\s*:\s*\[([\s\S]*?)\]/)
  if (momentsMatch) {
    const items: string[] = []
    const itemRegex = /"((?:[^"\\]|\\.)*)"/g
    let m: RegExpExecArray | null = itemRegex.exec(momentsMatch[1])
    while (m !== null) {
      items.push(m[1])
      m = itemRegex.exec(momentsMatch[1])
    }
    result.keyMoments = items
  }

  return result
}
