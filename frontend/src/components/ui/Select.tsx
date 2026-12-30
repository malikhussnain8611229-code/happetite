import { forwardRef, type SelectHTMLAttributes, useId } from 'react'
import { cn } from '@/lib/utils'

type Props = SelectHTMLAttributes<HTMLSelectElement> & {
  label?: string
  error?: string
  hint?: string
  options?: { value: string; label: string }[]
  placeholder?: string
}

export const Select = forwardRef<HTMLSelectElement, Props>(function Select(
  { label, error, hint, options, placeholder, className, id, children, required, ...props },
  ref,
) {
  const autoId = useId()
  const inputId = id || autoId
  return (
    <div className="block space-y-1.5">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-[var(--text)]">
          {label} {required && <span className="text-[var(--error)]">*</span>}
        </label>
      )}
      <select
        ref={ref}
        id={inputId}
        required={required}
        aria-invalid={!!error}
        className={cn(
          'min-h-[46px] w-full rounded-[10px] border bg-[var(--surface)] px-4 py-3 text-[0.95rem] leading-6 text-[var(--text)]',
          'transition-all duration-150 shadow-[inset_0_1px_2px_rgba(47,42,38,0.03)] hover:border-[var(--primary)]/35',
          'focus:border-[var(--primary)] focus:outline-none focus:ring-4 focus:ring-[rgba(169,79,50,0.10)]',
          error ? 'border-[var(--error)] focus:ring-[rgba(162,59,53,0.10)]' : 'border-[var(--border)]',
          className,
        )}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options ? options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>) : children}
      </select>
      {error && <p className="text-sm text-[var(--error)]" role="alert">{error}</p>}
      {!error && hint && <p className="text-sm text-[var(--muted)]">{hint}</p>}
    </div>
  )
})
