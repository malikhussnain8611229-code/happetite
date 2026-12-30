import { ReorderButton } from '@/components/customer/ReorderButton'
import { useLanguage } from '@/app/language'
import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { customerApi } from '@/api/endpoints'
import { Pagination } from '@/components/common/Pagination'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { OrderStatusPill, PaymentStatusPill } from '@/components/ui/StatusPill'
import { formatMoney, formatDate } from '@/lib/utils'
import { ShoppingBag, ArrowRight, Package } from 'lucide-react'
import { Button } from '@/components/ui/Button'

export function OrdersPage() {
  const { t } = useLanguage()
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['orders', { page }], queryFn: () => customerApi.orders({ page }) })
  const orders = q.data?.results || []

  return (
    <div className="dish-page">
      <div className="container-app py-8 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="section-kicker">My orders</span>
            <h1 className="mt-3 font-display text-4xl font-bold text-[var(--text)]">{t('Your orders', 'آپ کے آرڈرز')}</h1>
            <p className="mt-2 text-[var(--muted)]">Track current orders and review your delicious history.</p>
          </div>
          <Link to="/menu" className="no-underline"><Button variant="outline">Order something new <ArrowRight className="h-4 w-4" /></Button></Link>
        </div>

        <div className="mt-8">
          {q.isLoading && <Spinner label="Loading orders..." />}
          {q.isError && <Alert tone="error">Could not load orders.</Alert>}
          {!q.isLoading && !q.isError && orders.length === 0 && (
            <EmptyState icon={ShoppingBag} title="No orders yet" description="When you place an order, it will appear here." action={<Link to="/menu" className="no-underline"><Button variant="primary">Browse menu</Button></Link>} />
          )}
          {orders.length > 0 && (
            <div className="space-y-4">
              {orders.map((o) => (
                <article key={o.order_number} className="group surface block p-5 sm:p-6">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex gap-4">
                      <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--secondary)]">
                        <Package className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-display text-xl font-semibold text-[var(--text)] group-hover:text-[var(--primary)] transition-colors">Order {o.order_number}</p>
                          <OrderStatusPill status={o.status} />
                          {o.payment_status && <PaymentStatusPill status={o.payment_status} />}
                        </div>
                        <p className="mt-1.5 text-sm text-[var(--muted)]">{formatDate(o.created_at)}</p>
                        <p className="mt-2 text-sm text-[var(--muted)]">
                          {o.items?.length ? `${o.items.length} item${o.items.length === 1 ? '' : 's'}` : 'View order details'}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between sm:flex-col sm:items-end sm:justify-start gap-2">
                      <p className="font-display text-2xl font-bold text-[var(--primary)]">{formatMoney(o.total as any)}</p>
                      <Link to={`/orders/${encodeURIComponent(o.order_number)}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[var(--secondary)] group-hover:text-[var(--accent)] transition-colors">
                        {t('Track order', 'آرڈر کی صورتحال')} <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </Link>
                    </div>
                  </div>
                  {o.status === 'DELIVERED' && <div className="mt-3 border-t border-[var(--border)] pt-3"><ReorderButton number={o.order_number} /></div>}
                </article>
              ))}
              <Pagination page={page} hasPrev={!!q.data?.previous || page > 1} hasNext={!!q.data?.next} onPageChange={setPage} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
