import type { LucideIcon } from 'lucide-react'
import { PackageOpen } from 'lucide-react'
import { cn } from '@/lib/utils'

export function EmptyState({
  icon: Icon = PackageOpen,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon
  title: string
  description?: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-[20px] border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-14 text-center', className)}>
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--secondary)] shadow-sm">
        <Icon className="h-7 w-7" aria-hidden="true" />
      </div>
      <h3 className="font-display text-xl font-semibold text-[var(--text)]">{title}</h3>
      {description && <p className="mt-2 max-w-md text-[0.95rem] text-[var(--muted)]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
