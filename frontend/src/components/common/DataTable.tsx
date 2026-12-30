import { cn } from '@/lib/utils'

type Column<T> = {
  key: string
  header: string
  className?: string
  render: (row: T) => React.ReactNode
}

export function DataTable<T>({ columns, rows, rowKey, empty }: { columns: Column<T>[]; rows: T[]; rowKey: (row: T, index: number) => string | number; empty?: React.ReactNode }) {
  if (rows.length === 0) return <>{empty}</>
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-[var(--surface-alt)] text-[var(--muted)]">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={cn('px-4 py-3 font-medium whitespace-nowrap', c.className)}>{c.header}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border)]">
          {rows.map((row, i) => (
            <tr key={rowKey(row, i)} className="align-top hover:bg-[var(--bg)]/60">
              {columns.map((c) => <td key={c.key} className={cn('px-4 py-3 text-[var(--text)]', c.className)}>{c.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
