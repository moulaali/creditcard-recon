import Papa from 'papaparse'
import type { ParsedFile, Transaction, TxnKind, FileSummary } from './types'

/** Normalize a header name for tolerant column matching */
function normHeader(h: string): string {
  return h.toLowerCase().replace(/[^a-z]/g, '')
}

interface ColumnMap {
  txnDate: string | null
  postDate: string | null
  description: string | null
  category: string | null
  type: string | null
  amount: string | null
  memo: string | null
}

function mapColumns(headers: string[]): ColumnMap {
  const find = (...names: string[]) => {
    for (const n of names) {
      const idx = headers.findIndex((h) => normHeader(h) === n)
      if (idx >= 0) return headers[idx]
    }
    return null
  }
  const description = find('description', 'merchant', 'name', 'payee', 'memo', 'note', 'notes')
  let memo = find('memo', 'note', 'notes')
  // Avoid duplicating the same column into both description and memo
  if (memo && memo === description) memo = null
  return {
    txnDate: find('transactiondate', 'date', 'transdate'),
    postDate: find('postdate', 'postingdate', 'posteddate'),
    description,
    category: find('category', 'typecategory'),
    type: find('type', 'transactiontype', 'details'),
    amount: find('amount', 'transactionamount'),
    memo,
  }
}

/** Parse a date string into ISO YYYY-MM-DD. Supports MM/DD/YYYY, YYYY-MM-DD, M/D/YY. */
export function parseDate(raw: string): string | null {
  const s = raw.trim()
  if (!s) return null
  // ISO already
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (m) return iso(+m[1], +m[2], +m[3])
  // MM/DD/YYYY or MM/DD/YY
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s)
  if (m) {
    let y = +m[3]
    if (y < 100) y += y < 70 ? 2000 : 1900
    return iso(y, +m[1], +m[2])
  }
  // DD-MM-YYYY fallback
  m = /^(\d{1,2})-(\d{1,2})-(\d{4})/.exec(s)
  if (m) return iso(+m[3], +m[2], +m[1])
  const t = Date.parse(s)
  if (!Number.isNaN(t)) {
    const d = new Date(t)
    return iso(d.getFullYear(), d.getMonth() + 1, d.getDate())
  }
  return null
}

function iso(y: number, mo: number, d: number): string | null {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** Parse a money string like "-1,234.56", "($12.00)", "12.34" into integer cents (signed). */
export function parseAmount(raw: string): number | null {
  const s = raw.trim()
  if (!s) return null
  let neg = false
  let t = s
  if (/^\(.*\)$/.test(t)) {
    neg = true
    t = t.slice(1, -1)
  }
  if (t.startsWith('-')) {
    neg = !neg
    t = t.slice(1)
  } else if (t.startsWith('+')) {
    t = t.slice(1)
  }
  t = t.replace(/[$,\s]/g, '')
  if (!/^-?\d*\.?\d+$/.test(t) && !/^\d*\.?\d+$/.test(t)) return null
  const n = parseFloat(t)
  if (Number.isNaN(n)) return null
  const cents = Math.round(n * 100)
  return neg ? -cents : cents
}

function classify(typeRaw: string, amountCents: number): { kind: TxnKind; unrecognized: boolean } {
  const t = typeRaw.toLowerCase().trim()
  if (/payment|pay\b/.test(t)) return { kind: 'payment', unrecognized: false }
  if (/return|refund|credit/.test(t)) return { kind: 'refund', unrecognized: false }
  if (/fee|annual|late/.test(t)) return { kind: 'fee', unrecognized: false }
  if (/interest|finance charge/.test(t)) return { kind: 'interest', unrecognized: false }
  if (/sale|purchase|pos|adjustment/.test(t)) return { kind: 'purchase', unrecognized: false }
  // Fall back on sign conventions when Type is blank/unhelpful
  if (!t) {
    if (amountCents < 0) return { kind: 'purchase', unrecognized: true }
    return { kind: 'payment', unrecognized: true }
  }
  return { kind: 'other', unrecognized: true }
}

/** Stable dedup key from normalized fields (no file name, no row number). */
function dedupKey(t: Omit<Transaction, 'id' | 'fileName' | 'duplicate'>): string {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  return [
    t.postDate,
    t.txnDate ?? '',
    norm(t.description),
    norm(t.category),
    t.kind,
    String(t.amountCents),
    norm(t.memo),
  ].join('|')
}

export function parseCsvFile(fileName: string, text: string): ParsedFile {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim(),
  })

  const parseErrors: string[] = []
  result.errors.slice(0, 20).forEach((e) => {
    parseErrors.push(`Row ${e.row ?? '?'}: ${e.message}`)
  })

  const headers = result.meta.fields ?? []
  const cols = mapColumns(headers)
  if (!cols.postDate || !cols.amount) {
    return {
      fileName,
      transactions: [],
      rawRowCount: 0,
      parseErrors: [
        `Could not find required columns (Post Date, Amount). Found: ${headers.join(', ')}`,
      ],
      skippedRows: result.data.length,
    }
  }

  const transactions: Transaction[] = []
  let skipped = 0
  let rowNum = 1
  for (const row of result.data) {
    rowNum++
    const postRaw = row[cols.postDate!]
    const postDate = postRaw ? parseDate(postRaw) : null
    const amountCents = cols.amount ? parseAmount(row[cols.amount] ?? '') : null

    // Date and amount are the only truly required fields for reconciliation
    if (!postDate || amountCents === null) {
      skipped++
      continue
    }

    const typeRaw = cols.type ? (row[cols.type] ?? '') : ''
    // Build a description from the best available field; never drop a valid row for lacking one
    const description =
      (cols.description ? (row[cols.description] ?? '').trim() : '') ||
      (cols.memo ? (row[cols.memo] ?? '').trim() : '') ||
      typeRaw.trim() ||
      '(no description)'
    const { kind, unrecognized } = classify(typeRaw, amountCents)
    const txnDate = cols.txnDate && row[cols.txnDate] ? parseDate(row[cols.txnDate]) : null

    transactions.push({
      id: `${fileName}#${rowNum}`,
      fileName,
      postDate,
      txnDate,
      description,
      category: cols.category ? (row[cols.category] ?? '').trim() : '',
      kind,
      amountCents,
      memo: cols.memo ? (row[cols.memo] ?? '').trim() : '',
      unrecognized,
      duplicate: false,
    })
  }

  return {
    fileName,
    transactions,
    rawRowCount: result.data.length,
    parseErrors,
    skippedRows: skipped,
  }
}

