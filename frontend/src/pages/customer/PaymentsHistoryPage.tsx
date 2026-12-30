import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { customerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { PaymentStatusPill } from '@/components/ui/StatusPill'
import { formatMoney, formatDate } from '@/lib/utils'
import { Wallet } from 'lucide-react'

export function PaymentsHistoryPage() {
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['payments', { page }], queryFn: () => customerApi.payments({ page }) })
  const items = q.data?.results || []

  return (
    <div className="container-app py-8 sm:py-10">
      <PageHeader title="Payment history" description="Your order payment records." />
      <div className="mt-8">
        {q.isLoading && <Spinner label="Loading payments..." />}
        {q.isError && <Alert tone="error">Could not load payments.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && (
          <EmptyState icon={Wallet} title="No payments yet" description="Payment records for your orders will appear here." />
        )}
        {items.length > 0 && (
          <div className="space-y-3">
            {items.map((p) => (
              <div key={String(p.id)} className="surface flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-[var(--text)]">{p.order_number ? `Order ${p.order_number}` : 'Payment'}</p>
                    <PaymentStatusPill status={p.status} />
                  </div>
                  <p className="mt-1 text-sm text-[var(--muted)]">{formatDate(p.created_at)}{p.method ? ` · ${p.method}` : ''}</p>
                </div>
                <p className="text-lg font-semibold text-[var(--text)]">{formatMoney(p.amount as any)}</p>
              </div>
            ))}
            <Pagination page={page} hasPrev={!!q.data?.previous || page > 1} hasNext={!!q.data?.next} onPageChange={setPage} />
          </div>
        )}
      </div>
    </div>
  )
}
