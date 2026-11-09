import { registerJob } from './queue'
import { every, registerScheduledTask } from './scheduler'

/** Register every job handler and periodic task. Called by the worker and by test routes. */
export function registerAllJobs(): void {
  registerJob('noop', async () => {})
  registerScheduledTask({ name: 'cleanup', jobType: 'noop', slot: every.hour })
}
