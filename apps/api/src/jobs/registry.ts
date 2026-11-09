import { cleanupJob, deleteObjectsJob } from './cleanup'
import { processUpload } from './process-upload'
import { registerJob } from './queue'
import { every, registerScheduledTask } from './scheduler'

/** Register every job handler and periodic task. Called by the worker and by test routes. */
export function registerAllJobs(): void {
  registerJob('noop', async () => {})
  registerJob('process_upload', processUpload)
  registerJob('delete_objects', deleteObjectsJob)
  registerJob('cleanup', cleanupJob)
  registerScheduledTask({ name: 'cleanup', jobType: 'cleanup', slot: every.hour })
}
