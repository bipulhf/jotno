import { clock } from '@jotno/shared/clock'
import { env } from './config'
import { closeDb, sql } from './db'
import { claimJobs, requeueStuckJobs, runJob } from './jobs/queue'
import { registerAllJobs } from './jobs/registry'
import { schedulerTick } from './jobs/scheduler'
import { logger } from './logger'
import { loadTestClock } from './test-routes/clock-store'

const SCHEDULER_LOCK_KEY = 7_242_001
const workerId = `w-${process.pid}-${crypto.randomUUID().slice(0, 6)}`
/** Jobs run side by side in one worker. */
const CONCURRENCY = 3

export async function startWorker(): Promise<() => Promise<void>> {
  registerAllJobs()
  let stopped = false
  const reserved = await sql().reserve()
  // a worker that starts while the previous one still holds the lock tries again on every tick
  const tryLock = async () => {
    const [lock] = await reserved<{ ok: boolean }[]>`select pg_try_advisory_lock(${SCHEDULER_LOCK_KEY}) as ok`
    return lock?.ok === true
  }
  let isScheduler = await tryLock()
  logger().info('worker started', { workerId, scheduler: isScheduler })

  const loop = async () => {
    // jobs in hand; a slot that frees is filled at once, so a slow reading never holds back a reminder tick
    const active = new Set<Promise<unknown>>()
    while (!stopped) {
      try {
        if (env().NODE_ENV === 'test') await loadTestClock()
        const free = CONCURRENCY - active.size
        const jobs = free > 0 ? await claimJobs(workerId, free) : []
        for (const j of jobs) {
          const run: Promise<unknown> = runJob(j)
            .catch((e) => logger().error('job run error', { err: e instanceof Error ? e.message : String(e) }))
            .finally(() => active.delete(run))
          active.add(run)
        }
        if (jobs.length === 0) await Promise.race([Bun.sleep(1000), ...active])
      } catch (e) {
        logger().error('worker loop error', { err: e instanceof Error ? e.message : String(e) })
        await Bun.sleep(2000)
      }
    }
    await Promise.all(active)
  }
  const tick = setInterval(async () => {
    if (stopped) return
    try {
      await requeueStuckJobs()
      if (!isScheduler) {
        isScheduler = await tryLock()
        if (isScheduler) logger().info('worker became scheduler', { workerId })
      }
      if (!isScheduler) return
      await schedulerTick(clock.now())
    } catch (e) {
      logger().error('scheduler error', { err: e instanceof Error ? e.message : String(e) })
    }
  }, 20_000)
  if (isScheduler) void schedulerTick(clock.now())
  const running = loop()
  return async () => {
    stopped = true
    clearInterval(tick)
    await running
    reserved.release()
  }
}

if (import.meta.main) {
  env()
  const stop = await startWorker()
  const shutdown = async () => {
    await stop()
    await closeDb()
    process.exit(0)
  }
  process.on('SIGINT', shutdown)
  process.on('SIGTERM', shutdown)
}
