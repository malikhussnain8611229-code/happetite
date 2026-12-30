import { forwardRef, type InputHTMLAttributes, type ReactNode, useId } from 'react'
import { cn } from '@/lib/utils'

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  error?: string
  hint?: string
  rightSlot?: ReactNode
  containerClassName?: string
}

export const Input = forwardRef<HTMLInputElement, Props>(function Input(
  { label, error, hint, rightSlot, className, containerClassName, id, required, ...props },
  ref,
) {
  const autoId = useId()
  const inputId = id || autoId
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
  return (
    <div className={cn('block space-y-1.5', containerClassName)}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-[var(--text)]">
          {label} {required && <span aria-hidden="true" className="text-[var(--error)]">*</span>}
        </label>
      )}
      <div className="relative">
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={!!error}
          aria-describedby={describedBy}
          className={cn(
            'min-h-[46px] w-full rounded-[10px] border bg-[var(--surface)] px-4 py-3 text-[0.95rem] leading-6 text-[var(--text)] placeholder:text-[var(--muted)]',
            'transition-all duration-150 shadow-[inset_0_1px_2px_rgba(47,42,38,0.03)]',
            'hover:border-[var(--primary)]/35',
            'focus:border-[var(--primary)] focus:outline-none focus:ring-4 focus:ring-[var(--ring)]/20',
            error ? 'border-[var(--error)] focus:ring-[var(--error)]/20' : 'border-[var(--border)]',
            rightSlot && 'pr-11',
            className,
          )}
          {...props}
        />
        {rightSlot && <div className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--muted)]">{rightSlot}</div>}
      </div>
      {error && <p id={`${inputId}-error`} className="text-sm text-[var(--error)]" role="alert">{error}</p>}
      {!error && hint && <p id={`${inputId}-hint`} className="text-sm text-[var(--muted)]">{hint}</p>}
    </div>
  )
})
