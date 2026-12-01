import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import type { Transaction } from '../lib/types'
import { formatDate, formatMoney, formatSigned } from '../lib/format'
import { Badge, Card, CardHeader, Input, Select } from './ui'
import { cn } from './ui'

const KIND_LABEL: Record<Transaction['kind'], string> = {
  purchase: 'Purchase',
  payment: 'Payment',
  refund: 'Refund',
  fee: 'Fee',
  interest: 'Interest',
  other: 'Other',
}

type SortKey = 'postDate' | 'description' | 'amountCents' | 'kind'

interface Props {
  transactions: Transaction[]
}

export function TransactionExplorer({ transactions }: Props) {
  const [query, setQuery] = useState('')
  const [kindFilter, setKindFilter] = useState('all')
  const [categoryFilter, setCategoryFilter] = useState('all')
  const [minAbs, setMinAbs] = useState('')
  const [maxAbs, setMaxAbs] = useState('')
  const [sortKey, setSortKey] = useState<SortKey>('postDate')
  const [sortDir, setSortDir] = useState<1 | -1>(-1)
  const [showDuplicates, setShowDuplicates] = useState(false)
  const [limit, setLimit] = useState(200)

  const categories = useMemo(
    () => Array.from(new Set(transactions.map((t) => t.category).filter(Boolean))).sort(),
    [transactions],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const min = minAbs === '' ? null : Math.abs(parseFloat(minAbs) || 0) * 100
    const max = maxAbs === '' ? null : Math.abs(parseFloat(maxAbs) || 0) * 100
    let rows = transactions.filter((t) => {
      if (!showDuplicates && t.duplicate) return false
      if (kindFilter !== 'all' && t.kind !== kindFilter) return false
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false
      if (q && !`${t.description} ${t.memo} ${t.category} ${t.fileName}`.toLowerCase().includes(q))
        return false
      if (min !== null && Math.abs(t.amountCents) < min) return false
      if (max !== null && Math.abs(t.amountCents) > max) return false
      return true
    })
    rows = [...rows].sort((a, b) => {
      let cmp = 0
      if (sortKey === 'postDate') cmp = a.postDate.localeCompare(b.postDate)
      else if (sortKey === 'description') cmp = a.description.localeCompare(b.description)
      else if (sortKey === 'amountCents') cmp = a.amountCents - b.amountCents
      else cmp = a.kind.localeCompare(b.kind)
      return cmp * sortDir
    })
    return rows
  }, [transactions, query, kindFilter, categoryFilter, minAbs, maxAbs, sortKey, sortDir, showDuplicates])

  const toggleSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === 1 ? -1 : 1))
    else {
      setSortKey(k)
      setSortDir(k === 'postDate' ? -1 : 1)
    }
  }

  const sortIndicator = (k: SortKey) => (sortKey === k ? (sortDir === 1 ? ' ↑' : ' ↓') : '')

  const visible = filtered.slice(0, limit)

  return (
    <Card>
      <CardHeader
        title="Transaction explorer"
        subtitle={`${filtered.length} of ${transactions.length} transactions shown`}
        action={
          <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={showDuplicates}
              onChange={(e) => setShowDuplicates(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-input"
            />
            Show duplicates
          </label>
        }
      />
      <div className="flex flex-wrap items-center gap-2 border-b px-5 py-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-8"
            placeholder="Search merchant, memo, category, file…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Select value={kindFilter} onChange={(e) => setKindFilter(e.target.value)} className="w-36">
          <option value="all">All types</option>
          {Object.entries(KIND_LABEL).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
        <Select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-44">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Input
          type="number"
          placeholder="Min |$|"
          className="w-24"
          value={minAbs}
          onChange={(e) => setMinAbs(e.target.value)}
        />
        <Input
          type="number"
          placeholder="Max |$|"
          className="w-24"
          value={maxAbs}
          onChange={(e) => setMaxAbs(e.target.value)}
        />
      </div>
      <div className="max-h-[480px] overflow-auto">
        <table className="w-full text-sm">
          <thead className="sticky top-0 bg-card">
            <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="cursor-pointer px-4 py-2.5 font-medium" onClick={() => toggleSort('postDate')}>
                Date{sortIndicator('postDate')}
              </th>
              <th className="cursor-pointer px-3 py-2.5 font-medium" onClick={() => toggleSort('description')}>
                Description{sortIndicator('description')}
              </th>
              <th className="px-3 py-2.5 font-medium">Category</th>
              <th className="cursor-pointer px-3 py-2.5 font-medium" onClick={() => toggleSort('kind')}>
                Type{sortIndicator('kind')}
              </th>
              <th className="cursor-pointer px-4 py-2.5 text-right font-medium" onClick={() => toggleSort('amountCents')}>
                Amount{sortIndicator('amountCents')}
              </th>
              <th className="px-3 py-2.5 font-medium">File</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((t) => (
              <tr
                key={t.id}
                className={cn(
                  'border-b border-border/50 hover:bg-accent/40',
                  t.duplicate && 'opacity-50',
                )}
              >
                <td className="num whitespace-nowrap px-4 py-2 text-muted-foreground">{formatDate(t.postDate)}</td>
                <td className="max-w-[260px] truncate px-3 py-2" title={t.description}>
                  {t.description}
                  {t.unrecognized && <Badge tone="warning" className="ml-1.5">unclassified</Badge>}
                  {t.duplicate && <Badge tone="neutral" className="ml-1.5">duplicate</Badge>}
                </td>
                <td className="px-3 py-2 text-muted-foreground">{t.category || '—'}</td>
                <td className="px-3 py-2">{KIND_LABEL[t.kind]}</td>
                <td
                  className={cn(
                    'num whitespace-nowrap px-4 py-2 text-right',
                    t.amountCents < 0 ? 'text-foreground' : 'text-emerald-600 dark:text-emerald-400',
                  )}
                >
                  {formatMoney(t.amountCents)}
                </td>
                <td className="max-w-[120px] truncate px-3 py-2 text-xs text-muted-foreground" title={t.fileName}>
                  {t.fileName}
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-muted-foreground">
                  No transactions match the current filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {filtered.length > limit && (
        <div className="border-t px-5 py-3 text-center">
          <button
            className="text-sm font-medium text-primary hover:underline"
            onClick={() => setLimit((l) => l + 500)}
          >
            Show more ({filtered.length - limit} remaining)
          </button>
        </div>
      )}
      <div className="border-t px-5 py-2 text-xs text-muted-foreground">
        Amounts shown as exported: purchases negative, payments/refunds positive. Net debt effect:{' '}
        <span className="num">{formatSigned(filtered.reduce((s, t) => s - t.amountCents, 0))}</span>
      </div>
    </Card>
  )
}
