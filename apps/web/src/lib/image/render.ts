import { detectDocument, type Rect, scanEnhance } from './scan'

export type Rotation = 0 | 90 | 180 | 270
export const MAX_EDGE = 2400
export const JPEG_QUALITY = 0.82

/** Decode with EXIF orientation applied (metadata is dropped when we re-encode). */
export function loadBitmap(file: Blob): Promise<ImageBitmap> {
  return createImageBitmap(file, { imageOrientation: 'from-image' })
}

function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('canvas unavailable')
  ctx.imageSmoothingQuality = 'high'
  return ctx
}

/** Suggested crop (paper region) in bitmap pixels, or the full frame. */
export function suggestCrop(bmp: ImageBitmap): { rect: Rect; detected: boolean } {
  const scale = Math.min(1, 320 / Math.max(bmp.width, bmp.height))
  const c = canvas(bmp.width * scale, bmp.height * scale)
  const ctx = ctx2d(c)
  ctx.drawImage(bmp, 0, 0, c.width, c.height)
  const r = detectDocument({ ...ctx.getImageData(0, 0, c.width, c.height), width: c.width, height: c.height })
  if (!r) return { rect: { x: 0, y: 0, w: bmp.width, h: bmp.height }, detected: false }
  return { rect: { x: r.x / scale, y: r.y / scale, w: r.w / scale, h: r.h / scale }, detected: true }
}

/** Crop → rotate → resize (≤ 2400 px) → optional scanner enhance → JPEG blob. */
export async function renderPage(opts: {
  bitmap: ImageBitmap
  crop: Rect
  rotation: Rotation
  enhance: boolean
  maxEdge?: number
  quality?: number
}): Promise<Blob> {
  const { bitmap, crop, rotation, enhance } = opts
  const maxEdge = opts.maxEdge ?? MAX_EDGE
  const scale = Math.min(1, maxEdge / Math.max(crop.w, crop.h))
  const cw = crop.w * scale
  const ch = crop.h * scale
  const rotated = rotation === 90 || rotation === 270
  const out = canvas(rotated ? ch : cw, rotated ? cw : ch)
  const ctx = ctx2d(out)
  ctx.translate(out.width / 2, out.height / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.drawImage(bitmap, crop.x, crop.y, crop.w, crop.h, -cw / 2, -ch / 2, cw, ch)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if (enhance) {
    const img = ctx.getImageData(0, 0, out.width, out.height)
    scanEnhance({ data: img.data, width: img.width, height: img.height })
    ctx.putImageData(img, 0, 0)
  }
  const blob = await new Promise<Blob | null>((resolve) =>
    out.toBlob(resolve, 'image/jpeg', opts.quality ?? JPEG_QUALITY),
  )
  if (!blob) throw new Error('encode failed')
  return blob
}

/** Small preview (thumbnail) of a blob for the page strip. */
export async function thumbUrl(blob: Blob, size = 240): Promise<string> {
  const bmp = await createImageBitmap(blob)
  const s = Math.min(1, size / Math.max(bmp.width, bmp.height))
  const c = canvas(bmp.width * s, bmp.height * s)
  ctx2d(c).drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close()
  const t = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', 0.8))
  return URL.createObjectURL(t ?? blob)
}

/** Photo picked from the gallery: auto crop only when the paper is clearly detected, then enhance. */
export async function processPickedImage(file: File, enhance = true): Promise<Blob> {
  const bmp = await loadBitmap(file)
  try {
    const { rect } = suggestCrop(bmp)
    return await renderPage({ bitmap: bmp, crop: rect, rotation: 0, enhance })
  } finally {
    bmp.close()
  }
}
