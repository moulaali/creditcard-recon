import { useEffect, useRef, useState } from 'react'
import type { ReconcileConfig } from '../lib/types'
import { addDaysISO, addMonthsISO, todayISO } from '../lib/format'
import { Button, Card, CardHeader, Input, Label, Select } from './ui'

interface Props {
  config: ReconcileConfig
  onChange: (c: ReconcileConfig) => void
  onReconcile: () => void
  hasData: boolean
  dataRange: { earliest: string; latest: string } | null
}

const PRESETS = [
  { value: 'all', label: 'All transactions (from CSV)' },
  { value: '1', label: 'Last 1 month' },
  { value: '3', label: 'Last 3 months' },
  { value: '6', label: 'Last 6 months' },
  { value: '12', label: 'Last 12 months' },
  { value: 'custom', label: 'Custom range' },
]

export function ConfigPanel({ config, onChange, onReconcile, hasData, dataRange }: Props) {
  const [preset, setPreset] = useState<string>('all')

  const applyPreset = (p: string, cfg: ReconcileConfig): ReconcileConfig => {
    if (p === 'all') {
      if (!dataRange) return cfg
      return {
        ...cfg,
        periodStart: dataRange.earliest,
        periodEnd: dataRange.latest,
        // Anchor just before the first transaction so none are excluded
        anchorDate: addDaysISO(dataRange.earliest, -1),
      }
    }
    if (p !== 'custom') {
      const months = parseInt(p, 10)
      return {
        ...cfg,
        periodStart: addMonthsISO(todayISO(), -months),
        periodEnd: todayISO(),
      }
    }
    return cfg
  }

  // Auto-apply the detected CSV range whenever new data arrives and "All" is selected
  const lastRange = useRef<string>('')
  useEffect(() => {
    if (!dataRange) return
    const key = `${dataRange.earliest}:${dataRange.latest}`
    if (preset === 'all' && key !== lastRange.current) {
      lastRange.current = key
      onChange(applyPreset('all', config))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dataRange, preset])

  const setPeriod = (p: string) => {
    setPreset(p)
    onChange(applyPreset(p, config))
  }

  const moneyToCents = (v: string): number | null => {
    const n = parseFloat(v.replace(/[$,]/g, ''))
    return Number.isNaN(n) ? null : Math.round(n * 100)
  }

  const centsToMoney = (c: number | null): string =>
    c === null ? '' : (c / 100).toFixed(2)

  const valid =
    hasData &&
    config.anchorDate &&
    config.periodStart &&
    config.periodEnd &&
    config.periodStart <= config.periodEnd

  return (
    <Card>
      <CardHeader title="Reconciliation setup" subtitle="Period auto-detected from your CSV. Starting balance optional (blank = $0, assumes full history). Enter the actual ending balance to verify." />
      <div className="grid gap-4 px-5 py-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <Label>Period</Label>
          <Select value={preset} onChange={(e) => setPeriod(e.target.value)}>
            {PRESETS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </Select>
        </div>
        {preset === 'custom' && (
          <>
            <div>
              <Label>Period start</Label>
              <Input
                type="date"
                value={config.periodStart}
                onChange={(e) => onChange({ ...config, periodStart: e.target.value })}
              />
            </div>
            <div>
              <Label>Period end</Label>
              <Input
                type="date"
                value={config.periodEnd}
                onChange={(e) => onChange({ ...config, periodEnd: e.target.value })}
              />
            </div>
          </>
        )}
        <div>
          <Label>Starting statement closing date</Label>
          <Input
            type="date"
            value={config.anchorDate}
            onChange={(e) => onChange({ ...config, anchorDate: e.target.value })}
          />
        </div>
        <div>
          <Label>Starting balance (optional)</Label>
          <Input
            type="number"
            step="0.01"
            placeholder="Blank = $0 (CSV covers full history)"
            value={centsToMoney(config.anchorBalanceCents)}
            onChange={(e) => onChange({ ...config, anchorBalanceCents: moneyToCents(e.target.value) })}
          />
        </div>
        <div>
          <Label>Actual ending balance (optional)</Label>
          <Input
            type="number"
            step="0.01"
            placeholder="Reported by card issuer"
            value={centsToMoney(config.actualBalanceCents)}
            onChange={(e) =>
              onChange({ ...config, actualBalanceCents: moneyToCents(e.target.value) })
            }
          />
        </div>
      </div>
      <div className="flex items-center justify-between border-t px-5 py-3">
        <p className="text-xs text-muted-foreground">
          Posting dates are used for all calculations.
        </p>
        <Button onClick={onReconcile} disabled={!valid}>
          Reconcile
        </Button>
      </div>
    </Card>
  )
}
