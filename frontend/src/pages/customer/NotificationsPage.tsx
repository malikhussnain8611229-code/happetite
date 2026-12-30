import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, Bike, CheckCheck, Megaphone, Package } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { customerApi } from '@/api/endpoints'
import { useAuth } from '@/app/auth'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Pagination } from '@/components/common/Pagination'
import { cn, formatDate, getErrorMessage } from '@/lib/utils'

export function NotificationsPage() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: ['notifications', { page, unreadOnly }],
    queryFn: () => customerApi.notifications({ page, is_read: unreadOnly ? false : undefined }) })
  const countQ = useQuery({ queryKey: ['notifications', 'unread-count'], queryFn: customerApi.unreadNotifications })
  const refresh = () => qc.invalidateQueries({ queryKey: ['notifications'] })
  const markRead = useMutation({ mutationFn: customerApi.markNotificationRead, onSuccess: refresh })
  const markAll = useMutation({
    mutationFn: customerApi.markAllNotificationsRead,
    onSuccess: () => { setPage(1); return refresh() },
  })
  const items = q.data?.results ?? []
  const unread = countQ.data?.count ?? 0
  const error = markRead.error || markAll.error

  return (
    <div className="container-app py-8 sm:py-10">
      <PageHeader title="Notifications" description="Follow delivery updates, rider applications, and announcements from the kitchen."
        action={unread > 0 ? <Button variant="outline" onClick={() => markAll.mutate()} loading={markAll.isPending}><CheckCheck className="h-4 w-4" /> Mark all read</Button> : undefined} />
      <div aria-label="Filter notifications" className="mt-6 inline-flex gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
        {[false, true].map(filter => <button type="button" key={String(filter)} aria-pressed={unreadOnly === filter} onClick={() => { setUnreadOnly(filter); setPage(1) }}
          className={cn('rounded-lg px-3 py-2 text-sm font-semibold', unreadOnly === filter && 'bg-[var(--primary-soft)] text-[var(--primary)]')}>
          {filter ? `Unread (${unread})` : 'All updates'}
        </button>)}
      </div>
      <div className="motion-list mt-6 space-y-3">
        {error && <Alert tone="error">{getErrorMessage(error)}</Alert>}
        {q.isLoading && <Spinner label="Loading notifications..." />}
        {q.isError && <Alert tone="error">Could not load notifications.</Alert>}
        {q.isSuccess && items.length === 0 && <EmptyState icon={Bell} title={unreadOnly ? 'You’re all caught up' : 'No notifications yet'}
          description={unreadOnly ? 'New updates appear here until you read them.' : 'New order and account updates will appear here.'} />}
        {items.map(n => {
          const type = n.notification_type ?? n.type ?? ''
          const Icon = type === 'APPLICATION' ? Bike : type === 'ANNOUNCEMENT' ? Megaphone : type.startsWith('ORDER') ? Package : Bell
          const action = type === 'APPLICATION'
            ? user?.role === 'RIDER' ? { to: '/rider/apply', label: 'View application' }
              : user?.role === 'ADMIN' ? { to: '/admin/rider-applications', label: 'Review applications' }
              : user?.role === 'MANAGER' ? { to: '/manager/rider-hiring', label: 'Manage hiring' } : null
            : type.startsWith('ORDER') && user?.role === 'CUSTOMER' ? { to: '/orders', label: 'View orders' } : null
          return <article key={String(n.id)} className={cn('surface motion-card flex items-start gap-3 p-4 sm:gap-4 sm:p-5', !n.is_read && 'border-l-4 border-l-[var(--primary)]')}>
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]"><Icon size={18} aria-hidden="true" /></span>
            <div className="min-w-0 flex-1">
              <h2 className="font-semibold">{n.title}</h2>
              <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-[var(--muted)]">{n.message}</p>
              <time className="mt-2 block text-xs text-[var(--muted)]" dateTime={n.created_at}>{formatDate(n.created_at)}</time>
              {action && <Link to={action.to} className="mt-2 inline-block text-sm font-semibold text-[var(--primary)] underline underline-offset-4">{action.label}</Link>}
            </div>
            {!n.is_read && <Button variant="ghost" size="sm" onClick={() => markRead.mutate(n.id)} loading={markRead.isPending && markRead.variables === n.id} aria-label={`Mark ${n.title} as read`}>Mark read</Button>}
          </article>
        })}
      </div>
      <Pagination page={page} hasPrev={page > 1} hasNext={!!q.data?.next} onPageChange={setPage} />
    </div>
  )
}
