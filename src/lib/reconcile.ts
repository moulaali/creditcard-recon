import type {
  CategoryTotals,
  MonthRow,
  ReconcileConfig,
  ReconciliationResult,
  Transaction,
} from './types'
import { monthLabel } from './format'

/** Debt change contributed by a transaction: positive increases amount owed. */
function debtDelta(t: Transaction): number {
  return -t.amountCents
}

function emptyTotals(): CategoryTotals {
  return { purchasesCents: 0, refundsCents: 0, paymentsCents: 0, feesInterestCents: 0, otherCents: 0 }
}

/**
 * Add a transaction's amount into the correct bucket.
 * Buckets are signed magnitudes: purchases/feesInterest/other positive = debt up,
 * refunds/payments positive = debt down.
 */
function addToTotals(totals: CategoryTotals, t: Transaction): void {
  const amt = t.amountCents
  switch (t.kind) {
    case 'purchase':
      if (amt < 0) totals.purchasesCents += -amt
      else if (amt > 0) totals.refundsCents += amt
      break
    case 'refund':
      if (amt > 0) totals.refundsCents += amt
      else if (amt < 0) totals.purchasesCents += -amt
      break
    case 'payment':
      if (amt > 0) totals.paymentsCents += amt
      else if (amt < 0) totals.purchasesCents += -amt
      break
    case 'fee':
    case 'interest':
      totals.feesInterestCents += -amt
      break
    default:
      totals.otherCents += -amt
  }
}

function netChange(totals: CategoryTotals): number {
  return (
    totals.purchasesCents +
    totals.feesInterestCents +
    totals.otherCents -
    totals.refundsCents -
    totals.paymentsCents
  )
}

function monthKeyOf(isoDate: string): string {
  return isoDate.slice(0, 7)
}

function eachMonth(startISO: string, endISO: string): string[] {
  const keys: string[] = []
  let [y, m] = startISO.slice(0, 7).split('-').map(Number)
  const endKey = endISO.slice(0, 7)
  while (true) {
    const key = `${y}-${String(m).padStart(2, '0')}`
    keys.push(key)
    if (key >= endKey) break
    m++
    if (m > 12) {
      m = 1
      y++
    }
    if (keys.length > 600) break // safety
  }
  return keys
}

export function reconcile(
  allTransactions: Transaction[],
  config: ReconcileConfig,
): ReconciliationResult {
  const warnings: string[] = []

  const usable = allTransactions
    .filter((t) => !t.duplicate)
    .sort((a, b) => a.postDate.localeCompare(b.postDate) || a.id.localeCompare(b.id))

  const unrecognized = usable.filter((t) => t.unrecognized)
  if (unrecognized.length > 0) {
    warnings.push(
      `${unrecognized.length} transaction(s) had an unrecognized type and were classified by amount sign. Review them in the transaction explorer.`,
    )
  }

  if (config.anchorDate > config.periodEnd) {
    warnings.push('The anchor statement date is after the reconciliation end date — no transactions can be included.')
  }
  if (config.anchorDate >= config.periodStart && config.anchorDate <= config.periodEnd) {
    warnings.push(
      'The anchor statement date falls inside the selected period. Transactions before the anchor date are excluded; the opening balance shown is the anchor balance.',
    )
  }

  // Transactions strictly after the anchor closing date, through period end
  const afterAnchor = usable.filter(
    (t) => t.postDate > config.anchorDate && t.postDate <= config.periodEnd,
  )

  // Gap transactions roll the anchor balance forward to the period start
  const gapTransactions =
    config.anchorDate < config.periodStart
      ? afterAnchor.filter((t) => t.postDate < config.periodStart)
      : []

  const periodTransactions =
    config.anchorDate < config.periodStart
      ? afterAnchor.filter((t) => t.postDate >= config.periodStart)
      : afterAnchor

  // Derive opening balance at periodStart (null anchor = assume $0, CSV covers full history)
  let openingBalanceCents = config.anchorBalanceCents ?? 0
  for (const t of gapTransactions) openingBalanceCents += debtDelta(t)

  // Totals over the period
  const totals = emptyTotals()
  for (const t of periodTransactions) addToTotals(totals, t)

  // Monthly breakdown across the whole selected period
  const txnsByMonth = new Map<string, Transaction[]>()
  for (const t of periodTransactions) {
    const k = monthKeyOf(t.postDate)
    const arr = txnsByMonth.get(k)
    if (arr) arr.push(t)
    else txnsByMonth.set(k, [t])
  }

  const months: MonthRow[] = []
  let running = openingBalanceCents
  for (const key of eachMonth(config.periodStart, config.periodEnd)) {
    const txns = txnsByMonth.get(key) ?? []
    const mt = emptyTotals()
    for (const t of txns) addToTotals(mt, t)
    const nc = netChange(mt)
    const opening = running
    const closing = opening + nc
    months.push({
      key,
      label: monthLabel(key),
      openingCents: opening,
      purchasesCents: mt.purchasesCents,
      refundsCents: mt.refundsCents,
      paymentsCents: mt.paymentsCents,
      feesInterestCents: mt.feesInterestCents,
      otherCents: mt.otherCents,
      netChangeCents: nc,
      closingCents: closing,
      transactions: txns,
    })
    running = closing
  }

  const calculatedClosingCents = running

  // Arithmetic self-check: sum of monthly net changes + opening must equal closing
  const sumCheck =
    openingBalanceCents + months.reduce((s, m) => s + m.netChangeCents, 0)

  const differenceCents =
    config.actualBalanceCents === null ? null : calculatedClosingCents - config.actualBalanceCents

  const status: ReconciliationResult['status'] =
    config.actualBalanceCents === null
      ? 'unverified'
      : differenceCents === 0
        ? 'reconciled'
        : 'discrepancy'

  const excludedBeforeAnchor = usable.filter((t) => t.postDate <= config.anchorDate).length
  const excludedAfterEnd = usable.filter((t) => t.postDate > config.periodEnd).length

  if (periodTransactions.length === 0 && gapTransactions.length === 0) {
    warnings.push('No transactions fall within the reconciliation window.')
  }

  // Coverage gap check: months inside the period with transactions on only some months is normal;
  // instead flag if there is a large hole between earliest and latest txn spanning > 45 days with no data.
  const periodDates = periodTransactions.map((t) => t.postDate).sort()
  if (periodDates.length > 1) {
    for (let i = 1; i < periodDates.length; i++) {
      const prev = new Date(periodDates[i - 1] + 'T00:00:00')
      const cur = new Date(periodDates[i] + 'T00:00:00')
      const diffDays = (cur.getTime() - prev.getTime()) / 86400000
      if (diffDays > 45) {
        warnings.push(
          `Possible coverage gap: no transactions between ${periodDates[i - 1]} and ${periodDates[i]} (${Math.round(diffDays)} days).`,
        )
        break
      }
    }
  }

  return {
    config,
    periodTransactions,
    gapTransactions,
    openingBalanceCents,
    totals,
    months,
    calculatedClosingCents,
    differenceCents,
    status,
    includedTransactions: [...gapTransactions, ...periodTransactions].sort((a, b) =>
      a.postDate.localeCompare(b.postDate),
    ),
    excludedBeforeAnchor,
    excludedAfterEnd,
    warnings,
    sumCheckCents: sumCheck,
  }
}

export function monthNetForChart(m: MonthRow) {
  return {
    key: m.key,
    label: m.label,
    netChange: m.netChangeCents / 100,
    purchases: m.purchasesCents / 100,
    payments: m.paymentsCents / 100,
    closing: m.closingCents / 100,
  }
}
