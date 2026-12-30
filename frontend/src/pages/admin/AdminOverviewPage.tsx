import { useQuery } from '@tanstack/react-query'
import { managerApi, adminApi, customerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Link } from 'react-router-dom'

export function AdminOverviewPage() {
  const ordersQ = useQuery({ queryKey: ['manage-orders', { page: 1 }], queryFn: () => managerApi.orders({ page: 1 }), retry: false })
  const usersQ = useQuery({ queryKey: ['admin-users', { page: 1 }], queryFn: () => adminApi.users({ page: 1 }), retry: false })
  const ridersQ = useQuery({ queryKey: ['admin-rider-apps', { page: 1 }], queryFn: () => adminApi.riderApplications({ page: 1 }), retry: false })
  const paymentsQ = useQuery({ queryKey: ['manage-payments', 1], queryFn: () => customerApi.payments({ page: 1 }), retry: false })

  const orders = ordersQ.data?.results || []
  const pendingRiders = (ridersQ.data?.results || []).filter((r: any) => r.status === 'PENDING').length

  return (
    <div>
      <PageHeader title="Admin overview" description="System snapshot across operations." />
      <div className="design-metrics mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="surface p-5"><p className="text-sm text-[var(--muted)]">Orders (page 1)</p><p className="mt-2 font-display text-3xl font-semibold text-[var(--text)]">{ordersQ.isLoading ? '—' : orders.length}</p></div>
        <div className="surface p-5"><p className="text-sm text-[var(--muted)]">Users (page 1)</p><p className="mt-2 font-display text-3xl font-semibold text-[var(--text)]">{usersQ.isLoading ? '—' : (usersQ.data?.count ?? usersQ.data?.results?.length ?? '—')}</p></div>
        <div className="surface p-5"><p className="text-sm text-[var(--muted)]">Pending rider applications</p><p className="mt-2 font-display text-3xl font-semibold text-[var(--text)]">{ridersQ.isLoading ? '—' : pendingRiders}</p></div>
        <div className="surface p-5"><p className="text-sm text-[var(--muted)]">Payments (page 1)</p><p className="mt-2 font-display text-3xl font-semibold text-[var(--text)]">{paymentsQ.isLoading ? '—' : (paymentsQ.data?.results?.length ?? '—')}</p></div>
      </div>
      <div className="design-operations mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {[
          { to: '/admin/orders', label: 'Manage orders', desc: 'View and control all orders.' },
          { to: '/admin/rider-applications', label: 'Rider applications', desc: 'Review and approve riders.' },
          { to: '/admin/users', label: 'Customers', desc: 'Manage customer accounts.' },
          { to: '/admin/managers', label: 'Managers', desc: 'Create and manage managers.' },
          { to: '/admin/restaurant', label: 'Restaurant settings', desc: 'Update restaurant details.' },
          { to: '/admin/audit-logs', label: 'Audit logs', desc: 'Review system activity.' },
        ].map((c) => (
          <Link key={c.to} to={c.to} className="surface block p-5 no-underline hover:border-[var(--primary)]/30 transition-colors">
            <p className="font-display text-lg font-semibold text-[var(--text)]">{c.label}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">{c.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
