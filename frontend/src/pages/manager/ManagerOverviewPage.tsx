import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ShoppingCart, DollarSign, Clock, AlertTriangle, Package, UtensilsCrossed, Bike, MessageSquareWarning, Megaphone, BarChart3 } from 'lucide-react'
import { managerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/Card'
import { PageSkeleton } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { formatMoney } from '@/lib/utils'
import { Button } from '@/components/ui/Button'

export function ManagerOverviewPage() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['manager', 'reports', 'overview'],
    queryFn: managerApi.reportOverview,
    retry: false,
  })
  const d = (data || {}) as Record<string, any>

  const cards = [
    { label: "Today's orders", value: d.todays_orders ?? d.orders_today, icon: ShoppingCart, to: '/manager/orders' },
    { label: "Today's revenue", value: d.todays_revenue != null ? formatMoney(d.todays_revenue) : d.revenue_today != null ? formatMoney(d.revenue_today) : undefined, icon: DollarSign, to: '/manager/payments' },
    { label: 'Pending orders', value: d.pending_orders, icon: Clock, to: '/manager/orders' },
    { label: 'Low stock', value: d.low_stock_count ?? d.low_stock_items, icon: AlertTriangle, to: '/manager/stock' },
    { label: 'Open complaints', value: d.open_complaints, icon: MessageSquareWarning, to: '/manager/complaints' },
    { label: 'Active deliveries', value: d.active_deliveries, icon: Bike, to: '/manager/deliveries' },
  ]

  const controls = [
    { title: 'Orders', desc: 'Accept, prepare, and update order statuses.', to: '/manager/orders', icon: ShoppingCart },
    { title: 'Products', desc: 'Add and update menu items, prices, and availability.', to: '/manager/products', icon: UtensilsCrossed },
    { title: 'Categories', desc: 'Organize the menu into clear categories.', to: '/manager/categories', icon: Package },
    { title: 'Stock', desc: 'Track inventory and low-stock items.', to: '/manager/stock', icon: AlertTriangle },
    { title: 'Deliveries', desc: 'Assign riders and monitor delivery progress.', to: '/manager/deliveries', icon: Bike },
    { title: 'Payments', desc: 'Verify COD and review payment records.', to: '/manager/payments', icon: DollarSign },
    { title: 'Complaints', desc: 'Respond to customer issues and feedback.', to: '/manager/complaints', icon: MessageSquareWarning },
    { title: 'Announcements', desc: 'Publish updates for customers.', to: '/manager/announcements', icon: Megaphone },
    { title: 'Reports', desc: 'Review sales and performance reports.', to: '/manager/reports', icon: BarChart3 },
  ]

  return (
    <div>
      <PageHeader title="Manager dashboard" description="Control the whole restaurant: orders, menu, stock, deliveries, payments, and customers." />
      {isLoading && <PageSkeleton lines={4} />}
      {isError && <Alert tone="warning" title="Overview unavailable">{(error as any)?.message || 'Could not load reports. The backend may be unavailable or the reports endpoint may differ.'}</Alert>}
      <div className="design-metrics grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => {
          const Icon = c.icon
          return (
            <Link key={c.label} to={c.to} className="no-underline">
              <Card className="h-full transition-all hover:-translate-y-0.5 hover:shadow-lg">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-[var(--muted)]">{c.label}</p>
                    <p className="mt-2 text-2xl font-semibold text-[var(--text)]">{c.value ?? '—'}</p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[var(--primary-soft)] text-[var(--primary)]">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </Card>
            </Link>
          )
        })}
      </div>

      <div className="mt-10">
        <div className="mb-5">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--secondary)]">Restaurant controls</p>
          <h2 className="mt-2 font-display text-2xl font-semibold text-[var(--text)]">Manage everything from one place</h2>
        </div>
        <div className="design-operations grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {controls.map((c) => {
            const Icon = c.icon
            return (
              <div key={c.title} className="surface p-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[var(--surface-alt)] text-[var(--primary)]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-xl font-semibold text-[var(--text)]">{c.title}</h3>
                    <p className="mt-1 text-sm text-[var(--muted)]">{c.desc}</p>
                    <div className="mt-4"><Link to={c.to} className="no-underline"><Button variant="outline" size="sm">Open</Button></Link></div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
