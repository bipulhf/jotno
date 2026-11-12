import { smsEnabled as enabledFor } from '@jotno/shared/env'
import { maskPhone } from '@jotno/shared/phone'
import { env } from '../config'
import { logger } from '../logger'

/** Messages "sent" in sink mode (tests read the code from here). */
const outbox: { phone: string; text: string }[] = []

export const smsEnabled = (): boolean => enabledFor(env())

export function sinkOutbox(): readonly { phone: string; text: string }[] {
  return outbox
}
export function clearSinkOutbox(): void {
  outbox.length = 0
}

/**
 * Send one SMS through OneCodeSoft (bulk SMS v3: `POST {base}/v3/send-sms`, bearer key). Throws when the provider
 * does not accept the message. The text is never logged.
 */
export async function sendSms(phoneE164: string, text: string): Promise<void> {
  const e = env()
  if (e.SMS_MODE === 'sink') {
    outbox.push({ phone: phoneE164, text })
    return
  }
  if (!smsEnabled()) throw new Error('sms not configured')
  const body: Record<string, string> = { number: phoneE164.replace(/^\+/, ''), message: text }
  if (e.SMS_SENDER_ID) body.senderid = e.SMS_SENDER_ID
  try {
    const res = await fetch(`${e.SMS_API_URL.replace(/\/+$/, '')}/v3/send-sms`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${e.SMS_API_KEY}`,
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    })
    const json = (await res.json().catch(() => null)) as {
      status?: string
      results?: { status?: string }[]
    } | null
    const first = json?.results?.[0]?.status
    const accepted = res.ok && json?.status === 'success' && (first === undefined || first === 'sent')
    if (!accepted) throw new Error(`sms rejected (${res.status})`)
  } catch (err) {
    logger().error('sms send failed', {
      phone: maskPhone(phoneE164),
      err: err instanceof Error ? err.message : 'error',
    })
    throw err
  }
}
