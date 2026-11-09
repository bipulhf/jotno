/**
 * Scanner-style processing on raw RGBA pixels (owner instruction: readable, not pixel-perfect).
 * Pure functions so they can be unit-tested without a canvas.
 */
export type Pixels = { data: Uint8ClampedArray; width: number; height: number }
export type Rect = { x: number; y: number; w: number; h: number }

const lum = (d: Uint8ClampedArray, i: number) => 0.299 * (d[i] ?? 0) + 0.587 * (d[i + 1] ?? 0) + 0.114 * (d[i + 2] ?? 0)

/** Box blur of a single-channel image (separable, O(n)). */
function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(w * h)
  const out = new Float32Array(w * h)
  for (let y = 0; y < h; y++) {
    let acc = 0
    for (let x = -r; x <= r; x++) acc += src[y * w + Math.min(w - 1, Math.max(0, x))] ?? 0
    for (let x = 0; x < w; x++) {
      tmp[y * w + x] = acc / (2 * r + 1)
      acc += (src[y * w + Math.min(w - 1, x + r + 1)] ?? 0) - (src[y * w + Math.max(0, x - r)] ?? 0)
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0
    for (let y = -r; y <= r; y++) acc += tmp[Math.min(h - 1, Math.max(0, y)) * w + x] ?? 0
    for (let y = 0; y < h; y++) {
      out[y * w + x] = acc / (2 * r + 1)
      acc += (tmp[Math.min(h - 1, y + r + 1) * w + x] ?? 0) - (tmp[Math.max(0, y - r) * w + x] ?? 0)
    }
  }
  return out
}

/**
 * Estimate paper brightness per pixel: max-filter-ish background from a downscaled luminance map, blurred, upsampled.
 * Ink (dark, thin) disappears from the estimate; shadows and colour casts stay, so dividing removes them.
 */
function backgroundMap(p: Pixels): Float32Array {
  const scale = Math.max(1, Math.round(Math.max(p.width, p.height) / 96))
  const sw = Math.ceil(p.width / scale)
  const sh = Math.ceil(p.height / scale)
  const small = new Float32Array(sw * sh)
  for (let sy = 0; sy < sh; sy++) {
    for (let sx = 0; sx < sw; sx++) {
      let mx = 0
      for (let y = sy * scale; y < Math.min(p.height, (sy + 1) * scale); y += 2) {
        for (let x = sx * scale; x < Math.min(p.width, (sx + 1) * scale); x += 2)
          mx = Math.max(mx, lum(p.data, (y * p.width + x) * 4))
      }
      small[sy * sw + sx] = mx
    }
  }
  const blurred = boxBlur(boxBlur(small, sw, sh, 3), sw, sh, 3)
  const full = new Float32Array(p.width * p.height)
  for (let y = 0; y < p.height; y++) {
    const fy = Math.min(sh - 1, y / scale)
    const y0 = Math.floor(fy)
    const y1 = Math.min(sh - 1, y0 + 1)
    const ty = fy - y0
    for (let x = 0; x < p.width; x++) {
      const fx = Math.min(sw - 1, x / scale)
      const x0 = Math.floor(fx)
      const x1 = Math.min(sw - 1, x0 + 1)
      const tx = fx - x0
      const a = (blurred[y0 * sw + x0] ?? 0) * (1 - tx) + (blurred[y0 * sw + x1] ?? 0) * tx
      const b = (blurred[y1 * sw + x0] ?? 0) * (1 - tx) + (blurred[y1 * sw + x1] ?? 0) * tx
      full[y * p.width + x] = a * (1 - ty) + b * ty
    }
  }
  return full
}

