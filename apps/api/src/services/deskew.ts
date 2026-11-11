import sharp from 'sharp'

/** Size the skew is measured at: enough for text lines, cheap to scan. */
const MEASURE_EDGE = 1000
/** Angles tried, in degrees either way. Phone photos of paper are rarely more than this off. */
const MAX_ANGLE = 10
const STEP = 0.25
/** Smaller tilts are left alone: the model reads them fine and rotating softens the image. */
const MIN_ANGLE = 0.75
/** The best angle must line text up clearly better than leaving it, or the page has no clear lines. */
const MIN_GAIN = 1.08

/** Otsu threshold of a grey histogram: the level that best splits ink from paper. */
function otsu(gray: Uint8Array): number {
  const hist = new Array<number>(256).fill(0)
  for (const v of gray) hist[v] = (hist[v] ?? 0) + 1
  const total = gray.length
  let sum = 0
  for (let i = 0; i < 256; i++) sum += i * (hist[i] ?? 0)
  let sumB = 0
  let wB = 0
  let best = 0
  let level = 128
  for (let i = 0; i < 256; i++) {
    wB += hist[i] ?? 0
    if (!wB) continue
    const wF = total - wB
    if (!wF) break
    sumB += i * (hist[i] ?? 0)
    const between = wB * wF * (sumB / wB - (sum - sumB) / wF) ** 2
    if (between > best) {
      best = between
      level = i
    }
  }
  return level
}

/**
 * Tilt of the text lines in degrees (positive: lines run down to the right), or 0 when the page has no clear
 * lines or is already straight. Projection profile: at the right angle, ink rows stack up into sharp peaks.
 */
export function estimateSkew(gray: Uint8Array, width: number, height: number): number {
  const level = otsu(gray)
  const xs: number[] = []
  const ys: number[] = []
  // every ink pixel, thinned on big pages so the search stays fast
  const step = Math.max(1, Math.round(Math.sqrt((width * height) / 250_000)))
  for (let y = 0; y < height; y += step)
    for (let x = 0; x < width; x += step)
      if ((gray[y * width + x] ?? 255) < level) {
        xs.push(x)
        ys.push(y)
      }
  // a blank page, or one that is mostly dark (a photo, not a document)
  if (xs.length < 200 || xs.length > (width * height) / step / step / 2) return 0
  const pad = Math.ceil(width * Math.tan((MAX_ANGLE * Math.PI) / 180)) + 1
  const rows = new Float64Array(height + 2 * pad)
  const score = (deg: number) => {
    rows.fill(0)
    const t = Math.tan((deg * Math.PI) / 180)
    for (let i = 0; i < xs.length; i++) {
      const r = Math.round((ys[i] ?? 0) - (xs[i] ?? 0) * t) + pad
      rows[r] = (rows[r] ?? 0) + 1
    }
    let s = 0
    for (const v of rows) s += v * v
    return s
  }
  const flat = score(0)
  let best = 0
  let bestScore = flat
  for (let deg = -MAX_ANGLE; deg <= MAX_ANGLE + 1e-9; deg += STEP) {
    const s = score(deg)
    if (s > bestScore) {
      bestScore = s
      best = deg
    }
  }
  if (Math.abs(best) < MIN_ANGLE || bestScore < flat * MIN_GAIN) return 0
  return Math.round(best * 100) / 100
}

/**
 * The copy the AI reads: turned so its text lines run level. The stored page is never changed. Returns the
 * input unchanged when it is already straight or can't be measured.
 */
export async function straightenForAi(jpeg: Uint8Array): Promise<Uint8Array> {
  try {
    const { data, info } = await sharp(jpeg)
      .resize({ width: MEASURE_EDGE, height: MEASURE_EDGE, fit: 'inside', withoutEnlargement: true })
      .greyscale()
      .raw()
      .toBuffer({ resolveWithObject: true })
    const angle = estimateSkew(new Uint8Array(data.buffer, data.byteOffset, data.length), info.width, info.height)
    if (!angle) return jpeg
    const out = await sharp(jpeg)
      .rotate(-angle, { background: { r: 255, g: 255, b: 255 } })
      .jpeg({ quality: 88, mozjpeg: true, chromaSubsampling: '4:4:4' })
      .toBuffer()
    return new Uint8Array(out)
  } catch {
    return jpeg
  }
}
