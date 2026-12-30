import { forwardRef, type ButtonHTMLAttributes } from 'react'
import { cn } from '@/lib/utils'
import { Loader2 } from 'lucide-react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  block?: boolean
}

const variants = {
  primary: 'bg-[var(--action)] text-[var(--primary-fg)] hover:brightness-95 hover:shadow-md active:scale-[0.97] active:brightness-90',
  secondary: 'bg-[var(--secondary-soft)] text-[var(--secondary)] hover:brightness-[0.98] hover:shadow-sm active:scale-[0.97]',
  outline: 'border border-[var(--border)] bg-transparent text-[var(--text)] hover:bg-[var(--surface-alt)] hover:border-[var(--primary)]/30 active:scale-[0.97]',
  ghost: 'bg-transparent text-[var(--text)] hover:bg-[var(--surface-alt)] active:scale-[0.97]',
  danger: 'bg-[var(--error-soft)] text-[var(--error)] border border-[var(--error)]/25 hover:brightness-95 active:scale-[0.97]',
}

const sizes = {
  sm: 'min-h-9 px-3.5 text-sm gap-1.5',
  md: 'min-h-11 px-5 text-[0.95rem] gap-2',
  lg: 'min-h-12 px-6 text-base gap-2',
}

export const Button = forwardRef<HTMLButtonElement, Props>(function Button(
  { className, variant = 'primary', size = 'md', loading, block, disabled, children, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex items-center justify-center rounded-[var(--radius-btn)] font-medium transition-all duration-150 select-none',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]',
        'disabled:opacity-55 disabled:pointer-events-none',
        variants[variant],
        sizes[size],
        block && 'w-full',
        className,
      )}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
})
