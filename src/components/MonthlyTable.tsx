import { Fragment, useState } from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'
import type { MonthRow, Transaction } from '../lib/types'
import { formatDate, formatMoney, formatSigned } from '../lib/format'
import { Badge, Card, CardHeader } from './ui'
import { cn } from './ui'

const KIND_LABEL: Record<Transaction['kind'], string> = {
  purchase: 'Purchase',
  payment: 'Payment',
  refund: 'Refund',
  fee: 'Fee',
  interest: 'Interest',
  other: 'Other',
}

function TxnRows({ txns }: { txns: Transaction[] }) {
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="text-left text-muted-foreground">
          <th className="py-1.5 pr-3 font-medium">Date</th>
          <th className="py-1.5 pr-3 font-medium">Description</th>
          <th className="py-1.5 pr-3 font-medium">Category</th>
          <th className="py-1.5 pr-3 font-medium">Type</th>
          <th className="py-1.5 pr-3 text-right font-medium">Amount</th>
          <th className="py-1.5 font-medium">File</th>
        </tr>
      </thead>
      <tbody>
        {txns.map((t) => (
          <tr key={t.id} className="border-t border-border/60">
            <td className="num py-1.5 pr-3 whitespace-nowrap">{formatDate(t.postDate)}</td>
            <td className="max-w-[220px] truncate py-1.5 pr-3" title={t.description}>
              {t.description}
              {t.unrecognized && <Badge tone="warning" className="ml-1.5">unclassified</Badge>}
            </td>
            <td className="py-1.5 pr-3 text-muted-foreground">{t.category || '—'}</td>
            <td className="py-1.5 pr-3">{KIND_LABEL[t.kind]}</td>
            <td className={cn('num py-1.5 pr-3 text-right', t.amountCents < 0 ? 'text-foreground' : 'text-emerald-600 dark:text-emerald-400')}>
              {formatMoney(t.amountCents)}
            </td>
            <td className="max-w-[140px] truncate py-1.5 text-muted-foreground" title={t.fileName}>
              {t.fileName}
            </td>
          </tr>
        ))}
        {txns.length === 0 && (
          <tr>
            <td colSpan={6} className="py-3 text-center text-muted-foreground">
              No transactions this month.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )
}

export function MonthlyTable({ months }: { months: MonthRow[] }) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  const totals = months.reduce(
    (acc, m) => ({
      opening: acc.opening, // opening of first month only
      purchases: acc.purchases + m.purchasesCents,
      refunds: acc.refunds + m.refundsCents,
      payments: acc.payments + m.paymentsCents,
      fees: acc.fees + m.feesInterestCents,
      other: acc.other + m.otherCents,
      net: acc.net + m.netChangeCents,
      closing: m.closingCents,
    }),
    { opening: months[0]?.openingCents ?? 0, purchases: 0, refunds: 0, payments: 0, fees: 0, other: 0, net: 0, closing: 0 },
  )

  const cell = 'num px-3 py-2.5 text-right text-sm whitespace-nowrap'
  const head = 'px-3 py-2.5 text-right text-xs font-medium uppercase tracking-wide text-muted-foreground whitespace-nowrap'

  return (
    <Card>
      <CardHeader title="Monthly breakdown" subtitle="Click a month to inspect its transactions" />
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px]">
          <thead>
            <tr className="border-b">
              <th className="px-3 py-2.5 text-left text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Month
              </th>
              <th className={head}>Opening</th>
              <th className={head}>Purchases</th>
              <th className={head}>Refunds</th>
              <th className={head}>Payments</th>
              <th className={head}>Fees &amp; Int.</th>
              <th className={head}>Net change</th>
              <th className={head}>Closing</th>
            </tr>
          </thead>
          <tbody>
            {months.map((m) => {
              const open = expanded.has(m.key)
              const other = m.otherCents
              return (
                <Fragment key={m.key}>
                  <tr
                    className="cursor-pointer border-b border-border/60 hover:bg-accent/50"
                    onClick={() => toggle(m.key)}
                  >
                    <td className="px-3 py-2.5 text-sm font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
                        {m.label}
                        <span className="text-xs font-normal text-muted-foreground">
                          ({m.transactions.length})
                        </span>
                      </span>
                    </td>
                    <td className={cell}>{formatMoney(m.openingCents)}</td>
                    <td className={cell}>{formatMoney(m.purchasesCents)}</td>
                    <td className={cn(cell, 'text-emerald-600 dark:text-emerald-400')}>{formatMoney(m.refundsCents)}</td>
                    <td className={cn(cell, 'text-emerald-600 dark:text-emerald-400')}>{formatMoney(m.paymentsCents)}</td>
                    <td className={cell}>{formatMoney(m.feesInterestCents + other)}</td>
                    <td className={cn(cell, m.netChangeCents > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400')}>
                      {formatSigned(m.netChangeCents)}
                    </td>
                    <td className={cn(cell, 'font-medium')}>{formatMoney(m.closingCents)}</td>
                  </tr>
                  {open && (
                    <tr className="border-b bg-muted/30">
                      <td colSpan={8} className="px-4 py-3">
                        <TxnRows txns={m.transactions} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              )
            })}
            <tr className="bg-muted/40 font-semibold">
              <td className="px-3 py-2.5 text-sm">Total</td>
              <td className={cell}>{formatMoney(totals.opening)}</td>
              <td className={cell}>{formatMoney(totals.purchases)}</td>
              <td className={cn(cell, 'text-emerald-600 dark:text-emerald-400')}>{formatMoney(totals.refunds)}</td>
              <td className={cn(cell, 'text-emerald-600 dark:text-emerald-400')}>{formatMoney(totals.payments)}</td>
              <td className={cell}>{formatMoney(totals.fees + totals.other)}</td>
              <td className={cn(cell, totals.net > 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400')}>
                {formatSigned(totals.net)}
              </td>
              <td className={cell}>{formatMoney(totals.closing)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </Card>
  )
}
