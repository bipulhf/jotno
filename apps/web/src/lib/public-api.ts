/**
 * Fetch for the public share/emergency pages, which render on the server (SSR) and in the browser.
 * On the server the API is reached directly (API_INTERNAL_URL, else the proxy target); in the
 * browser through the same-origin `/api`.
 */
export async function publicGet<T>(path: string): Promise<{ status: number; body: T | null }> {
  return getJson<T>(`/api/v1/public${path}`)
}

/** Public website data (pricing plans). Never throws: a failed request reads as an empty answer. */
export async function siteGet<T>(path: string): Promise<{ status: number; body: T | null }> {
  try {
    return await getJson<T>(`/api/v1/site${path}`)
  } catch {
    return { status: 0, body: null }
  }
}

async function getJson<T>(path: string): Promise<{ status: number; body: T | null }> {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {}
  const base =
    typeof window === 'undefined' ? (env.API_INTERNAL_URL ?? env.API_PROXY_URL ?? 'http://localhost:3001') : ''
  const res = await fetch(`${base}${path}`, { headers: { accept: 'application/json' } })
  if (!res.ok) return { status: res.status, body: null }
  return { status: res.status, body: (await res.json()) as T }
}
