/** 把 Resend 风格的 scheduled_at（ISO 或 in 5 min）解析成 Date。 */
export function parseScheduledAt(input: string): Date {
  const trimmed = input.trim()
  if (!trimmed) throw new Error('empty scheduled_at')

  const rel = trimmed.match(/^in\s+(\d+)\s*(seconds?|secs?|minutes?|mins?|hours?|hrs?|days?)$/i)
  if (rel) {
    const n = parseInt(rel[1], 10)
    const unit = rel[2].toLowerCase()
    const ms = unit.startsWith('sec') ? n * 1000
      : unit.startsWith('min') ? n * 60_000
      : unit.startsWith('hour') || unit.startsWith('hr') ? n * 3_600_000
      : n * 86_400_000
    return new Date(Date.now() + ms)
  }

  const date = new Date(trimmed)
  if (Number.isNaN(date.getTime())) {
    throw new Error(`Invalid scheduled_at: ${input}`)
  }
  return date
}

export function isFuture(date: Date): boolean {
  return date.getTime() > Date.now() + 500
}
