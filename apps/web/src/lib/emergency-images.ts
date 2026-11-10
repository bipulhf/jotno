import type { EmergencyCardDto } from '@jotno/shared/types/sharing'
import { drawQr, qrMatrix } from './qr'

/**
 * Client-side PNGs for the emergency QR (01 §10): a phone wallpaper (1080×2340, QR in the lower half
 * so it shows under the lock-screen clock) and a wallet card (85.6 × 54 mm at 300 dpi = 1011×638).
 * Print colours are fixed here (not theme tokens): the images must look the same in any theme.
 */
const INK = '#13201f'
const MUTED = '#4b5b59'
const RED = '#b83a26'
const TEAL = '#0b6672'
const PAPER = '#ffffff'
const FONT = '"Hanken Grotesk", "SolaimanLipi", system-ui, sans-serif'
const HEAD = FONT

export type ImageLabels = { title: string; blood: string; allergies: string; none: string; scan: string; call: string }

async function fontsReady(): Promise<void> {
  try {
    await Promise.all([
      document.fonts.load(`600 64px ${HEAD}`),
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
  const words = text.split(/\s+/)
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (ctx.measureText(next).width <= max) line = next
    else {
      if (line) lines.push(line)
      line = w
    }
  }
  if (line) lines.push(line)
  if (lines.length > limit) {
    const kept = lines.slice(0, limit)
    kept[limit - 1] = `${kept[limit - 1]}…`
    return kept
  }
  return lines
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

const toBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('png failed'))), 'image/png'))

export async function wallpaperPng(card: EmergencyCardDto, url: string, l: ImageLabels): Promise<Blob> {
  await fontsReady()
  const W = 1080
  const H = 2340
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d') as CanvasRenderingContext2D
  ctx.fillStyle = TEAL
  ctx.fillRect(0, 0, W, H)
  // lower half: the panel the finder scans
  const top = 1020
  ctx.fillStyle = PAPER
  roundRect(ctx, 60, top, W - 120, H - top - 120, 48)
  ctx.fillStyle = RED
  roundRect(ctx, 60, top, W - 120, 120, 48)
  ctx.fillRect(60, top + 60, W - 120, 60)
  ctx.fillStyle = PAPER
  ctx.font = `600 52px ${HEAD}`
  ctx.textBaseline = 'middle'
  ctx.fillText(l.title, 110, top + 62)
  ctx.fillStyle = INK
  ctx.textBaseline = 'alphabetic'
  ctx.font = `600 68px ${HEAD}`
  ctx.fillText(wrap(ctx, card.name, 640, 1)[0] ?? '', 110, top + 220)
  ctx.font = `400 40px ${FONT}`
  ctx.fillStyle = MUTED
  ctx.fillText(l.blood, 760, top + 180)
  ctx.fillStyle = RED
  ctx.font = `700 72px ${HEAD}`
  ctx.fillText(card.bloodGroup === 'unknown' ? '?' : card.bloodGroup, 760, top + 250)
  ctx.font = `400 40px ${FONT}`
  ctx.fillStyle = INK
  const allergy = `${l.allergies}: ${card.allergies.map((a) => a.name).join(', ') || l.none}`
  wrap(ctx, allergy, W - 220, 2).forEach((line, i) => {
    ctx.fillText(line, 110, top + 320 + i * 52)
  })
  const q = await qrMatrix(url)
  const qs = 640
  drawQr(ctx, q, (W - qs) / 2, top + 440, qs)
  ctx.fillStyle = MUTED
  ctx.font = `400 40px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(l.scan, W / 2, top + 440 + qs + 70)
  return toBlob(c)
}

export async function walletCardPng(card: EmergencyCardDto, url: string, l: ImageLabels): Promise<Blob> {
  await fontsReady()
  const W = 1011
  const H = 638
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d') as CanvasRenderingContext2D
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = RED
  ctx.fillRect(0, 0, W, 96)
  ctx.fillStyle = PAPER
  ctx.font = `600 44px ${HEAD}`
  ctx.textBaseline = 'middle'
  ctx.fillText(l.title, 40, 50)
  ctx.textBaseline = 'alphabetic'
  const qs = 400
  const q = await qrMatrix(url)
  drawQr(ctx, q, W - qs - 30, 140, qs)
  const textW = W - qs - 100
  ctx.fillStyle = INK
  ctx.font = `600 52px ${HEAD}`
  wrap(ctx, card.name, textW, 2).forEach((line, i) => {
    ctx.fillText(line, 40, 180 + i * 58)
  })
  ctx.font = `400 30px ${FONT}`
  ctx.fillStyle = MUTED
  ctx.fillText(l.blood, 40, 330)
  ctx.fillStyle = RED
  ctx.font = `700 56px ${HEAD}`
  ctx.fillText(card.bloodGroup === 'unknown' ? '?' : card.bloodGroup, 40, 390)
  ctx.fillStyle = INK
  ctx.font = `400 28px ${FONT}`
  wrap(ctx, `${l.allergies}: ${card.allergies.map((a) => a.name).join(', ') || l.none}`, textW, 2).forEach(
    (line, i) => {
      ctx.fillText(line, 40, 450 + i * 36)
    },
  )
  const contact = card.contacts[0]
  if (contact) {
    ctx.font = `600 30px ${FONT}`
    ctx.fillText(`${l.call}: ${contact.name} ${contact.phone}`.slice(0, 48), 40, 560)
  }
  ctx.fillStyle = MUTED
  ctx.font = `400 24px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(l.scan, W - qs / 2 - 30, 140 + qs + 40)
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
