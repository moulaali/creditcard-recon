export type TxnKind =
  | 'purchase'
  | 'payment'
  | 'refund'
  | 'fee'
  | 'interest'
  | 'other'

export interface Transaction {
  id: string
  fileName: string
  /** ISO date (YYYY-MM-DD) of posting — used for all reconciliation math */
  postDate: string
  /** ISO date of the transaction itself, if present */
  txnDate: string | null
  description: string
  category: string
  kind: TxnKind
  /** Signed amount in cents exactly as exported: purchases negative, payments/refunds positive */
  amountCents: number
  memo: string
  /** True when the raw Type/Category could not be confidently classified */
  unrecognized: boolean
  /** True when this row was excluded as a duplicate of an overlapping export */
  duplicate: boolean
}

export interface ParsedFile {
  fileName: string
  transactions: Transaction[]
  rawRowCount: number
  parseErrors: string[]
  skippedRows: number
}

export interface FileSummary {
  fileName: string
  transactionCount: number
  earliestDate: string | null
  latestDate: string | null
  duplicateCount: number
}

export interface ReconcileConfig {
  /** ISO date — anchor statement closing date */
  anchorDate: string
  /** Opening balance in cents at anchorDate (positive = amount owed). Null = assume $0 (CSV covers full history). */
  anchorBalanceCents: number | null
  /** ISO date — start of the reporting period */
  periodStart: string
  /** ISO date — end of the reporting period (inclusive) */
  periodEnd: string
  /** Optional actual balance reported by the card issuer, in cents */
  actualBalanceCents: number | null
}

export interface CategoryTotals {
  purchasesCents: number
  refundsCents: number
  paymentsCents: number
  feesInterestCents: number
  otherCents: number
}

export interface MonthRow {
  /** YYYY-MM */
  key: string
  label: string
  openingCents: number
  purchasesCents: number
  refundsCents: number
  paymentsCents: number
  feesInterestCents: number
  otherCents: number
  netChangeCents: number
  closingCents: number
  transactions: Transaction[]
}

export interface ReconciliationResult {
  config: ReconcileConfig
  /** Transactions used in the period, sorted by postDate */
  periodTransactions: Transaction[]
  /** Transactions between anchor and period start used only to roll the balance forward */
  gapTransactions: Transaction[]
  /** Balance at periodStart derived from the anchor */
  openingBalanceCents: number
  totals: CategoryTotals
  months: MonthRow[]
  calculatedClosingCents: number
  differenceCents: number | null
  status: 'reconciled' | 'discrepancy' | 'unverified'
  /** All transactions after the anchor through periodEnd (period + gap) */
  includedTransactions: Transaction[]
  excludedBeforeAnchor: number
  excludedAfterEnd: number
  warnings: string[]
  /** Internal arithmetic check: opening + Σ monthly net changes (should equal calculated closing) */
  sumCheckCents: number
}

export interface ValidationStats {
  filesImported: number
  totalRawTransactions: number
  overlappingRemoved: number
  uniqueTransactions: number
  excludedFromPeriod: number
  earliestPostDate: string | null
  latestPostDate: string | null
  parseErrors: string[]
  warnings: string[]
  arithmeticChecks: { label: string; ok: boolean; detail: string }[]
}
