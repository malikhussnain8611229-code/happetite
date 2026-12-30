import { useAuth } from '@/app/auth'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { managerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Textarea'
import { Select } from '@/components/ui/Select'
import { Modal } from '@/components/ui/Modal'
import { OrderStatusPill, PaymentStatusPill } from '@/components/ui/StatusPill'
import { Pagination } from '@/components/common/Pagination'
import { formatMoney, formatDate, getErrorMessage } from '@/lib/utils'
import { MANAGER_TRANSITIONS } from '@/lib/constants'
import type { Order, OrderStatus } from '@/types/api'
import { ShoppingBag } from 'lucide-react'

export function ManageOrdersPage() {
  const { hasPermission } = useAuth()
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState('')
  const [selected, setSelected] = useState<Order | null>(null)
  const [assignOrder, setAssignOrder] = useState<Order | null>(null)
  const [closing, setClosing] = useState<{ orderNumber: string; status: string } | null>(null)
  const [closingReason, setClosingReason] = useState('')
  const [riderId, setRiderId] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const q = useQuery({ queryKey: ['manage-orders', { page, statusFilter }], queryFn: () => managerApi.orders({ page, status: statusFilter || undefined }), refetchInterval: 12000 })
  const details = useQuery({ queryKey: ['staff-order', selected?.order_number], queryFn: () => managerApi.order(selected!.order_number), enabled: !!selected })
  const detail = details.data
  const ridersQ = useQuery({ queryKey: ['manage-riders'], queryFn: () => managerApi.riders(), retry: false, enabled: hasPermission('assign_riders') })
  const orders = q.data?.results || []
  const riders = (ridersQ.data as any)?.results || (Array.isArray(ridersQ.data) ? ridersQ.data : [])

  const updateStatus = useMutation({
    mutationFn: ({ orderNumber, status, reason }: { orderNumber: string; status: string; reason?: string }) => managerApi.updateOrderStatus(orderNumber, { status, reason }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manage-orders'] }); qc.invalidateQueries({ queryKey: ['staff-order'] }); setClosing(null); setMsg({ tone: 'success', text: 'Order status updated.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const assign = useMutation({
    mutationFn: () => managerApi.assignRider(assignOrder!.order_number, { rider_id: riderId }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manage-orders'] }); setAssignOrder(null); setRiderId(''); setMsg({ tone: 'success', text: 'Rider assigned.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const nextActions = (status: OrderStatus) => MANAGER_TRANSITIONS[status] || []

  return (
    <div>
      <PageHeader title="Orders" description="Manage incoming orders and fulfillment." action={
        <div className="w-48">
          <Button variant="ghost" size="sm" onClick={() => { setStatusFilter('PENDING'); setPage(1) }}>Show new orders</Button>
          <Select label="Filter status" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}>
            <option value="">All statuses</option>
            {['PENDING','CONFIRMED','PREPARING','READY_FOR_PICKUP','RIDER_ASSIGNED','PICKED_UP','ON_THE_WAY','DELIVERED','DELIVERY_FAILED','CUSTOMER_UNAVAILABLE','CUSTOMER_REFUSED','RETURNING_TO_RESTAURANT','RETURNED_TO_RESTAURANT','REJECTED','CANCELLED_BY_RESTAURANT','CANCELLED_BY_ADMIN','CANCELLED_BY_CUSTOMER'].map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
          </Select>
        </div>
      } />
      <div className="mt-6 space-y-4">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        {q.isLoading && <Spinner label="Loading orders..." />}
        {q.isError && <Alert tone="error">Could not load orders.</Alert>}
        {!q.isLoading && !q.isError && orders.length === 0 && <EmptyState icon={ShoppingBag} title="No orders found" description="Orders will appear here when customers place them." />}
        {orders.map((o: any) => (
          <div key={o.order_number} className="surface p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-display text-lg font-semibold text-[var(--text)]">{o.order_number}</p>
                  <OrderStatusPill status={o.status} />
                  {o.payment_status && <PaymentStatusPill status={o.payment_status} />}
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">{formatDate(o.created_at)}{o.customer_name ? ` · ${o.customer_name}` : ''}{o.customer_phone ? ` · ${o.customer_phone}` : ''}</p>
                <p className="mt-1 text-sm text-[var(--muted)]">{formatMoney(o.total as any)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setSelected(o)}>Details</Button>
                {o.status === 'READY_FOR_PICKUP' && hasPermission('assign_riders') && (
                  <Button variant="secondary" size="sm" onClick={() => { assign.reset(); setAssignOrder(o); setRiderId(''); void ridersQ.refetch() }}>Assign rider</Button>
                )}
                {nextActions(o.status).map((s) => (
                  <Button key={s} size="sm" variant={s.includes('CANCEL') || s === 'REJECTED' ? 'danger' : 'outline'} loading={updateStatus.isPending} onClick={() => {
                    const needsReason = s.includes('CANCEL') || s === 'REJECTED'
                    if (needsReason) {
                      updateStatus.reset()
                      setClosingReason('')
                      setClosing({ orderNumber: o.order_number, status: s })
                    } else {
                      updateStatus.mutate({ orderNumber: o.order_number, status: s })
                    }
                  }}>
                    {s.replace(/_/g, ' ')}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        ))}
        <Pagination page={page} hasPrev={!!q.data?.previous || page > 1} hasNext={!!(q.data as any)?.next} onPageChange={setPage} />
      </div>

      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected ? `Order ${selected.order_number}` : 'Order'} wide>
        {details.isLoading && <Spinner label="Loading order details..." />}
        {details.isError && <Alert tone="error">{getErrorMessage(details.error)}</Alert>}
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2"><OrderStatusPill status={detail.status} />{detail.payment_status && <PaymentStatusPill status={detail.payment_status} />}</div>
            <div className="text-sm text-[var(--muted)] space-y-1">
              <p>Placed: {formatDate(detail.created_at)}</p>
              {detail.customer_name && <p>Customer: <span className="text-[var(--text)]">{detail.customer_name}</span></p>}
              {detail.delivery_address_text && <p>Address: <span className="text-[var(--text)]">{detail.delivery_address_text}</span></p>}
            </div>
            <div className="border border-[var(--border)] rounded-[10px] overflow-hidden">
              <table className="min-w-full text-sm">
                <thead className="bg-[var(--surface-alt)]"><tr><th className="px-3 py-2 text-left font-medium text-[var(--muted)]">Item</th><th className="px-3 py-2 text-left font-medium text-[var(--muted)]">Qty</th><th className="px-3 py-2 text-right font-medium text-[var(--muted)]">Total</th></tr></thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {detail.items?.map((it, i) => (
                    <tr key={i}><td className="px-3 py-2">{it.product_name}</td><td className="px-3 py-2">{it.quantity}</td><td className="px-3 py-2 text-right">{formatMoney(it.line_total as any)}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="text-sm space-y-1 text-right">
              <p className="text-[var(--muted)]">Subtotal: <span className="text-[var(--text)]">{formatMoney(detail.subtotal as any)}</span></p>
              <p className="text-[var(--muted)]">Delivery: <span className="text-[var(--text)]">{formatMoney(detail.delivery_fee as any)}</span></p>
              <p className="font-semibold text-[var(--text)]">Total: {formatMoney(detail.total as any)}</p>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!closing} onClose={() => { if (!updateStatus.isPending) setClosing(null) }}
        title={closing?.status === 'REJECTED' ? 'Reject this order' : 'Cancel this order'}>
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault()
          if (closing && closingReason.trim()) updateStatus.mutate({ ...closing, reason: closingReason.trim() })
        }}>
          {updateStatus.isError && <Alert tone="error">{getErrorMessage(updateStatus.error)}</Alert>}
          <Textarea label="Reason" value={closingReason} onChange={event => setClosingReason(event.target.value)} maxLength={300} required />
          <div className="flex justify-end gap-3">
            <Button variant="outline" disabled={updateStatus.isPending} onClick={() => setClosing(null)}>Keep order</Button>
            <Button type="submit" variant="danger" loading={updateStatus.isPending} disabled={!closingReason.trim()}>Confirm decision</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!assignOrder} onClose={() => setAssignOrder(null)} title="Assign rider">
        <div className="space-y-4">
          <p className="text-sm text-[var(--muted)]">Select a rider for order {assignOrder?.order_number}.</p>
          <Select label="Rider" value={riderId} onChange={(e) => setRiderId(e.target.value)}>
            <option value="">Select a rider</option>
            {riders.map((r: any) => <option key={String((r as any).id)} value={String((r as any).id)}>{r.name || [r.first_name, r.last_name].filter(Boolean).join(' ') || r.email || `Rider ${r.id}`}</option>)}
          </Select>
          {assign.isError && <Alert tone="error">{getErrorMessage(assign.error)}</Alert>}
          {ridersQ.isError && <Alert tone="error">Could not load available riders. <Button variant="ghost" size="sm" onClick={() => void ridersQ.refetch()}>Retry</Button></Alert>}
          {riders.length === 0 && !ridersQ.isLoading && !ridersQ.isError && <Alert tone="warning">No riders available from the backend.</Alert>}
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setAssignOrder(null)}>Cancel</Button>
            <Button onClick={() => assign.mutate()} loading={assign.isPending} disabled={!riderId}>Assign</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
