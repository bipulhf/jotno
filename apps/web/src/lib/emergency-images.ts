import type { EmergencyCardDto } from '@jotno/shared/types/sharing'
import { drawQr, qrMatrix } from './qr'

/**
 * Client-side PNGs for the emergency QR (01 §10): a phone wallpaper (1080×2340, QR in the lower half
 * so it shows under the lock-screen clock) and a wallet card (85.6 × 54 mm at 300 dpi = 1011×638).
 * Print colours are fixed here (not theme tokens): the images must look the same in any theme.
 */
const INK = '#16151B'
const MUTED = '#5A5963'
const RED = '#C0281F'
const RED_BG = '#FFE9E4'
const LINE = '#D9D9DE'
const PAPER = '#FFFFFF'
const FONT = '"Hanken Grotesk", "SolaimanLipi", system-ui, sans-serif'

export type ImageLabels = { title: string; blood: string; allergies: string; none: string; scan: string; call: string }

async function fontsReady(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load(`700 64px ${FONT}`),
      document.fonts.load(`400 40px ${FONT}`),
      // Bangla faces are unicode-range subsets: they load only for Bangla text
      document.fonts.load('400 40px "SolaimanLipi"', 'অ'),
      document.fonts.load('700 40px "SolaimanLipi"', 'অ'),
    ])
  } catch {
    /* fall back to system fonts */
  }
}

/** Wrap `text` into lines no wider than `max`; at most `limit` lines (the last one ends with …). */
function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, limit: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const w of text.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w
    if (ctx.measureText(next).width <= max) line = next
    else {
      if (line) lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  if (lines.length <= limit) return lines.map((l) => clipText(ctx, l, max))
  const kept = lines.slice(0, limit)
  kept[limit - 1] = clipText(ctx, `${kept[limit - 1]}…`, max)
  return kept
}

/** Trim one line (e.g. a single long word) until it fits `max`. */
function clipText(ctx: CanvasRenderingContext2D, text: string, max: number): string {
  if (ctx.measureText(text).width <= max) return text
  let s = text.replace(/…$/, '')
  while (s.length > 1 && ctx.measureText(`${s}…`).width > max) s = s.slice(0, -1)
  return `${s}…`
}

function fillRound(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number | number[]) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

/** White medical cross in a white ring: the "emergency" mark on the red header. */
function crossMark(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.strokeStyle = PAPER
  ctx.lineWidth = Math.max(3, r * 0.14)
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = PAPER
  const arm = r * 0.56
  const t = r * 0.36
  fillRound(ctx, cx - t / 2, cy - arm, t, arm * 2, t * 0.2)
  fillRound(ctx, cx - arm, cy - t / 2, arm * 2, t, t * 0.2)
}

/** Red header band with the mark and title, vertically centred. */
function header(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, pad: number, title: string) {
  const r = h * 0.24
  crossMark(ctx, x + pad + r, y + h / 2, r)
  ctx.fillStyle = PAPER
  ctx.font = `700 ${Math.round(h * 0.36)}px ${FONT}`
  ctx.textBaseline = 'middle'
  const tx = x + pad + r * 2 + h * 0.18
  ctx.fillText(clipText(ctx, title, x + w - pad - tx), tx, y + h / 2 + 2)
  ctx.textBaseline = 'alphabetic'
}

const bloodText = (card: EmergencyCardDto) => (card.bloodGroup === 'unknown' ? '?' : card.bloodGroup)
const allergyText = (card: EmergencyCardDto, l: ImageLabels) => card.allergies.map((a) => a.name).join(', ') || l.none

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('png failed'))), 'image/png'))

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d') as CanvasRenderingContext2D]
}

