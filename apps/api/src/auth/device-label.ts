/** Short device label from a User-Agent: "Chrome on Android", "Safari on iPhone", "Firefox on Windows". */
export function deviceLabel(ua: string | undefined | null): string {
  const s = ua ?? ''
  const os = /iPhone/.test(s)
    ? 'iPhone'
    : /iPad/.test(s)
      ? 'iPad'
      : /Android/.test(s)
        ? 'Android'
        : /Windows/.test(s)
          ? 'Windows'
          : /Mac OS X|Macintosh/.test(s)
            ? 'Mac'
            : /CrOS/.test(s)
              ? 'ChromeOS'
              : /Linux/.test(s)
                ? 'Linux'
                : ''
  const browser = /SamsungBrowser/.test(s)
    ? 'Samsung Internet'
    : /EdgA?\//.test(s)
      ? 'Edge'
      : /OPR\/|Opera/.test(s)
        ? 'Opera'
        : /Firefox\/|FxiOS/.test(s)
          ? 'Firefox'
          : /CriOS|Chrome\//.test(s)
            ? 'Chrome'
            : /Safari\//.test(s)
              ? 'Safari'
              : ''
  if (browser && os) return `${browser} on ${os}`
  return browser || os || 'Unknown device'
}
