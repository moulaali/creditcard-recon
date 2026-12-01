import { useCallback, useRef, useState } from 'react'
import { UploadCloud } from 'lucide-react'
import { cn } from './ui'

interface Props {
  onFiles: (files: File[]) => void
  disabled?: boolean
}

export function UploadZone({ onFiles, disabled }: Props) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(
    (list: FileList | null) => {
      if (!list) return
      const csvs = Array.from(list).filter((f) => f.name.toLowerCase().endsWith('.csv'))
      if (csvs.length) onFiles(csvs)
    },
    [onFiles],
  )

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label="Upload CSV files"
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(e) => e.key === 'Enter' && !disabled && inputRef.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault()
        setDragging(false)
        if (!disabled) handleFiles(e.dataTransfer.files)
      }}
      className={cn(
        'flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors',
        dragging
          ? 'border-primary bg-primary/5'
          : 'border-input bg-muted/30 hover:border-primary/50 hover:bg-muted/50',
        disabled && 'pointer-events-none opacity-50',
      )}
    >
      <UploadCloud className="mb-2 h-7 w-7 text-muted-foreground" />
      <p className="text-sm font-medium">
        Drop Chase CSV exports here, or <span className="text-primary underline">browse files</span>
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Multiple files supported — overlapping exports are merged automatically. All processing happens in your browser.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        multiple
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files)
          e.target.value = ''
        }}
      />
    </div>
  )
}
