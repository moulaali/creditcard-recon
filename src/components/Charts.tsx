import { useMemo } from 'react'
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
  Legend,
} from 'recharts'
import type { ReconciliationResult } from '../lib/types'
import { formatMoney } from '../lib/format'
import { Card, CardHeader } from './ui'

const axisStyle = { fontSize: 11, fill: 'hsl(var(--muted-foreground))' }
const tooltipStyle = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: 8,
  fontSize: 12,
}

function MoneyTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div style={tooltipStyle} className="px-3 py-2 shadow-md">
      <p className="mb-1 font-medium text-foreground">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="num text-muted-foreground">
          {p.name}: <span className="font-medium text-foreground">{formatMoney(Math.round(p.value * 100))}</span>
        </p>
      ))}
    </div>
  )
}

export function BalanceTrend({ result }: { result: ReconciliationResult }) {
  const data = useMemo(() => {
    // Daily running balance across the period
    const sorted = [...result.periodTransactions].sort((a, b) => a.postDate.localeCompare(b.postDate))
    const start = new Date(result.config.periodStart + 'T00:00:00')
    const end = new Date(result.config.periodEnd + 'T00:00:00')
    const totalDays = Math.round((end.getTime() - start.getTime()) / 86400000)
    const out: { date: string; balance: number }[] = []
    let idx = 0
    let running = result.openingBalanceCents
    const cursor = new Date(start)
    while (cursor <= end) {
      const iso = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`
      while (idx < sorted.length && sorted[idx].postDate <= iso) {
        running -= sorted[idx].amountCents
        idx++
      }
      // sample every day for short ranges, otherwise ~weekly plus month starts
      const isMonthStart = cursor.getDate() === 1
      if (totalDays <= 400 || isMonthStart || cursor.getDay() === 1) {
        out.push({ date: iso, balance: running / 100 })
      }
      cursor.setDate(cursor.getDate() + 1)
    }
    return out
  }, [result])

  const monthly = useMemo(
    () =>
      result.months.map((m) => ({
        name: m.label,
        'Net spending': (m.purchasesCents + m.feesInterestCents + m.otherCents - m.refundsCents) / 100,
        Payments: m.paymentsCents / 100,
      })),
    [result],
  )

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader title="Outstanding balance trend" subtitle="Daily running balance across the period" />
        <div className="h-72 px-3 pb-4">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
              <XAxis dataKey="date" tick={axisStyle} tickFormatter={(v: string) => v.slice(5)} minTickGap={40} />
              <YAxis tick={axisStyle} tickFormatter={(v: number) => `$${(v / 1000).toFixed(1)}k`} width={56} />
              <Tooltip content={<MoneyTooltip />} />
              <Line
                type="monotone"
                dataKey="balance"
                name="Balance"
                stroke="hsl(222 47% 30%)"
                strokeWidth={2}
                dot={false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <Card>
        <CardHeader title="Monthly spending vs payments" subtitle="Net new debt compared with payments received" />
        <div className="h-72 px-3 pb-4">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthly} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
              <XAxis dataKey="name" tick={axisStyle} tickFormatter={(v: string) => v.split(' ')[0]} interval="preserveStartEnd" />
              <YAxis tick={axisStyle} tickFormatter={(v: number) => `$${(v / 1000).toFixed(1)}k`} width={56} />
              <Tooltip content={<MoneyTooltip />} cursor={{ fill: 'hsl(var(--muted))', opacity: 0.4 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar dataKey="Net spending" fill="hsl(0 65% 50%)" radius={[3, 3, 0, 0]} />
              <Bar dataKey="Payments" fill="hsl(152 55% 40%)" radius={[3, 3, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  )
}