export interface MergeResult {
  transactions: Transaction[]
  summaries: FileSummary[]
  totalRaw: number
  overlappingRemoved: number
  parseErrors: string[]
  skippedRows: number
}

/**
 * Merge parsed files and resolve overlapping exports.
 * For each normalized key we keep the maximum per-file occurrence count —
 * this preserves legitimate repeated purchases while collapsing true overlaps.
 */
export function mergeFiles(files: ParsedFile[]): MergeResult {
  const all: Transaction[] = []
  const parseErrors: string[] = []
  let totalRaw = 0
  let skippedRows = 0

  for (const f of files) {
    totalRaw += f.rawRowCount
    skippedRows += f.skippedRows
    parseErrors.push(...f.parseErrors)
    all.push(...f.transactions)
  }

  // group by dedup key
  const groups = new Map<string, Transaction[]>()
  for (const t of all) {
    const key = dedupKey(t)
    const arr = groups.get(key)
    if (arr) arr.push(t)
    else groups.set(key, [t])
  }

  const merged: Transaction[] = []
  let overlappingRemoved = 0

  for (const group of groups.values()) {
    // count occurrences per file
    const perFile = new Map<string, number>()
    for (const t of group) perFile.set(t.fileName, (perFile.get(t.fileName) ?? 0) + 1)
    const keepCount = Math.max(...perFile.values())

    // stable order: by fileName then original id
    group.sort((a, b) => (a.fileName + a.id).localeCompare(b.fileName + b.id))
    group.forEach((t, i) => {
      if (i < keepCount) merged.push({ ...t, duplicate: false })
      else {
        merged.push({ ...t, duplicate: true })
        overlappingRemoved++
      }
    })
  }

  merged.sort((a, b) => a.postDate.localeCompare(b.postDate) || a.id.localeCompare(b.id))

  const summaries: FileSummary[] = files.map((f) => {
    const txns = f.transactions
    const dates = txns.map((t) => t.postDate).sort()
    const dupCount = merged.filter((m) => m.fileName === f.fileName && m.duplicate).length
    return {
      fileName: f.fileName,
      transactionCount: txns.length,
      earliestDate: dates[0] ?? null,
      latestDate: dates[dates.length - 1] ?? null,
      duplicateCount: dupCount,
    }
  })

  return { transactions: merged, summaries, totalRaw, overlappingRemoved, parseErrors, skippedRows }
}
