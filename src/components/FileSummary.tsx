import type { FileSummary } from '../lib/types'
import { Badge, Card } from './ui'
import { formatDate } from '../lib/format'

export function FileSummaryList({ summaries }: { summaries: FileSummary[] }) {
  if (summaries.length === 0) return null
  return (
    <Card className="overflow-hidden">
      <div className="border-b px-5 py-3">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
          Imported files
        </h4>
      </div>
      <ul className="divide-y">
        {summaries.map((s) => (
          <li key={s.fileName} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-2.5 text-sm">
            <span className="min-w-0 flex-1 truncate font-medium" title={s.fileName}>
              {s.fileName}
            </span>
            <span className="num text-muted-foreground">{s.transactionCount} txns</span>
            <span className="num text-xs text-muted-foreground">
              {formatDate(s.earliestDate)} – {formatDate(s.latestDate)}
            </span>
            {s.duplicateCount > 0 && <Badge tone="warning">{s.duplicateCount} dupes</Badge>}
          </li>
        ))}
      </ul>
    </Card>
  )
}
