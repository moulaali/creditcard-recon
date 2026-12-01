import { useState } from 'react'
import { ChevronDown, ChevronRight, ShieldCheck, ShieldAlert } from 'lucide-react'
import type { ValidationStats } from '../lib/types'
import { formatDateRange } from '../lib/validation'
import { Card, CardHeader, Badge } from './ui'

export function ValidationPanel({ stats }: { stats: ValidationStats }) {
  const [open, setOpen] = useState(false)
  const allOk = stats.arithmeticChecks.every((c) => c.ok)

  return (
    <Card>
      <button
        className="flex w-full items-center justify-between px-5 py-3.5 text-left"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="flex items-center gap-2 text-sm font-semibold">
          {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          Data validation &amp; integrity
          {allOk ? (
            <Badge tone="success">checks passed</Badge>
          ) : (
            <Badge tone="danger">check failed</Badge>
          )}
        </span>
        <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
          {allOk ? <ShieldCheck className="h-4 w-4 text-emerald-500" /> : <ShieldAlert className="h-4 w-4 text-red-500" />}
          {open ? 'Hide' : 'Show details'}
        </span>
      </button>
      {open && (
        <div className="border-t px-5 py-4">
          <div className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <Stat label="Files imported" value={String(stats.filesImported)} />
            <Stat label="Total raw transactions" value={String(stats.totalRawTransactions)} />
            <Stat label="Overlapping transactions removed" value={String(stats.overlappingRemoved)} />
            <Stat label="Unique transactions" value={String(stats.uniqueTransactions)} />
            <Stat label="Excluded from selected period" value={String(stats.excludedFromPeriod)} />
            <Stat label="Posting date coverage" value={formatDateRange(stats.earliestPostDate, stats.latestPostDate)} />
          </div>

          {stats.parseErrors.length > 0 && (
            <div className="mt-4">
              <h5 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-red-600 dark:text-red-400">
                Parsing errors
              </h5>
              <ul className="max-h-32 space-y-1 overflow-auto rounded-md border border-red-500/30 bg-red-500/5 p-3 text-xs text-red-700 dark:text-red-300">
                {stats.parseErrors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}

          {stats.warnings.length > 0 && (
            <div className="mt-4">
              <h5 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
                Warnings &amp; coverage notes
              </h5>
              <ul className="max-h-40 space-y-1 overflow-auto rounded-md border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-700 dark:text-amber-300">
                {stats.warnings.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
          )}

          {stats.arithmeticChecks.length > 0 && (
            <div className="mt-4">
              <h5 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Reconciliation arithmetic checks
              </h5>
              <ul className="space-y-1.5">
                {stats.arithmeticChecks.map((c, i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <span className={c.ok ? 'text-emerald-500' : 'text-red-500'}>{c.ok ? '✓' : '✗'}</span>
                    <span>
                      <span className="font-medium">{c.label}</span>
                      <span className="num ml-2 text-xs text-muted-foreground">{c.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="num mt-0.5 font-medium">{value}</p>
    </div>
  )
}
