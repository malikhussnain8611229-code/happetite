import { cn } from '@/lib/utils'

type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger'

const tones: Record<Tone, string> = {
  neutral: 'bg-[var(--surface-alt)] text-[var(--muted)] border-[var(--border)]',
  info: 'bg-[var(--secondary-soft)] text-[var(--secondary)] border-[var(--secondary)]/25',
  success: 'bg-[var(--success-soft)] text-[var(--success)] border-[var(--success)]/25',
  warning: 'bg-[var(--warning-soft)] text-[var(--warning)] border-[var(--warning)]/25',
  danger: 'bg-[var(--error-soft)] text-[var(--error)] border-[var(--error)]/25',
}

export function Badge({ children, tone = 'neutral', className }: { children: React.ReactNode; tone?: Tone; className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap', tones[tone], className)}>
      {children}
    </span>
  )
}
