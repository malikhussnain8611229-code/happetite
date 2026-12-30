import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { adminApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { Pagination } from '@/components/common/Pagination'
import { formatDate } from '@/lib/utils'
import { FileText } from 'lucide-react'

export function AdminAuditLogsPage() {
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['admin-audit-logs', page], queryFn: () => adminApi.auditLogs({ page }) })
  const items = q.data?.results || []
  return (
    <div>
      <PageHeader title="Audit logs" description="System activity records." />
      <div className="mt-6 space-y-3">
        {q.isLoading && <Spinner label="Loading audit logs..." />}
        {q.isError && <Alert tone="error">Could not load audit logs.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={FileText} title="No audit logs" description="Activity logs will appear here." />}
        {items.length > 0 && (
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--surface-alt)] text-[var(--muted)]"><tr><th className="px-4 py-3 font-medium">Time</th><th className="px-4 py-3 font-medium">Actor</th><th className="px-4 py-3 font-medium">Action</th><th className="px-4 py-3 font-medium">Details</th></tr></thead>
              <tbody className="divide-y divide-[var(--border)]">
                {items.map((r: any, i) => (
                  <tr key={r.id ?? i}>
                    <td className="px-4 py-3 text-[var(--muted)] whitespace-nowrap">{formatDate(r.created_at || r.timestamp)}</td>
                    <td className="px-4 py-3 text-[var(--text)]">{r.actor || r.user || r.user_email || '—'}</td>
                    <td className="px-4 py-3 text-[var(--text)]">{r.action || r.event || '—'}</td>
                    <td className="px-4 py-3 text-[var(--muted)]">{r.detail || r.description || r.object_repr || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} hasPrev={!!q.data?.previous || page > 1} hasNext={!!(q.data as any)?.next} onPageChange={setPage} />
      </div>
    </div>
  )
}
