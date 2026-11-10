import { planExpiryTick } from '../services/billing'
import { buildExport, expireExports } from '../services/exports'
import { runExtraction } from '../services/extraction'
import { indexRecord, installIndexing } from '../services/indexing'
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
  registerScheduledTask({ name: 'cleanup', jobType: 'cleanup', slot: every.hour })
}
