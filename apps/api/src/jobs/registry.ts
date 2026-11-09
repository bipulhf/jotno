import { runExtraction } from '../services/extraction'
import { indexRecord, installIndexing } from '../services/indexing'
import { installQuotaCounters } from '../services/quota'
import { reminderTick } from '../services/reminders'
import { runShareSummary } from '../services/shares'
import { installWebPush } from '../services/webpush'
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
  registerJob('index_record', async (p) => indexRecord(String(p.recordId)))
  registerJob('reminder_tick', async () => {
    await reminderTick()
  })
  registerScheduledTask({ name: 'reminder_tick', jobType: 'reminder_tick', slot: every.minute })
  installWebPush()
  registerJob('share_summary', async (p) => runShareSummary(String(p.shareId)))
  installIndexing()
  registerScheduledTask({ name: 'cleanup', jobType: 'cleanup', slot: every.hour })
}
