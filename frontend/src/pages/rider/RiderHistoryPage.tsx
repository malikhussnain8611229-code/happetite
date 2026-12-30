import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import type { Assignment } from '@/types/api'
import { getErrorMessage } from '@/lib/utils'
import { riderApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { OrderStatusPill } from '@/components/ui/StatusPill'
import { formatMoney, formatDate } from '@/lib/utils'
import { Clock } from 'lucide-react'

export function RiderHistoryPage() {
  const [target, setTarget] = useState<Assignment | null>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['rider-history', page], queryFn: () => riderApi.history({ page }) })
  const collect = useMutation({
    mutationFn: ({ id, amount, note }: { id: number; amount: string; note?: string }) => riderApi.collect(id, amount, note),
    onSuccess: () => { setTarget(null); void q.refetch() },
  })
  const items = q.data?.results || []
  return (
    <div>
      <PageHeader title="Delivery history" description="Completed and past deliveries." />
      <div className="mt-6">
        {q.isLoading && <Spinner label="Loading history..." />}
        {q.isError && <Alert tone="error">Could not load delivery history.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={Clock} title="No delivery history" description="Completed deliveries will appear here." />}
        <div className="space-y-3">
          {items.map((a) => (
            <div key={String(a.id)} className="surface p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-[var(--text)]">Order {a.order_number}</p>
                  <OrderStatusPill status={a.status} />
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">{formatDate(a.created_at)}{a.delivery_address_text ? ` · ${a.delivery_address_text}` : ''}</p>
              </div>
              {a.status === 'DELIVERED' && a.payment_status === 'PENDING' && a.payment_id != null && <Button variant="outline" loading={collect.isPending} onClick={() => {
                collect.reset(); setAmount(String(a.total ?? '')); setNote(''); setTarget(a)
              }}>Record cash collected</Button>}
              {a.total != null && <p className="font-semibold text-[var(--text)]">{formatMoney(a.total as any)}</p>}
            </div>
          ))}
        </div>
        <Pagination page={page} hasPrev={!!q.data?.previous || page > 1} hasNext={!!q.data?.next} onPageChange={setPage} />
      </div>
      <Modal open={!!target} onClose={() => setTarget(null)} title="Record cash collected">
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault()
          if (target?.payment_id != null) collect.mutate({ id: target.payment_id, amount, note })
        }}>
          <Input label="Cash received" type="number" min="0" step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} />
          <Textarea label="Note (required for a different amount)" value={note} onChange={event => setNote(event.target.value)} />
          {collect.isError && <Alert tone="error">{getErrorMessage(collect.error)}</Alert>}
          <Button type="submit" loading={collect.isPending} disabled={!amount || (Number(amount) !== Number(target?.total) && !note.trim())}>Save collection</Button>
        </form>
      </Modal>
    </div>
  )
}
