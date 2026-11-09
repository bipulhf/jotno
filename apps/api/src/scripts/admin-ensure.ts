import { env } from '../config'
import { closeDb } from '../db'
import { ensurePlatformAdmin } from '../services/platform-admin'

const e = env()
if (!e.PLATFORM_ADMIN_PHONE) {
  console.error('Set PLATFORM_ADMIN_PHONE (and PLATFORM_ADMIN_PASSWORD for a new account).')
  process.exit(1)
}
const r = await ensurePlatformAdmin(e.PLATFORM_ADMIN_PHONE, e.PLATFORM_ADMIN_PASSWORD)
console.log(
  r.created
    ? 'Platform admin created — change the password on first login.'
    : 'Existing user marked as platform admin.',
)
await closeDb()
