/** Minimal RFC-4180 CSV parser (quoted fields, escaped quotes, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += ch
      continue
    }
    if (ch === '"') quoted = true
    else if (ch === ',') {
      row.push(field)
      field = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      if (row.some((f) => f !== '')) rows.push(row)
      row = []
      field = ''
    } else field += ch
  }
  row.push(field)
  if (row.some((f) => f !== '')) rows.push(row)
  return rows
}

/**
 * The same parser for text that arrives in pieces (a file stream): quoted fields may span pieces and lines,
 * and a leading BOM is dropped. Feed pieces with `push`, then call `end` for the last row.
 */
export class CsvStream {
  private row: string[] = []
  private field = ''
  private quoted = false
  private pendingQuote = false
  private pendingCr = false
  private started = false

  push(piece: string): string[][] {
    let text = piece
    if (!this.started) {
      text = text.replace(/^\uFEFF/, '')
      this.started = true
    }
    const out: string[][] = []
    for (let i = 0; i < text.length; i++) {
      const ch = text[i]
      if (this.pendingCr) {
        this.pendingCr = false
        if (ch === '\n') continue
      }
      if (this.pendingQuote) {
        // the previous piece ended on a quote inside a quoted field: escaped quote or end of quoting
        this.pendingQuote = false
        if (ch === '"') {
          this.field += '"'
          continue
        }
        this.quoted = false
      }
      if (this.quoted) {
        if (ch === '"') {
          if (i + 1 === text.length) this.pendingQuote = true
          else if (text[i + 1] === '"') {
            this.field += '"'
            i++
          } else this.quoted = false
        } else this.field += ch
        continue
      }
      if (ch === '"') this.quoted = true
      else if (ch === ',') {
        this.row.push(this.field)
        this.field = ''
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r') {
          if (i + 1 === text.length) this.pendingCr = true
          else if (text[i + 1] === '\n') i++
        }
        this.row.push(this.field)
        if (this.row.some((f) => f !== '')) out.push(this.row)
        this.row = []
        this.field = ''
      } else this.field += ch
    }
    return out
  }

  end(): string[][] {
    if (this.pendingQuote) this.quoted = false
    this.row.push(this.field)
    const last = this.row.some((f) => f !== '') ? [this.row] : []
    this.row = []
    this.field = ''
    return last
  }
}

export type DrugCsvRow = {
  brandName: string
  genericName: string
  strength: string | null
  form: string | null
  manufacturer: string | null
  aliases: string[]
  verified: boolean
  source: string
}

export type CsvIssue = { line: number; message: string }

export const DRUG_CSV_COLUMNS = [
  'brand_name',
  'generic_name',
  'strength',
  'form',
  'manufacturer',
  'aliases',
  'verified',
  'source',
] as const

/** Parse + validate the drug CSV format (docs/seed/drugs-bd-sample.csv). */
export function parseDrugCsv(text: string): { rows: DrugCsvRow[]; issues: CsvIssue[] } {
  const all = parseCsv(text.replace(/^﻿/, ''))
  const issues: CsvIssue[] = []
  const header = (all[0] ?? []).map((h) => h.trim().toLowerCase())
  const missing = DRUG_CSV_COLUMNS.slice(0, 2).filter((c) => !header.includes(c))
  if (missing.length) return { rows: [], issues: [{ line: 1, message: `missing columns: ${missing.join(', ')}` }] }
  const col = (r: string[], name: string) => {
    const i = header.indexOf(name)
    return i >= 0 ? (r[i] ?? '').trim() : ''
  }
  const rows: DrugCsvRow[] = []
  for (const [idx, r] of all.slice(1).entries()) {
    const line = idx + 2
    const brandName = col(r, 'brand_name')
    const genericName = col(r, 'generic_name')
    if (!brandName) {
      issues.push({ line, message: 'brand_name is empty' })
      continue
    }
    if (!genericName) {
      issues.push({ line, message: 'generic_name is empty' })
      continue
    }
    const verifiedRaw = col(r, 'verified').toLowerCase()
    if (verifiedRaw && !['true', 'false', '1', '0', 'yes', 'no'].includes(verifiedRaw)) {
      issues.push({ line, message: `verified must be true/false, got "${verifiedRaw}"` })
      continue
    }
    rows.push({
      brandName,
      genericName,
      strength: col(r, 'strength') || null,
      form: col(r, 'form') || null,
      manufacturer: col(r, 'manufacturer') || null,
      aliases: col(r, 'aliases')
        .split('|')
        .map((a) => a.trim())
        .filter(Boolean),
      verified: ['true', '1', 'yes'].includes(verifiedRaw),
      source: col(r, 'source') || 'csv-import',
    })
  }
  return { rows, issues }
}
