import { useCallback, useEffect, useMemo, useState } from 'react'
import { Moon, Sun } from 'lucide-react'
import type { ParsedFile, ReconcileConfig, ReconciliationResult } from './lib/types'
import { parseCsvFile, mergeFiles, type MergeResult } from './lib/csv'
import { reconcile } from './lib/reconcile'
import { buildValidationStats } from './lib/validation'
import { addMonthsISO, todayISO } from './lib/format'
import { UploadZone } from './components/UploadZone'
import { FileSummaryList } from './components/FileSummary'
import { ConfigPanel } from './components/ConfigPanel'
import { KpiCards } from './components/KpiCards'
import { Waterfall } from './components/Waterfall'
import { MonthlyTable } from './components/MonthlyTable'
import { BalanceTrend } from './components/Charts'
import { Narrative } from './components/Narrative'
import { TransactionExplorer } from './components/TransactionExplorer'
import { MerchantGroups } from './components/MerchantGroups'
import { ValidationPanel } from './components/ValidationPanel'
import { Button, Card } from './components/ui'

const DEFAULT_CONFIG: ReconcileConfig = {
  anchorDate: addMonthsISO(todayISO(), -1),
  anchorBalanceCents: null,
  periodStart: addMonthsISO(todayISO(), -3),
  periodEnd: todayISO(),
  actualBalanceCents: null,
}

export default function App() {
  const [dark, setDark] = useState(() => {
    if (typeof window === 'undefined') return false
    const saved = localStorage.getItem('theme')
    if (saved) return saved === 'dark'
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
    localStorage.setItem('theme', dark ? 'dark' : 'light')
  }, [dark])

  const [files, setFiles] = useState<ParsedFile[]>([])
  const [parseFailures, setParseFailures] = useState<string[]>([])
  const [config, setConfig] = useState<ReconcileConfig>(DEFAULT_CONFIG)
  const [result, setResult] = useState<ReconciliationResult | null>(null)
  const [dirty, setDirty] = useState(true)

  const merge: MergeResult | null = useMemo(
    () => (files.length ? mergeFiles(files) : null),
    [files],
  )

  const dataRange = useMemo(() => {
    if (!merge) return null
    const dates = merge.transactions
      .filter((t) => !t.duplicate)
      .map((t) => t.postDate)
      .sort()
    if (dates.length === 0) return null
    return { earliest: dates[0], latest: dates[dates.length - 1] }
  }, [merge])

  const handleFiles = useCallback(async (fileList: File[]) => {
    const parsed = await Promise.all(
      fileList.map(async (f) => parseCsvFile(f.name, await f.text())),
    )
    setFiles((prev) => [...prev, ...parsed])
    setParseFailures((prev) => [
      ...prev,
      ...parsed.filter((p) => p.transactions.length === 0).map((p) => p.fileName),
    ])
    setDirty(true)
    setResult(null)
  }, [])

  const clearAll = () => {
    setFiles([])
    setParseFailures([])
    setResult(null)
    setDirty(true)
  }

  const updateConfig = (c: ReconcileConfig) => {
    setConfig(c)
    setDirty(true)
    setResult(null)
  }

  const canReconcile =
    !!merge &&
    merge.transactions.some((t) => !t.duplicate) &&
    !!config.anchorDate &&
    !!config.periodStart &&
    !!config.periodEnd &&
    config.periodStart <= config.periodEnd &&
    config.anchorDate <= config.periodEnd

  const handleReconcile = () => {
    if (!merge || !canReconcile) return
    setResult(reconcile(merge.transactions, config))
    setDirty(false)
    setTimeout(() => {
      document.getElementById('results')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const stats = useMemo(() => buildValidationStats(merge, result), [merge, result])

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div>
            <h1 className="text-base font-semibold tracking-tight">Credit Card Reconciliation</h1>
            <p className="text-xs text-muted-foreground">
              Client-side only — your data never leaves this browser.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {files.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearAll}>
                Clear data
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Section A — data & configuration */}
        <section className="grid gap-4 lg:grid-cols-5">
          <div className="space-y-4 lg:col-span-2">
            <UploadZone onFiles={handleFiles} />
            {parseFailures.length > 0 && (
              <Card className="border-amber-500/40 bg-amber-500/5 px-4 py-3 text-xs text-amber-700 dark:text-amber-300">
                {parseFailures.length} file(s) produced no usable transactions:{' '}
                {parseFailures.join(', ')}
              </Card>
            )}
            {merge && <FileSummaryList summaries={merge.summaries} />}
          </div>
          <div className="lg:col-span-3">
            <ConfigPanel
              config={config}
              onChange={updateConfig}
              onReconcile={handleReconcile}
              hasData={!!merge && merge.transactions.some((t) => !t.duplicate)}
              dataRange={dataRange}
            />
            {!canReconcile && files.length > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Check the period dates — reconciliation needs a valid date range.
              </p>
            )}
          </div>
        </section>

        {/* Results */}
        {result && !dirty && (
          <div id="results" className="space-y-6 scroll-mt-20">
            <KpiCards result={result} />
            <Waterfall result={result} />
            <MonthlyTable months={result.months} />
            <BalanceTrend result={result} />
            <Narrative result={result} />
            <TransactionExplorer transactions={result.includedTransactions} />
            <MerchantGroups transactions={result.includedTransactions} topN={20} />
          </div>
        )}

        {dirty && result && (
          <Card className="border-amber-500/40 bg-amber-500/5 px-5 py-3 text-sm text-amber-700 dark:text-amber-300">
            Inputs changed — click <strong>Reconcile</strong> to refresh results.
          </Card>
        )}

        {/* Validation panel — visible whenever data is loaded */}
        {merge && <ValidationPanel stats={stats} />}

        {!merge && (
          <Card className="px-6 py-10 text-center text-sm text-muted-foreground">
            <p className="font-medium text-foreground">How it works</p>
            <p className="mx-auto mt-2 max-w-xl">
              Export your credit card transactions as CSV (Chase format supported), drop the files above,
              anchor the reconciliation to any trusted statement closing balance, and see exactly how your
              balance should look — verified to the penny against what your card issuer reports.
            </p>
          </Card>
        )}
      </main>

      <footer className="border-t py-4 text-center text-xs text-muted-foreground">
        All calculations use integer cents and posting dates. No data is transmitted off this device.
      </footer>
    </div>
  )
}