export async function wallpaperPng(card: EmergencyCardDto, url: string, l: ImageLabels): Promise<Blob> {
  await fontsReady()
  const W = 1080
  const H = 2340
  const [c, ctx] = canvas(W, H)
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, W, H)

  const X = 60
  const CW = W - X * 2
  const P = 48
  const inner = CW - P * 2
  const HEAD_H = 112
  const BADGE_W = 190
  const BADGE_H = 132
  const QR = 480

  // measure first, so the card hugs its content and sits below the lock-screen clock
  ctx.font = `700 68px ${FONT}`
  const nameLines = wrap(ctx, card.name, inner - BADGE_W - 32, 2)
  const nameH = Math.max(nameLines.length * 78, BADGE_H)
  ctx.font = `400 38px ${FONT}`
  const allergyLines = wrap(ctx, allergyText(card, l), inner - 56, 2)
  const allergyH = 28 + 34 + allergyLines.length * 50 + 14
  const contact = card.contacts[0]
  const contactH = contact ? 24 + 98 : 0
  ctx.font = `400 32px ${FONT}`
  const scanLines = wrap(ctx, l.scan, inner, 2)
  const cardH = HEAD_H + P + nameH + 28 + allergyH + contactH + 48 + QR + 16 + scanLines.length * 42 + P - 8
  const top = Math.max(880, H - 160 - cardH)

  ctx.fillStyle = PAPER
  fillRound(ctx, X, top, CW, cardH, 44)
  ctx.fillStyle = RED
  fillRound(ctx, X, top, CW, HEAD_H, [44, 44, 0, 0])
  header(ctx, X, top, CW, HEAD_H, P, l.title)

  let y = top + HEAD_H + P
  // name, with the blood group badge on the right
  ctx.fillStyle = INK
  ctx.font = `700 68px ${FONT}`
  nameLines.forEach((line, i) => {
    ctx.fillText(line, X + P, y + 62 + i * 78)
  })
  const bx = X + CW - P - BADGE_W
  ctx.fillStyle = RED
  fillRound(ctx, bx, y, BADGE_W, BADGE_H, 26)
  ctx.fillStyle = PAPER
  fillRound(ctx, bx + 6, y + 6, BADGE_W - 12, BADGE_H - 12, 20)
  ctx.textAlign = 'center'
  ctx.fillStyle = MUTED
  ctx.font = `400 26px ${FONT}`
  ctx.fillText(clipText(ctx, l.blood, BADGE_W - 28), bx + BADGE_W / 2, y + 44)
  ctx.fillStyle = RED
  ctx.font = `700 66px ${FONT}`
  ctx.fillText(bloodText(card), bx + BADGE_W / 2, y + 110)
  ctx.textAlign = 'left'
  y += nameH + 28

  // allergies on a pale red panel: the one thing a first-aider must not miss
  ctx.fillStyle = RED_BG
  fillRound(ctx, X + P, y, inner, allergyH, 24)
  ctx.fillStyle = RED
  ctx.font = `700 30px ${FONT}`
  ctx.fillText(l.allergies, X + P + 28, y + 28 + 26)
  ctx.fillStyle = INK
  ctx.font = `400 38px ${FONT}`
  allergyLines.forEach((line, i) => {
    ctx.fillText(line, X + P + 28, y + 28 + 34 + 40 + i * 50)
  })
  y += allergyH

  if (contact) {
    y += 24
    ctx.fillStyle = MUTED
    ctx.font = `400 30px ${FONT}`
    ctx.fillText(l.call, X + P, y + 30)
    ctx.fillStyle = INK
    ctx.font = `700 44px ${FONT}`
    ctx.fillText(clipText(ctx, `${contact.name} · ${contact.phone}`, inner), X + P, y + 86)
    y += 98
  }

  y += 48
  ctx.strokeStyle = LINE
  ctx.lineWidth = 2
  ctx.setLineDash([12, 10])
  ctx.beginPath()
  ctx.moveTo(X + P, y - 24)
  ctx.lineTo(X + CW - P, y - 24)
  ctx.stroke()
  ctx.setLineDash([])
  drawQr(ctx, await qrMatrix(url), (W - QR) / 2, y, QR)
  y += QR + 16

  ctx.fillStyle = MUTED
  ctx.font = `400 32px ${FONT}`
  ctx.textAlign = 'center'
  scanLines.forEach((line, i) => {
    ctx.fillText(line, W / 2, y + 30 + i * 42)
  })
  return toBlob(c)
}

export async function walletCardPng(card: EmergencyCardDto, url: string, l: ImageLabels): Promise<Blob> {
  await fontsReady()
  const W = 1011
  const H = 638
  const [c, ctx] = canvas(W, H)
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, W, H)
  const HEAD_H = 104
  const P = 40
  ctx.fillStyle = RED
  ctx.fillRect(0, 0, W, HEAD_H)
  header(ctx, 0, 0, W, HEAD_H, P, l.title)

  // QR on the right, its caption wrapped under it
  const QR = 340
  const qx = W - P - QR + 12
  const qy = HEAD_H + 22
  drawQr(ctx, await qrMatrix(url), qx, qy, QR)
  ctx.fillStyle = MUTED
  ctx.font = `400 22px ${FONT}`
  ctx.textAlign = 'center'
  wrap(ctx, l.scan, QR - 20, 2).forEach((line, i) => {
    ctx.fillText(line, qx + QR / 2, qy + QR + 26 + i * 28)
  })
  ctx.textAlign = 'left'

  const colW = qx - P - 24
  let y = HEAD_H + 70
  ctx.fillStyle = INK
  ctx.font = `700 50px ${FONT}`
  const nameLines = wrap(ctx, card.name, colW, 2)
  nameLines.forEach((line, i) => {
    ctx.fillText(line, P, y + i * 58)
  })
  y += (nameLines.length - 1) * 58 + 28

  // blood group badge with its label beside it
  ctx.font = `700 42px ${FONT}`
  const bw = Math.max(100, ctx.measureText(bloodText(card)).width + 40)
  ctx.fillStyle = RED
  fillRound(ctx, P, y, bw, 66, 16)
  ctx.fillStyle = PAPER
  fillRound(ctx, P + 4, y + 4, bw - 8, 58, 12)
  ctx.fillStyle = RED
  ctx.textAlign = 'center'
  ctx.fillText(bloodText(card), P + bw / 2, y + 48)
  ctx.textAlign = 'left'
  ctx.fillStyle = MUTED
  ctx.font = `400 24px ${FONT}`
  ctx.fillText(clipText(ctx, l.blood, colW - bw - 16), P + bw + 16, y + 42)
  y += 66 + 44

  ctx.fillStyle = RED
  ctx.font = `700 22px ${FONT}`
  ctx.fillText(clipText(ctx, l.allergies, colW), P, y)
  ctx.fillStyle = INK
  ctx.font = `400 28px ${FONT}`
  const contact = card.contacts[0]
  const allergyRoom = contact ? 2 : 3
  wrap(ctx, allergyText(card, l), colW, allergyRoom).forEach((line, i) => {
    ctx.fillText(line, P, y + 38 + i * 36)
  })

  if (contact) {
    ctx.fillStyle = MUTED
    ctx.font = `400 22px ${FONT}`
    ctx.fillText(clipText(ctx, l.call, colW), P, H - 64)
    ctx.fillStyle = INK
    ctx.font = `700 30px ${FONT}`
    ctx.fillText(clipText(ctx, `${contact.name} · ${contact.phone}`, colW), P, H - 28)
  }

  // thin cut line around the edge for printing
  ctx.strokeStyle = LINE
  ctx.lineWidth = 3
  ctx.strokeRect(1.5, 1.5, W - 3, H - 3)
  return toBlob(c)
}

/** Hand a blob to the user as a file. */
export function download(blob: Blob, name: string): void {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}
