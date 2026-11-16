import { jobs } from '@jotno/db/schema/core'
import { clock } from '@jotno/shared/clock'
import { and, eq, inArray } from 'drizzle-orm'
import { type DbOrTx, db, sql } from '../db'
import { logger } from '../logger'

export type JobRow = typeof jobs.$inferSelect
/** `signal` is aborted when the job runs past its time limit: a handler that passes it on stops its work then. */
export type JobHandler = (payload: Record<string, unknown>, job: JobRow, signal: AbortSignal) => Promise<void>

export const DEFAULT_JOB_TIMEOUT_MS = 120_000
/**
 * A job still marked `running` after this long belongs to a worker that was killed (`requeueStuckJobs`). Every
 * job's time limit stays below it, so a job that is still alive is never handed to a second worker.
 */
export const STUCK_AFTER_MS = 10 * 60_000

const handlers = new Map<string, { run: JobHandler; timeoutMs: number }>()

export function registerJob(type: string, handler: JobHandler, opts: { timeoutMs?: number } = {}): void {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_JOB_TIMEOUT_MS
  if (timeoutMs >= STUCK_AFTER_MS) throw new Error(`job ${type}: time limit must be below ${STUCK_AFTER_MS} ms`)
  handlers.set(type, { run: handler, timeoutMs })
}

export function registeredJobTypes(): string[] {
  return [...handlers.keys()]
}

export const BACKOFF_MS = [30_000, 120_000, 600_000] as const

export async function enqueue(
  type: string,
  payload: Record<string, unknown> = {},
  opts: { runAt?: Date; priority?: number; dedupeKey?: string; maxAttempts?: number; tx?: DbOrTx } = {},
): Promise<string | null> {
  const q = opts.tx ?? db()
  const rows = await q
    .insert(jobs)
    .values({
      type,
      payload,
      runAt: opts.runAt ?? clock.now(),
      priority: opts.priority ?? 5,
      maxAttempts: opts.maxAttempts ?? 3,
      ...(opts.dedupeKey ? { dedupeKey: opts.dedupeKey } : {}),
    })
    .onConflictDoNothing()
    .returning({ id: jobs.id })
  return rows[0]?.id ?? null
}

/** Claim up to `limit` due jobs (FOR UPDATE SKIP LOCKED). */
export async function claimJobs(workerId: string, limit = 3): Promise<JobRow[]> {
  const now = clock.now().toISOString()
  const rows = await sql()<{ id: string }[]>`
    update jobs set status = 'running', locked_at = ${now}::timestamptz, locked_by = ${workerId}, attempts = attempts + 1
    where id in (
      select id from jobs
      where status = 'queued' and run_at <= ${now}::timestamptz
      order by priority, run_at
      limit ${limit}
      for update skip locked
    )
    returning id`
  if (rows.length === 0) return []
  return db()
    .select()
    .from(jobs)
    .where(
      inArray(
        jobs.id,
        rows.map((r) => r.id),
      ),
    )
}

export async function runJob(job: JobRow, timeoutMs?: number): Promise<'done' | 'retry' | 'failed'> {
  const handler = handlers.get(job.type)
  // past the time limit the handler is told to stop, so its work does not go on beside a retry
  const ctrl = new AbortController()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    if (!handler) throw new Error(`No handler for job type ${job.type}`)
    const limit = timeoutMs ?? handler.timeoutMs
    await Promise.race([
      handler.run(job.payload, job, ctrl.signal),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const late = new Error('job timeout')
          ctrl.abort(late)
          reject(late)
        }, limit)
      }),
    ])
    clearTimeout(timer)
    await db()
      .update(jobs)
      .set({ status: 'done', finishedAt: clock.now(), lockedAt: null, lockedBy: null })
      .where(eq(jobs.id, job.id))
    return 'done'
  } catch (e) {
    clearTimeout(timer)
    const message = e instanceof Error ? e.message : String(e)
    const finalFail = job.attempts >= job.maxAttempts
    logger().warn('job failed', {
      jobId: job.id,
      type: job.type,
      attempt: job.attempts,
      final: finalFail,
      err: message,
    })
    const backoff = BACKOFF_MS[Math.min(job.attempts - 1, BACKOFF_MS.length - 1)] ?? 600_000
    await db()
      .update(jobs)
      .set(
        finalFail
          ? {
              status: 'failed',
              lastError: message.slice(0, 1000),
              finishedAt: clock.now(),
              lockedAt: null,
              lockedBy: null,
            }
          : {
              status: 'queued',
              lastError: message.slice(0, 1000),
              runAt: new Date(clock.nowMs() + backoff),
              lockedAt: null,
              lockedBy: null,
            },
      )
      .where(eq(jobs.id, job.id))
    return finalFail ? 'failed' : 'retry'
  }
}

/**
 * Jobs still marked `running` long after any handler could be alive belong to a worker that was killed. They go
 * back to the queue, or fail when their attempts are used up.
 */
export async function requeueStuckJobs(staleMs = STUCK_AFTER_MS): Promise<number> {
  const now = clock.now().toISOString()
  const cutoff = new Date(clock.nowMs() - staleMs).toISOString()
  const rows = await sql()`
    update jobs set
      status = case when attempts >= max_attempts then 'failed'::job_status else 'queued'::job_status end,
      finished_at = case when attempts >= max_attempts then ${now}::timestamptz else null end,
      run_at = ${now}::timestamptz,
      last_error = 'worker stopped',
      locked_at = null,
      locked_by = null
    where status = 'running' and locked_at < ${cutoff}::timestamptz
    returning id`
  if (rows.length) logger().warn('stuck jobs requeued', { count: rows.length })
  return rows.length
}

/** Run due jobs until none are left (tests: `/__test/run-jobs`). Retries are not waited for. */
export async function drainQueue(
  workerId = 'drain',
  maxRounds = 200,
): Promise<{ done: number; failed: number; retry: number }> {
  const stats = { done: 0, failed: 0, retry: 0 }
  for (let i = 0; i < maxRounds; i++) {
    const claimed = await claimJobs(workerId, 5)
    if (claimed.length === 0) break
    for (const job of claimed) stats[await runJob(job)]++
  }
  return stats
}

/** Requeue a failed job (admin → Jobs → Retry). */
export async function retryJob(id: string): Promise<boolean> {
  const rows = await db()
    .update(jobs)
    .set({ status: 'queued', attempts: 0, runAt: clock.now(), lastError: null, finishedAt: null })
    .where(and(eq(jobs.id, id), eq(jobs.status, 'failed')))
    .returning({ id: jobs.id })
  return rows.length > 0
}
