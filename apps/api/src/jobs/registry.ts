import { planExpiryTick } from '../services/billing'
import { buildExport, expireExports } from '../services/exports'
import { READING_JOB_TIMEOUT_MS, runExtraction } from '../services/extraction'
import { indexRecord, installIndexing, reindexMissing } from '../services/indexing'
import { installQuotaCounters } from '../services/quota'
import { reminderTick } from '../services/reminders'
import { runShareSummary } from '../services/shares'
import { installWebPush } from '../services/webpush'
import { cleanupJob, deleteObjectsJob } from './cleanup'
import { processUpload, setAfterFilesReady } from './process-upload'
import { registerJob } from './queue'
import { mergeDrug, refreshLabNameStats, remapLabName } from './reference-maintenance'
import { every, registerScheduledTask } from './scheduler'

/** Register every job handler and periodic task. Called by the worker and by test routes. */
export function registerAllJobs(): void {
  registerJob('noop', async () => {})
  // jobs that read a document get the reading's own time limit; everything else keeps the default
  registerJob('process_upload', processUpload, { timeoutMs: READING_JOB_TIMEOUT_MS })
  registerJob('delete_objects', deleteObjectsJob)
  registerJob('cleanup', cleanupJob)
  registerJob('extract_record', async (p, _job, signal) => runExtraction(String(p.recordId), { signal }), {
    timeoutMs: READING_JOB_TIMEOUT_MS,
  })
  setAfterFilesReady((id, signal) => runExtraction(id, { signal }))
  installQuotaCounters()
  registerJob('index_record', async (p) => indexRecord(String(p.recordId)))
  registerJob('reminder_tick', async () => {
    await reminderTick()
  })
  registerScheduledTask({ name: 'reminder_tick', jobType: 'reminder_tick', slot: every.minute })
  installWebPush()
  registerJob('share_summary', async (p) => runShareSummary(String(p.shareId)))
  registerJob('build_export', async (p) => buildExport(String(p.exportId)))
  registerJob('plan_expiry', async () => {
    await planExpiryTick()
    await expireExports()
  })
  registerScheduledTask({ name: 'plan_expiry', jobType: 'plan_expiry', slot: every.hour })
  registerJob('lab_name_stats', async () => refreshLabNameStats())
  registerScheduledTask({ name: 'lab_name_stats', jobType: 'lab_name_stats', slot: every.hour })
  registerJob('remap_lab_name', async (p) => remapLabName(String(p.rawName)))
  registerJob('merge_drug', async (p) => mergeDrug(String(p.keepId), String(p.dropId)))
  installIndexing()
  registerJob('reindex_missing', async () => {
    await reindexMissing()
  })
  registerScheduledTask({ name: 'reindex_missing', jobType: 'reindex_missing', slot: every.hour })
  registerScheduledTask({ name: 'cleanup', jobType: 'cleanup', slot: every.hour })
}
