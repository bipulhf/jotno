/**
 * Google Analytics through Firebase — usage statistics only.
 *
 * What never leaves the device: names, phone numbers, emails, record contents, medicines, test values,
 * questions and answers, file names, share/emergency/reset tokens. Events carry only fixed names and
 * small enum/number parameters; page paths have ids and tokens replaced and query strings removed.
 * Public doctor-link and emergency pages (/s/…, /e/…) never load analytics. Ads features are off.
 * People can turn analytics off in Settings (kept on this device).
 */
import type { Analytics } from 'firebase/analytics'

const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyC8ZDdiFCniaq8hn59PcfxCuqS_wiu4uqg',
  authDomain: 'jotno-a940d.firebaseapp.com',
  projectId: 'jotno-a940d',
  storageBucket: 'jotno-a940d.firebasestorage.app',
  messagingSenderId: '1063525932147',
  appId: '1:1063525932147:web:89493aa0977811ad149e06',
  measurementId: 'G-H64SVME7Y2',
}

const OPT_OUT_KEY = 'jt_analytics'
type Param = string | number | boolean
type Params = Record<string, Param | undefined>

let ga: Analytics | null = null
let sdk: typeof import('firebase/analytics') | null = null
let starting: Promise<void> | null = null
const queue: [string, Params][] = []

/** Pages strangers open from a link or QR: no analytics at all there. */
const isPublicTokenPage = (path: string) => /^\/(s|e)\//.test(path)

/** Tests and local development never send statistics to the real property. */
const isLocalHost = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)

export function analyticsEnabled(): boolean {
  if (typeof window === 'undefined' || isLocalHost()) return false
  try {
    return localStorage.getItem(OPT_OUT_KEY) !== 'off'
  } catch {
    return true
  }
}

export function setAnalyticsEnabled(on: boolean): void {
  try {
    if (on) localStorage.removeItem(OPT_OUT_KEY)
    else localStorage.setItem(OPT_OUT_KEY, 'off')
  } catch {
    /* private mode */
  }
  if (ga && sdk) sdk.setAnalyticsCollectionEnabled(ga, on)
  if (on) void startAnalytics()
}

/** Page path with ids and secrets replaced, no query string (e.g. /app/records/:id). */
export function safePath(pathname: string): string {
  return (
    pathname
      .replace(/^\/(s|e)\/[^/]+/, '/$1/:token')
      .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
      .replace(/\/[A-Za-z0-9_-]{20,}(?=\/|$)/g, '/:token') || '/'
  )
}

function clean(params: Params): Record<string, Param> {
  const out: Record<string, Param> = {}
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined) continue
    // only short values: anything long could be text a person typed
    out[k] = typeof v === 'string' ? v.slice(0, 40) : v
  }
  return out
}

