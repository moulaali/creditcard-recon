import { useMemo } from 'react'
import type { ReconciliationResult } from '../lib/types'
import { buildNarrative } from '../lib/narrative'
import { Card, CardHeader } from './ui'

export function Narrative({ result }: { result: ReconciliationResult }) {
  const paragraphs = useMemo(() => buildNarrative(result), [result])
  return (
    <Card>
      <CardHeader title="Reconciliation narrative" subtitle="A plain-language summary of what the numbers say" />
      <div className="space-y-3 px-5 py-4 text-sm leading-relaxed text-foreground/90">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </Card>
  )
}
