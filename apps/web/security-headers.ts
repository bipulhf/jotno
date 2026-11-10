/**
 * Security headers for pages served by the web server (03 §11). HTML gets a Content-Security-Policy
 * with a fresh nonce per response: every inline <script> the SSR emits is stamped with it (Bun's
 * HTMLRewriter), and the router reads it from <meta property="csp-nonce"> for scripts it adds later.
 */
const bucketOrigin = (() => {
  const raw = process.env.S3_PUBLIC_ENDPOINT || process.env.S3_ENDPOINT || ''
  try {
    return raw ? new URL(raw).origin : ''
  } catch {
    return ''
  }
})()
const isHttps = (process.env.APP_URL ?? '').startsWith('https://')

/** Google Analytics through Firebase (usage statistics only; see lib/analytics.ts). */
const GA_SCRIPT = 'https://www.googletagmanager.com'
const GA_CONNECT = [
  'https://*.google-analytics.com',
  'https://*.analytics.google.com',
  'https://*.googletagmanager.com',
  'https://firebase.googleapis.com',
  'https://firebaseinstallations.googleapis.com',
].join(' ')

export function csp(nonce: string): string {
  const bucket = bucketOrigin ? ` ${bucketOrigin}` : ''
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${GA_SCRIPT}`,
    // React style attributes and the toast library's styles are inline
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob:${bucket} https://*.google-analytics.com https://*.googletagmanager.com`,
    `media-src 'self' blob:${bucket}`,
    `connect-src 'self'${bucket} ${GA_CONNECT}`,
    "font-src 'self'",
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}

/** Headers every response from the web server carries. */
export function baseHeaders(h: Headers): void {
  h.set('X-Content-Type-Options', 'nosniff')
  if (!h.has('Referrer-Policy')) h.set('Referrer-Policy', 'same-origin')
  h.set('Permissions-Policy', 'camera=(self), microphone=(), geolocation=(), payment=(), usb=()')
  h.set('X-Frame-Options', 'DENY')
  if (isHttps) h.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
}

/** Stamp a nonce on inline scripts and add the CSP header to an HTML response. */
export function secureHtml(res: Response): Response {
  const headers = new Headers(res.headers)
  baseHeaders(headers)
  if (!(headers.get('content-type') ?? '').includes('text/html'))
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
  const nonce = crypto.randomUUID().replace(/-/g, '')
  headers.set('Content-Security-Policy', csp(nonce))
  headers.delete('Content-Length')
  const out = new HTMLRewriter()
    .on('script', {
      element(el) {
        el.setAttribute('nonce', nonce)
      },
    })
    .on('head', {
      element(el) {
        el.prepend(`<meta property="csp-nonce" content="${nonce}">`, { html: true })
      },
    })
    .transform(new Response(res.body, { status: res.status, statusText: res.statusText, headers }))
  return out
}