/** Load Firebase Analytics once, after the page is idle (never on public token pages, never when off). */
export function startAnalytics(): Promise<void> {
  if (typeof window === 'undefined' || !analyticsEnabled() || isPublicTokenPage(location.pathname))
    return Promise.resolve()
  if (starting) return starting
  starting = (async () => {
    const [{ initializeApp }, a] = await Promise.all([import('firebase/app'), import('firebase/analytics')])
    if (!(await a.isSupported())) return
    const app = initializeApp(FIREBASE_CONFIG)
    // no ads, no ad personalisation, no Google signals: usage statistics only
    a.setConsent({
      analytics_storage: 'granted',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    ga = a.initializeAnalytics(app, {
      config: {
        send_page_view: false,
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: `${location.origin}${safePath(location.pathname)}`,
      },
    })
    sdk = a
    a.setUserProperties(ga, {
      display_mode: matchMedia('(display-mode: standalone)').matches ? 'installed' : 'browser',
    })
    for (const [name, p] of queue.splice(0)) a.logEvent(ga, name, clean(p))
    void webVitals()
  })().catch(() => {
    starting = null
  })
  return starting
}

/** Record an event; queued until analytics has loaded. */
export function track(name: string, params: Params = {}): void {
  if (typeof window === 'undefined' || !analyticsEnabled() || isPublicTokenPage(location.pathname)) return
  if (ga && sdk) sdk.logEvent(ga, name, clean(params))
  else if (queue.length < 50) queue.push([name, params])
}

export function trackPage(pathname: string): void {
  const path = safePath(pathname)
  track('page_view', { page_path: path, page_location: `${location.origin}${path}`, page_title: path })
}

/** Signed-in context: an opaque id (no name/phone) and a few properties for grouping reports. */
export function identify(u: {
  userId: string
  locale: string
  theme: string
  role: string
  plan: string
  familySize: number
}): void {
  void startAnalytics().then(() => {
    if (!ga || !sdk) return
    sdk.setUserId(ga, u.userId)
    sdk.setUserProperties(ga, {
      app_language: u.locale,
      app_theme: u.theme,
      family_role: u.role,
      plan: u.plan,
      family_size: u.familySize >= 6 ? '6+' : String(u.familySize),
    })
  })
}

export function forgetUser(): void {
  if (ga && sdk) sdk.setUserId(ga, null)
}

async function webVitals(): Promise<void> {
  const { onCLS, onINP, onLCP, onFCP, onTTFB } = await import('web-vitals')
  const send = (m: { name: string; value: number; rating: string }) =>
    track('web_vitals', {
      metric: m.name,
      value: Math.round(m.name === 'CLS' ? m.value * 1000 : m.value),
      rating: m.rating,
      page_path: safePath(location.pathname),
    })
  onCLS(send)
  onINP(send)
  onLCP(send)
  onFCP(send)
  onTTFB(send)
}

/** Successful API changes → named events with safe parameters only (never the request body). */
const API_EVENTS: [RegExp, string, Params?][] = [
  [/^POST \/auth\/signup$/, 'sign_up', { method: 'phone' }],
  [/^POST \/auth\/login$/, 'login', { method: 'phone' }],
  [/^POST \/auth\/logout$/, 'logout'],
  [/^POST \/auth\/change-password$/, 'password_changed'],
  [/^POST \/auth\/forgot$/, 'password_reset_requested'],
  [/^POST \/auth\/reset$/, 'password_reset_done'],
  [/^POST \/auth\/verify-email$/, 'email_verified'],
  [/^POST \/uploads\/init$/, 'upload_started'],
  [/^POST \/uploads\/complete$/, 'upload_completed'],
  [/^POST \/review\/[^/]+\/confirm$/, 'record_reviewed'],
  [/^POST \/review\/[^/]+\/file-only$/, 'record_saved_without_ai'],
  [/^POST \/review\/[^/]+\/retry$/, 'record_ai_retry'],
  [/^POST \/records\/manual$/, 'record_added', { record_source: 'manual' }],
  [/^POST \/records\/pharmacy$/, 'record_added', { record_source: 'pharmacy' }],
  [/^POST \/records\/vaccination$/, 'record_added', { record_source: 'vaccination' }],
  [/^PATCH \/records\/[^/]+$/, 'record_edited'],
  [/^DELETE \/records\/[^/]+$/, 'record_deleted'],
  [/^POST \/episodes$/, 'episode_created'],
  [/^POST \/members$/, 'member_added'],
  [/^POST \/members\/[^/]+\/upgrade$/, 'member_login_added'],
  [/^PUT \/members\/[^/]+\/photo$/, 'member_photo_added'],
  [/^POST \/invitations\/[^/]+\/accept$/, 'invitation_accepted'],
  [/^POST \/shares$/, 'share_link_created'],
  [/^POST \/shares\/[^/]+\/revoke$/, 'share_link_turned_off'],
  [/^PATCH \/members\/[^/]+\/emergency$/, 'emergency_card_updated'],
  [/^POST \/members\/[^/]+\/emergency\/rotate$/, 'emergency_qr_changed'],
  [/^POST \/reminders$/, 'reminder_created', { reminder_source: 'custom' }],
  [/^POST \/reminders\/from-record\/[^/]+$/, 'reminder_created', { reminder_source: 'record' }],
  [/^POST \/reminders\/vaccine/, 'reminder_created', { reminder_source: 'vaccine' }],
  [/^POST \/reminders\/[^/]+\/snooze$/, 'reminder_snoozed'],
  [/^DELETE \/reminders\/[^/]+$/, 'reminder_deleted'],
  [/^POST \/push\/subscribe$/, 'notifications_enabled'],
  [/^POST \/push\/unsubscribe$/, 'notifications_disabled'],
  [/^POST \/medicines\/[^/]+\/stop$/, 'medicine_stopped'],
  [/^POST \/chat\/threads$/, 'chat_started'],
  [/^POST \/chat\/actions\/[^/]+\/confirm$/, 'chat_action_confirmed'],
  [/^POST \/chat\/actions\/[^/]+\/cancel$/, 'chat_action_cancelled'],
  [/^POST \/plan\/payments$/, 'payment_submitted'],
  [/^POST \/exports$/, 'data_export_requested'],
  [/^POST \/family\/leave$/, 'family_left'],
  [/^POST \/me\/delete$/, 'account_deleted'],
  [/^PUT \/me\/sessions\/current\/app-lock$/, 'app_lock_changed'],
]

export function trackApi(method: string, path: string): void {
  if (method === 'GET') return
  const key = `${method} ${path.split('?')[0]}`
  for (const [re, name, params] of API_EVENTS) {
    if (re.test(key)) {
      track(name, params ?? {})
      return
    }
  }
}
