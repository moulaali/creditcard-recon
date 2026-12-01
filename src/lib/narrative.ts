import type { ReconciliationResult } from './types'
import { formatMoney, formatDate } from './format'

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** Deterministic, template-based reconciliation narrative. No LLM. */
export function buildNarrative(r: ReconciliationResult): string[] {
  const paragraphs: string[] = []
  const t = r.totals
  const opening = r.openingBalanceCents
  const closing = r.calculatedClosingCents
  const net = closing - opening

  // Sentence 1: opening balance
  const anchorNote =
    r.gapTransactions.length > 0
      ? ` Your statement anchor was ${formatDate(r.config.anchorDate)} at ${formatMoney(r.config.anchorBalanceCents)}; ${plural(r.gapTransactions.length, 'intervening transaction')} moved the balance to ${formatMoney(opening)} by ${formatDate(r.config.periodStart)}.`
      : ` Your trusted starting point is the statement closing balance of ${formatMoney(opening)} on ${formatDate(r.config.anchorDate)}.`

  paragraphs.push(
    `You started the period with an outstanding balance of ${formatMoney(opening)}.${anchorNote}`,
  )

  // Sentence 2: activity breakdown
  const parts: string[] = []
  if (t.purchasesCents > 0) parts.push(`made ${formatMoney(t.purchasesCents)} in purchases`)
  if (t.refundsCents > 0) parts.push(`received ${formatMoney(t.refundsCents)} in refunds/credits`)
  if (t.paymentsCents > 0) parts.push(`paid ${formatMoney(t.paymentsCents)} toward the card`)
  if (t.feesInterestCents !== 0)
    parts.push(
      t.feesInterestCents > 0
        ? `incurred ${formatMoney(t.feesInterestCents)} in fees and interest`
        : `received ${formatMoney(-t.feesInterestCents)} in fee/interest credits`,
    )
  if (t.otherCents !== 0)
    parts.push(
      t.otherCents > 0
        ? `had ${formatMoney(t.otherCents)} in other charges`
        : `had ${formatMoney(-t.otherCents)} in other credits`,
    )

  const activity =
    parts.length > 0
      ? `Over the selected period (${formatDate(r.config.periodStart)} – ${formatDate(r.config.periodEnd)}), you ${joinEnglish(parts)} across ${plural(r.periodTransactions.length, 'transaction')}.`
      : `No transactions were recorded in the selected period (${formatDate(r.config.periodStart)} – ${formatDate(r.config.periodEnd)}).`

  // Sentence 3: net change + closing
  const direction = net > 0 ? 'increased' : net < 0 ? 'decreased' : 'stayed flat'
  paragraphs.push(
    `${activity} Your outstanding debt ${direction} by ${formatMoney(Math.abs(net))}, resulting in a calculated closing balance of ${formatMoney(closing)}.`,
  )

  // Sentence 4: reconciliation verdict
  if (r.status === 'reconciled') {
    paragraphs.push(
      `Your calculated balance matches the balance reported by your credit card company (${formatMoney(r.config.actualBalanceCents)}). No unexplained discrepancy was detected.`,
    )
  } else if (r.status === 'discrepancy') {
    const diff = r.differenceCents ?? 0
    paragraphs.push(
      `Your calculated balance differs from the balance reported by your credit card company (${formatMoney(r.config.actualBalanceCents)}) by ${formatMoney(Math.abs(diff))}. ${diff > 0 ? 'Your calculation is higher than reported — check for missing payments, refunds, or transactions outside the imported files.' : 'Your calculation is lower than reported — check for missing purchases, fees, or interest charges.'}`,
    )
  } else {
    paragraphs.push(
      `No actual ending balance was provided, so this result is unverified. Enter the balance shown by your credit card company to confirm the reconciliation.`,
    )
  }

  // Note distinguishing outstanding balance vs amount due
  paragraphs.push(
    `Note: the closing balance above is your total outstanding debt. It is not the same as a statement payment due, which depends on your card's billing cycle and minimum-payment rules.`,
  )

  return paragraphs
}

function joinEnglish(parts: string[]): string {
  if (parts.length === 1) return parts[0]
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`
}
