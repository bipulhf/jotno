/**
 * QR codes (lazy: the encoder loads only on screens that show one). We draw the module grid ourselves
 * so the same code renders as SVG on screen and onto canvas for the wallpaper and wallet card.
 */
export type QrMatrix = { size: number; dark: (x: number, y: number) => boolean }

export async function qrMatrix(text: string): Promise<QrMatrix> {
  const { create } = await import('qrcode')
  const qr = create(text, { errorCorrectionLevel: 'M' })
  const { size, data } = qr.modules
  return { size, dark: (x, y) => data[y * size + x] === 1 }
}

/** One SVG path for all dark modules, in module units (viewBox includes a 4-module quiet zone). */
export function qrPath(m: QrMatrix): string {
  let d = ''
  for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.dark(x, y)) d += `M${x + 4} ${y + 4}h1v1h-1z`
  return d
}

/** Draw the code at (x, y) with the given width (quiet zone included), dark on light. */
export function drawQr(ctx: CanvasRenderingContext2D, m: QrMatrix, x: number, y: number, width: number): void {
  const cell = width / (m.size + 8)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(x, y, width, width)
  ctx.fillStyle = '#000000'
  for (let r = 0; r < m.size; r++)
    for (let c = 0; c < m.size; c++)
      if (m.dark(c, r)) ctx.fillRect(x + (c + 4) * cell, y + (r + 4) * cell, Math.ceil(cell), Math.ceil(cell))
}