/** Whitens paper, removes shadows, boosts contrast and sharpens lightly. Mutates and returns `p`. */
export function scanEnhance(p: Pixels): Pixels {
  const { data, width, height } = p
  const bg = backgroundMap(p)
  // 1) illumination normalisation per channel (keeps ink colour: blue pen stays blue)
  for (let i = 0, px = 0; i < data.length; i += 4, px++) {
    const b = Math.max(40, bg[px] ?? 255)
    const k = 255 / b
    data[i] = Math.min(255, (data[i] ?? 0) * k)
    data[i + 1] = Math.min(255, (data[i + 1] ?? 0) * k)
    data[i + 2] = Math.min(255, (data[i + 2] ?? 0) * k)
  }
  // 2) contrast stretch from the luminance histogram (1st..paper level) + gamma to darken ink
  const hist = new Uint32Array(256)
  for (let i = 0; i < data.length; i += 16) hist[Math.round(lum(data, i))]! += 1
  const total = hist.reduce((a, b) => a + b, 0)
  let acc = 0
  let lo = 0
  for (; lo < 255; lo++) {
    acc += hist[lo] ?? 0
    if (acc > total * 0.01) break
  }
  const hi = 235
  const span = Math.max(30, hi - lo)
  const lut = new Uint8ClampedArray(256)
  for (let v = 0; v < 256; v++) {
    const t = Math.min(1, Math.max(0, (v - lo) / span))
    lut[v] = Math.round(255 * t ** 1.35)
  }
  for (let i = 0; i < data.length; i += 4) {
    data[i] = lut[data[i] ?? 0] ?? 0
    data[i + 1] = lut[data[i + 1] ?? 0] ?? 0
    data[i + 2] = lut[data[i + 2] ?? 0] ?? 0
  }
  // 3) light unsharp mask on luminance
  const L = new Float32Array(width * height)
  for (let i = 0, px = 0; i < data.length; i += 4, px++) L[px] = lum(data, i)
  const blur = boxBlur(L, width, height, 1)
  for (let i = 0, px = 0; i < data.length; i += 4, px++) {
    const d = ((L[px] ?? 0) - (blur[px] ?? 0)) * 0.6
    data[i] = (data[i] ?? 0) + d
    data[i + 1] = (data[i + 1] ?? 0) + d
    data[i + 2] = (data[i + 2] ?? 0) + d
  }
  return p
}

/**
 * Rough document detection: the paper is the large bright, low-saturation region.
 * Works on a small copy; returns a rectangle in the same coordinates, or null when unsure.
 */
export function detectDocument(p: Pixels): Rect | null {
  const { data, width, height } = p
  const isPaper = new Uint8Array(width * height)
  // adaptive threshold: paper is brighter than the image median
  const lums: number[] = []
  for (let i = 0; i < data.length; i += 4 * 7) lums.push(lum(data, i))
  lums.sort((a, b) => a - b)
  const median = lums[Math.floor(lums.length / 2)] ?? 128
  const thr = Math.max(110, median * 0.95)
  for (let i = 0, px = 0; i < data.length; i += 4, px++) {
    const r = data[i] ?? 0
    const g = data[i + 1] ?? 0
    const b = data[i + 2] ?? 0
    const sat = Math.max(r, g, b) - Math.min(r, g, b)
    isPaper[px] = lum(data, i) >= thr && sat < 70 ? 1 : 0
  }
  const rowFrac = (y: number) => {
    let n = 0
    for (let x = 0; x < width; x++) n += isPaper[y * width + x] ?? 0
    return n / width
  }
  const colFrac = (x: number, y0: number, y1: number) => {
    let n = 0
    for (let y = y0; y <= y1; y++) n += isPaper[y * width + x] ?? 0
    return n / Math.max(1, y1 - y0 + 1)
  }
  let top = 0
  while (top < height - 1 && rowFrac(top) < 0.35) top++
  let bottom = height - 1
  while (bottom > top && rowFrac(bottom) < 0.35) bottom--
  let left = 0
  while (left < width - 1 && colFrac(left, top, bottom) < 0.35) left++
  let right = width - 1
  while (right > left && colFrac(right, top, bottom) < 0.35) right--
  const w = right - left + 1
  const h = bottom - top + 1
  const area = (w * h) / (width * height)
  if (area < 0.2 || area > 0.97) return null
  const pad = Math.round(Math.min(width, height) * 0.01)
  const x = Math.max(0, left - pad)
  const y = Math.max(0, top - pad)
  return { x, y, w: Math.min(width - x, w + 2 * pad), h: Math.min(height - y, h + 2 * pad) }
}
