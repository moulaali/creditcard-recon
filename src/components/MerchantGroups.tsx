import { useMemo, useState } from 'react'
import type { Transaction } from '../lib/types'
import { groupByMerchant } from '../lib/merchants'
import { formatMoney } from '../lib/format'
import { Card, CardHeader, Select } from './ui'

interface Props {
  transactions: Transaction[]
  topN?: number
}

type SortMetric = 'spend' | 'count'

export function MerchantGroups({ transactions, topN = 20 }: Props) {
  const [metric, setMetric] = useState<SortMetric>('spend')

  const { groups, totalMerchants } = useMemo(() => {
    const { groups: all, totalMerchants } = groupByMerchant(transactions, Number.POSITIVE_INFINITY)
    const sorted = [...all].sort((a, b) =>
      metric === 'spend'
        ? b.totalSpentCents - a.totalSpentCents || b.count - a.count
        : b.count - a.count || b.totalSpentCents - a.totalSpentCents,
    )
    return { groups: sorted.slice(0, topN), totalMerchants }
  }, [transactions, metric, topN])

  const maxValue = useMemo(
    () =>
      groups.reduce(
        (m, g) => Math.max(m, metric === 'spend' ? Math.abs(g.totalSpentCents) : g.count),
        0,
      ),
    [groups, metric],
  )

  if (groups.length === 0) return null

  return (
    <Card>
      <CardHeader
        title={`Top ${Math.min(topN, groups.length)} merchants`}
        subtitle={`Grouped from ${totalMerchants} merchants · ranked by ${metric === 'spend' ? 'total spent' : 'number of transactions'}`}
        action={
          <Select value={metric} onChange={(e) => setMetric(e.target.value as SortMetric)} className="w-40">
            <option value="spend">By total spent</option>
            <option value="count">By transactions</option>
          </Select>
        }
      />
      <div className="max-h-[480px] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card">
            <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="px-4 py-2.5 font-medium">#</th>
              <th className="px-3 py-2.5 font-medium">Merchant</th>
              <th className="px-3 py-2.5 text-right font-medium">Transactions</th>
              <th className="px-4 py-2.5 text-right font-medium">Net spent</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((g, i) => {
              const value = metric === 'spend' ? Math.abs(g.totalSpentCents) : g.count
              const pct = maxValue > 0 ? (value / maxValue) * 100 : 0
              return (
                <tr key={g.key} className="border-b border-border/50 hover:bg-accent/40">
                  <td className="px-4 py-2 text-muted-foreground">{i + 1}</td>
                  <td className="px-3 py-2">
                    <div className="font-medium">{g.name}</div>
                    <div className="mt-1 h-1.5 w-full max-w-[220px] overflow-hidden rounded-full bg-secondary">
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${Math.max(pct, 2)}%` }}
                      />
                    </div>
                  </td>
                  <td className="num px-3 py-2 text-right text-muted-foreground">{g.count}</td>
                  <td className="num whitespace-nowrap px-4 py-2 text-right font-medium">
                    {formatMoney(g.totalSpentCents)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="border-t px-5 py-2 text-xs text-muted-foreground">
        Merchant names are normalized from transaction descriptions (store numbers and payment-processor
        prefixes removed). Only purchases and refunds are grouped; refunds reduce net spend.
      </div>
    </Card>
  )
}
