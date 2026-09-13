import { processDueScheduledEmails } from './email-sender.js'

let timer: ReturnType<typeof setInterval> | null = null
let running = false

/** ponytail: 进程内轮询到期定时信；多实例时会重复扫，升级可换成队列。 */
export function startScheduler(log?: { info: Function; warn: Function }): void {
  if (timer) return
  const tick = async () => {
    if (running) return
    running = true
    try {
      await processDueScheduledEmails()
    } catch (err) {
      log?.warn?.({ err }, 'scheduled send tick failed')
    } finally {
      running = false
    }
  }
  timer = setInterval(tick, 10_000)
  tick()
  log?.info?.('Scheduled email worker started (10s)')
}

export function stopScheduler(): void {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}
