import { useMemo } from 'react'
import type { ReconciliationResult } from '../lib/types'
import { formatMoney } from '../lib/format'
import { Card, CardHeader } from './ui'

interface Step {
  label: string
  /** signed delta in cents; null for opening/closing levels */
  delta: number | null
  value: number // level in cents for rendering
}

export function Waterfall({ result }: { result: ReconciliationResult }) {
  const { steps, min, max } = useMemo(() => {
    const t = result.totals
    const s: Step[] = []
    const opening = result.openingBalanceCents
    s.push({ label: 'Opening balance', delta: null, value: opening })
    let level = opening
    const add = (label: string, delta: number) => {
      s.push({ label, delta, value: level })
      level += delta
    }
    add('Purchases', t.purchasesCents)
    add('Fees & interest', t.feesInterestCents)
    add('Other', t.otherCents)
    add('Refunds', -t.refundsCents)
    add('Payments', -t.paymentsCents)
    s.push({ label: 'Closing balance', delta: null, value: level })

    const vals = s.flatMap((st) => [st.value, st.value + (st.delta ?? 0)])
    const mn = Math.min(0, ...vals)
    const mx = Math.max(...vals)
    return { steps: s, min: mn, max: mx }
  }, [result])

  const W = 760
  const H = 260
  const padL = 70
  const padR = 20
  const padT = 28
  const padB = 56
  const plotW = W - padL - padR
  const plotH = H - padT - padB
  const span = max - min || 1
  const y = (v: number) => padT + plotH - ((v - min) / span) * plotH
  const zeroY = y(0)
  const n = steps.length
  const slot = plotW / n
  const barW = Math.min(56, slot * 0.55)

  const fmt = (c: number) => formatMoney(c)

  return (
    <Card>
      <CardHeader
        title="Balance waterfall"
        subtitle="How the opening balance becomes the calculated closing balance"
      />
      <div className="overflow-x-auto px-3 py-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px]">
          {/* gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((f) => {
            const gy = padT + plotH * f
            const val = max - span * f
            return (
              <g key={f}>
                <line x1={padL} x2={W - padR} y1={gy} y2={gy} className="stroke-border" strokeWidth={1} />
                <text x={padL - 8} y={gy + 4} textAnchor="end" className="fill-muted-foreground" fontSize={10}>
                  {fmt(Math.round(val / 100) * 100)}
                </text>
              </g>
            )
          })}
          {/* zero line emphasis */}
          {min < 0 && max > 0 && (
            <line x1={padL} x2={W - padR} y1={zeroY} y2={zeroY} className="stroke-muted-foreground/50" strokeWidth={1} strokeDasharray="4 3" />
          )}

          {steps.map((st, i) => {
            const cx = padL + slot * i + slot / 2
            const isLevel = st.delta === null
            const delta = st.delta ?? 0
            const top = isLevel ? st.value : Math.max(st.value, st.value + delta)
            const bottom = isLevel ? st.value : Math.min(st.value, st.value + delta)
            const y1 = y(top)
            const y2 = Math.max(y(bottom), y1 + 2)
            const h = Math.max(y2 - y1, isLevel ? 0 : 2)
            const isNeg = (st.delta ?? 0) < 0
            const fill = isLevel
              ? 'hsl(var(--primary))'
              : isNeg
                ? 'hsl(var(--danger))'
                : 'hsl(var(--success))'
            // connector from previous level
            const prev = steps[i - 1]
            return (
              <g key={i}>
                {prev && (
                  <line
                    x1={padL + slot * (i - 1) + slot / 2 + barW / 2}
                    x2={cx - barW / 2}
                    y1={y(prev.value + (prev.delta ?? 0))}
                    y2={y(prev.value + (prev.delta ?? 0))}
                    className="stroke-muted-foreground/40"
                    strokeWidth={1}
                  />
                )}
                {isLevel ? (
                  <rect x={cx - barW / 2} y={y1 - 14} width={barW} height={14} rx={3} fill={fill} />
                ) : (
                  <rect x={cx - barW / 2} y={y1} width={barW} height={h} rx={3} fill={fill} opacity={0.9} />
                )}
                <text
                  x={cx}
                  y={isLevel ? y1 - 20 : isNeg ? y2 + 14 : y1 - 6}
                  textAnchor="middle"
                  fontSize={10}
                  className="fill-foreground num"
                >
                  {isLevel ? fmt(st.value) : `${isNeg ? '−' : '+'}${fmt(Math.abs(st.delta ?? 0))}`}
                </text>
                <text
                  x={cx}
                  y={H - padB + 16}
                  textAnchor="middle"
                  fontSize={10}
                  className="fill-muted-foreground"
                >
                  {st.label}
                </text>
              </g>
            )
          })}
        </svg>
      </div>
      <div className="border-t px-5 py-3">
        <p className="num text-sm text-muted-foreground">
          {fmt(result.openingBalanceCents)} + {fmt(result.totals.purchasesCents)} purchases +{' '}
          {fmt(result.totals.feesInterestCents)} fees &amp; interest{result.totals.otherCents !== 0 && ` + ${fmt(result.totals.otherCents)} other`} −{' '}
          {fmt(result.totals.refundsCents)} refunds − {fmt(result.totals.paymentsCents)} payments ={' '}
          <span className="font-semibold text-foreground">{fmt(result.calculatedClosingCents)}</span>
        </p>
      </div>
    </Card>
  )
}
