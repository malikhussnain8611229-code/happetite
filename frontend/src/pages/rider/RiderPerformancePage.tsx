import { useQuery } from '@tanstack/react-query'
import { riderApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { BarChart3 } from 'lucide-react'

function Stat({ label, value }: { label: string; value: unknown }) {
  if (value === null || value === undefined || value === '') return null
  return (
    <div className="surface p-5">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-2 font-display text-2xl font-semibold text-[var(--text)]">{String(value)}</p>
    </div>
  )
}

export function RiderPerformancePage() {
  const q = useQuery({ queryKey: ['rider-performance'], queryFn: riderApi.performance, retry: false })
  const data = (q.data || {}) as Record<string, unknown>
  const entries = Object.entries(data).filter(([, v]) => v !== null && v !== undefined && typeof v !== 'object')

  return (
    <div>
      <PageHeader title="Performance" description="Your delivery performance metrics from the backend." />
      <div className="mt-6">
        {q.isLoading && <Spinner label="Loading performance..." />}
        {q.isError && <Alert tone="error">Could not load performance data.</Alert>}
        {!q.isLoading && !q.isError && entries.length === 0 && <EmptyState icon={BarChart3} title="No performance data" description="Performance metrics will appear here when available." />}
        {entries.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {entries.map(([k, v]) => <Stat key={k} label={k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())} value={v} />)}
          </div>
        )}
      </div>
    </div>
  )
}
