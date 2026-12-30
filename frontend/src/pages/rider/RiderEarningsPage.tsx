import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { formatDate, formatMoney, getErrorMessage } from '@/lib/utils'
import { config } from '@/lib/config'
import type { Paginated } from '@/types/api'

type Earning = { id: number; order_number: string; amount: string; created_at: string }

export function RiderEarningsPage() {
  const [page, setPage] = useState(1)
  const q = useQuery({
    queryKey: ['rider-earnings', page],
    queryFn: () => api.get<Paginated<Earning>>('/rider/earnings/', { params: { page } }),
    enabled: !config.demoMode,
  })
  return <div>
    <PageHeader title="Earnings" description="Delivery earnings by order." />
    <div className="mt-6 space-y-3">
      {config.demoMode && <p>{formatMoney(4500)} in demo earnings</p>}
      {q.isLoading && <Spinner label="Loading earnings..." />}
      {q.isError && <Alert tone="error">{getErrorMessage(q.error)}</Alert>}
      {q.data?.count === 0 && <EmptyState title="No earnings yet" />}
      {q.data?.results.map(row => <p className="surface p-4" key={row.id}>
        Order {row.order_number} · {formatMoney(row.amount)} · {formatDate(row.created_at)}
      </p>)}
      {q.data && <Pagination page={page} onPageChange={setPage} hasPrev={!!q.data.previous} hasNext={!!q.data.next} />}
    </div>
  </div>
}
