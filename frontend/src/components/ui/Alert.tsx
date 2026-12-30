import { AlertCircle, CheckCircle2, Info, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tone = 'error' | 'success' | 'info' | 'warning'

const config: Record<Tone, { icon: typeof Info; cls: string }> = {
  error: { icon: AlertCircle, cls: 'bg-[var(--error-soft)] text-[var(--error)] border-[var(--error)]/25' },
  success: { icon: CheckCircle2, cls: 'bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/25' },
  info: { icon: Info, cls: 'bg-[var(--secondary-soft)] text-[var(--secondary)] border-[var(--secondary)]/25' },
  warning: { icon: TriangleAlert, cls: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/25' },
}

export function Alert({ tone = 'info', title, children, className }: { tone?: Tone; title?: string; children?: React.ReactNode; className?: string }) {
  const { icon: Icon, cls } = config[tone]
  return (
    <div className={cn('flex gap-3 rounded-[12px] border px-4 py-3.5 text-sm', cls, className)} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cn(title && 'mt-0.5', 'leading-relaxed')}>{children}</div>}
      </div>
    </div>
  )
}
