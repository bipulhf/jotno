import { runExtraction } from '../services/extraction'
import { installQuotaCounters } from '../services/quota'
import { cleanupJob, deleteObjectsJob } from './cleanup'
import { processUpload, setAfterFilesReady } from './process-upload'
import { registerJob } from './queue'
import { every, registerScheduledTask } from './scheduler'

/** Register every job handler and periodic task. Called by the worker and by test routes. */
export function registerAllJobs(): void {
  registerJob('noop', async () => {})
  registerJob('process_upload', processUpload)
  registerJob('delete_objects', deleteObjectsJob)
  registerJob('cleanup', cleanupJob)
  registerJob('extract_record', async (p) => runExtraction(String(p.recordId)))
  setAfterFilesReady((id) => runExtraction(id))
  installQuotaCounters()
  registerScheduledTask({ name: 'cleanup', jobType: 'cleanup', slot: every.hour })
}
