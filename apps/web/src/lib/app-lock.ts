import { createStore, del, get, set, type UseStore } from 'idb-keyval'
import { useSyncExternalStore } from 'react'

/**
 * App lock (01 §3.11, 03 §9), per device. The PIN is a PBKDF2-SHA256 hash (210k iterations, random
 * salt) in IndexedDB. A non-secret flag in localStorage lets the very first render know the app is
 * locked, so nothing shows before the PIN. Biometric unlock uses a WebAuthn platform credential;
 * the challenge is made here because this gate only protects the screen, not the server session.
 */
export type LockTimeout = 0 | 1 | 5 | 15
export type LockConfig = {
  salt: string
  hash: string
  iterations: number
  length: number
  timeoutMin: LockTimeout
  credentialId: string | null
  failures: number
}

const ITERATIONS = 210_000
const FLAG = 'jt_lock'
export const MAX_FAILURES = 5

let store: UseStore | null = null
const db = () => {
  store ??= createStore('jotno-lock', 'kv')
  return store
}

const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    key,
    256,
  )
  return b64(bits)
}

const flagged = () => {
  try {
    return localStorage.getItem(FLAG) !== null
  } catch {
    return false
  }
}
const timeoutFromFlag = (): number => {
  try {
    return Number(localStorage.getItem(FLAG) ?? '1')
  } catch {
    return 1
  }
}

export async function readLock(): Promise<LockConfig | null> {
  try {
    return (await get<LockConfig>('config', db())) ?? null
  } catch {
    return null
  }
}

export async function setPin(pin: string, timeoutMin: LockTimeout, keep?: Partial<LockConfig>): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const config: LockConfig = {
    salt: b64(salt),
    hash: await derive(pin, salt, ITERATIONS),
    iterations: ITERATIONS,
    length: pin.length,
    timeoutMin,
    credentialId: keep?.credentialId ?? null,
    failures: 0,
  }
  await set('config', config, db())
  localStorage.setItem(FLAG, String(timeoutMin))
}

export async function updateLock(patch: Partial<LockConfig>): Promise<void> {
  const c = await readLock()
  if (!c) return
  const next = { ...c, ...patch }
  await set('config', next, db())
  localStorage.setItem(FLAG, String(next.timeoutMin))
}

export async function removeLock(): Promise<void> {
  try {
    await del('config', db())
  } catch {
    /* nothing stored */
  }
  try {
    localStorage.removeItem(FLAG)
  } catch {
    /* private mode */
  }
  // never unlocks here: on lock-out the screen stays locked until the page leaves for /login
}

/** Check a PIN; counts failures. Returns 'ok', 'wrong' or 'wipe' (the 5th wrong PIN). */
export async function checkPin(pin: string): Promise<'ok' | 'wrong' | 'wipe'> {
  const c = await readLock()
  if (!c) return 'ok'
  if ((await derive(pin, unb64(c.salt), c.iterations)) === c.hash) {
    await updateLock({ failures: 0 })
    return 'ok'
  }
  const failures = c.failures + 1
  await updateLock({ failures })
  return failures >= MAX_FAILURES ? 'wipe' : 'wrong'
}

// ── biometric (WebAuthn platform authenticator) ──
export async function biometricAvailable(): Promise<boolean> {
  try {
    return (
      typeof PublicKeyCredential !== 'undefined' &&
      (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable())
    )
  } catch {
    return false
  }
}

export async function registerBiometric(user: { id: string; name: string }): Promise<string> {
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Jotno', id: location.hostname },
      user: { id: new TextEncoder().encode(user.id), name: user.name, displayName: user.name },
      pubKeyCredParams: [
        { type: 'public-key', alg: -7 },
        { type: 'public-key', alg: -257 },
      ],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
      timeout: 60_000,
    },
  })) as PublicKeyCredential | null
  if (!cred) throw new Error('no credential')
  const id = b64(cred.rawId)
  await updateLock({ credentialId: id })
  return id
}

export async function verifyBiometric(credentialId: string): Promise<boolean> {
  try {
    const r = await navigator.credentials.get({
      publicKey: {
        challenge: crypto.getRandomValues(new Uint8Array(32)),
        allowCredentials: [{ type: 'public-key', id: unb64(credentialId) as BufferSource }],
        userVerification: 'required',
        timeout: 60_000,
      },
    })
    return r !== null
  } catch {
    return false
  }
}

// ── locked / unlocked ──
let locked = typeof window !== 'undefined' && flagged()
const listeners = new Set<() => void>()
export const lockState = {
  get: () => locked,
  set(v: boolean) {
    locked = v
    for (const l of listeners) l()
  },
  subscribe(l: () => void) {
    listeners.add(l)
    return () => listeners.delete(l)
  },
}

export function useLocked(): boolean {
  return useSyncExternalStore(lockState.subscribe, lockState.get, () => false)
}

let hiddenAt: number | null = null
let watching = false
/** Lock after the app was in the background longer than the timeout (03 §9). */
export function watchLock(now: () => number = () => Date.now()): void {
  if (watching || typeof document === 'undefined') return
  watching = true
  document.addEventListener('visibilitychange', () => {
    if (!flagged()) return
    if (document.visibilityState === 'hidden') hiddenAt = now()
    else if (hiddenAt !== null) {
      if (now() - hiddenAt >= timeoutFromFlag() * 60_000) lockState.set(true)
      hiddenAt = null
    }
  })
}

export const isLockEnabled = flagged
