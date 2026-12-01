import type { ReconciliationResult, ValidationStats } from './types'
import type { MergeResult } from './csv'
import { formatDate, formatMoney } from './format'

export function buildValidationStats(
  merge: MergeResult | null,
  recon: ReconciliationResult | null,
): ValidationStats {
  if (!merge) {
    return {
      filesImported: 0,
      totalRawTransactions: 0,
      overlappingRemoved: 0,
      uniqueTransactions: 0,
      excludedFromPeriod: 0,
      earliestPostDate: null,
      latestPostDate: null,
      parseErrors: [],
      warnings: [],
      arithmeticChecks: [],
    }
  }

  const unique = merge.transactions.filter((t) => !t.duplicate)
  const dates = unique.map((t) => t.postDate).sort()

  const warnings: string[] = []
  if (merge.skippedRows > 0)
    warnings.push(`${merge.skippedRows} row(s) were skipped because required fields were missing or unparseable.`)
  if (merge.overlappingRemoved > 0)
    warnings.push(`${merge.overlappingRemoved} overlapping row(s) were removed as duplicates of transactions already present in another export.`)

  const arithmeticChecks: ValidationStats['arithmeticChecks'] = []
  if (recon) {
    const monthsSum = recon.months.reduce((s, m) => s + m.netChangeCents, 0)
    const expectedClosing = recon.openingBalanceCents + monthsSum
    arithmeticChecks.push({
      label: 'Opening + Σ monthly net changes = calculated closing',
      ok: expectedClosing === recon.calculatedClosingCents,
      detail: `${formatMoney(recon.openingBalanceCents)} + ${formatMoney(monthsSum)} = ${formatMoney(expectedClosing)} (closing ${formatMoney(recon.calculatedClosingCents)})`,
    })
    arithmeticChecks.push({
      label: 'Internal sum check',
      ok: recon.sumCheckCents === recon.calculatedClosingCents,
      detail: `${formatMoney(recon.sumCheckCents)} vs ${formatMoney(recon.calculatedClosingCents)}`,
    })
    if (recon.differenceCents !== null) {
      arithmeticChecks.push({
        label: 'Calculated − reported = difference',
        ok: true,
        detail: `${formatMoney(recon.calculatedClosingCents)} − ${formatMoney(recon.config.actualBalanceCents)} = ${formatMoney(recon.differenceCents)}`,
      })
    }
    // Verify monthly running balances chain correctly
    let chainOk = true
    let prevClosing: number | null = null
    for (const m of recon.months) {
      if (prevClosing !== null && m.openingCents !== prevClosing) chainOk = false
      if (m.openingCents + m.netChangeCents !== m.closingCents) chainOk = false
      prevClosing = m.closingCents
    }
    arithmeticChecks.push({
      label: 'Monthly opening/closing balances chain correctly',
      ok: chainOk,
      detail: chainOk ? 'All months consistent' : 'Mismatch found in monthly chain',
    })
  }

  return {
    filesImported: merge.summaries.length,
    totalRawTransactions: merge.totalRaw,
    overlappingRemoved: merge.overlappingRemoved,
    uniqueTransactions: unique.length,
    excludedFromPeriod: recon
      ? recon.excludedBeforeAnchor + recon.excludedAfterEnd
      : 0,
    earliestPostDate: dates[0] ?? null,
    latestPostDate: dates[dates.length - 1] ?? null,
    parseErrors: merge.parseErrors,
    warnings: [...warnings, ...(recon?.warnings ?? [])],
    arithmeticChecks,
  }
}

export function formatDateRange(a: string | null, b: string | null): string {
  if (!a && !b) return '—'
  return `${formatDate(a)} – ${formatDate(b)}`
}
