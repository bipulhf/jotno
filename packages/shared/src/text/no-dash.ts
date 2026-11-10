/**
 * Jotno never shows em dashes. Streamed text (chat answers) is cleaned piece by piece: " — " becomes
 * ", " even when the dash and the spaces around it arrive in different pieces.
 */
export class DashFilter {
  private held = ''
  private afterDash = false
  private lineStart = true

  push(piece: string): string {
    let s = this.held + piece
    this.held = ''
    if (this.afterDash) {
      s = s.replace(/^[ \t]+/, '')
      if (!s) {
        this.afterDash = true
        return ''
      }
      this.afterDash = false
    }
    const endsWithDash = /—[ \t]*$/.test(s)
    if (this.lineStart) s = s.replace(/^[ \t]*—[ \t]*/, '- ')
    s = s.replace(/\n[ \t]*—[ \t]*/g, '\n- ').replace(/[ \t]*—[ \t]*/g, ', ')
    if (endsWithDash) {
      this.afterDash = true
      return this.out(s)
    }
    // hold trailing spaces until we know whether a dash follows them
    const tail = s.match(/[ \t]+$/)
    if (tail) {
      this.held = tail[0]
      s = s.slice(0, -tail[0].length)
    }
    return this.out(s)
  }

  private out(s: string): string {
    if (s) this.lineStart = s.endsWith('\n')
    return s
  }

  /** Whatever is still held back at the end of the stream. */
  end(): string {
    const rest = this.held
    this.held = ''
    this.afterDash = false
    this.lineStart = true
    return rest
  }
}

/** One-shot version for whole strings. */
export const noDash = (s: string): string => {
  const f = new DashFilter()
  return f.push(s) + f.end()
}
