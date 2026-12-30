import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell } from 'lucide-react'
import { Link } from 'react-router-dom'
import { customerApi } from '@/api/endpoints'
import { useWebSocket } from '@/hooks/useWebSocket'
import { config } from '@/lib/config'
import { cn } from '@/lib/utils'

export function NotificationLink({ className }: { className?: string }) {
  const qc = useQueryClient()
  const count = useQuery({ queryKey: ['notifications', 'unread-count'], queryFn: customerApi.unreadNotifications,
    retry: false, refetchInterval: 60_000 }).data?.count ?? 0
  useWebSocket(`${config.wsBaseUrl}/ws/notifications/`, {
    enabled: !config.demoMode,
    onMessage: () => void qc.invalidateQueries({ queryKey: ['notifications'] }),
  })

  return <Link to="/notifications"
    className={cn('notification-link relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] no-underline hover:bg-[var(--surface-alt)] hover:text-[var(--text)]', className)}
    aria-label={count ? `Notifications, ${count} unread` : 'Notifications'}>
    <Bell className="h-5 w-5" aria-hidden="true" />
    {count > 0 && <span className="notification-count" aria-hidden="true">{count > 99 ? '99+' : count}</span>}
  </Link>
}
