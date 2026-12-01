import type { ReconciliationResult } from '../lib/types'
import { formatMoney } from '../lib/format'
import { Badge, Card } from './ui'
import { cn } from './ui'

function Kpi({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: string
  hint?: string
  tone?: 'default' | 'success' | 'danger' | 'muted'
}) {
  const tones = {
    default: 'text-foreground',
    success: 'text-emerald-600 dark:text-emerald-400',
    danger: 'text-red-600 dark:text-red-400',
    muted: 'text-muted-foreground',
  }
  return (
    <Card className="px-5 py-4">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={cn('num mt-1.5 text-2xl font-semibold tracking-tight', tones[tone ?? 'default'])}>
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  )
}

export function KpiCards({ result }: { result: ReconciliationResult }) {
  const t = result.totals
  const netSpending = t.purchasesCents + t.feesInterestCents + t.otherCents - t.refundsCents
  const payments = t.paymentsCents

  const statusBadge =
    result.status === 'reconciled' ? (
      <Badge tone="success">Reconciled</Badge>
    ) : result.status === 'discrepancy' ? (
      <Badge tone="danger">Discrepancy detected</Badge>
    ) : (
      <Badge tone="warning">Unverified</Badge>
    )

  return (
    <div>
      <div className="mb-3 flex items-center gap-3">
        <h2 className="text-base font-semibold tracking-tight">Executive summary</h2>
        {statusBadge}
        {result.status === 'discrepancy' && result.differenceCents !== null && (
          <span className="num text-sm text-red-600 dark:text-red-400">
            Difference: {formatMoney(Math.abs(result.differenceCents))}
          </span>
        )}
        {result.status === 'unverified' && (
          <span className="text-sm text-muted-foreground">
            Enter the actual ending balance to verify.
          </span>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi label="Opening balance" value={formatMoney(result.openingBalanceCents)} />
        <Kpi
          label="Net spending"
          value={formatMoney(netSpending)}
          hint={`${formatMoney(t.purchasesCents)} purchases · ${formatMoney(t.refundsCents)} refunds`}
        />
        <Kpi label="Total payments" value={formatMoney(payments)} />
        <Kpi
          label="Calculated closing"
          value={formatMoney(result.calculatedClosingCents)}
          tone="default"
        />
        <Kpi
          label="Reconciliation difference"
          value={
            result.differenceCents === null ? '—' : formatMoney(Math.abs(result.differenceCents))
          }
          hint={
            result.differenceCents === null
              ? 'No actual balance provided'
              : result.differenceCents === 0
                ? 'Matches reported balance'
                : result.differenceCents > 0
                  ? 'Calculated is higher'
                  : 'Calculated is lower'
          }
          tone={
            result.differenceCents === null
              ? 'muted'
              : result.differenceCents === 0
                ? 'success'
                : 'danger'
          }
        />
      </div>
    </div>
  )
}
