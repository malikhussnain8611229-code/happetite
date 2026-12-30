import { useEffect, useId, useRef } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

type Props = {
  open: boolean
  onClose: () => void
  title: string
  children: React.ReactNode
  className?: string
  wide?: boolean
  sheet?: boolean
}

export function Modal({ open, onClose, title, children, className, wide, sheet }: Props) {
  const titleId = useId()
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const onCancel = (e: Event) => { e.preventDefault(); onClose() }
    dialog.addEventListener('cancel', onCancel)
    return () => dialog.removeEventListener('cancel', onCancel)
  }, [onClose])

  if (!open) return null

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={cn("fixed inset-0 z-50 m-0 h-full w-full max-h-none max-w-none bg-transparent p-4 backdrop:bg-[#10152B]/65 backdrop:backdrop-blur-[3px] open:flex open:items-center open:justify-center", sheet && "max-sm:open:items-end max-sm:px-0 max-sm:pb-0")}
      onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
    >
      <div className={cn('surface w-full max-h-[calc(100dvh-2rem)] overscroll-contain overflow-auto p-0 animate-scale-in', wide ? 'max-w-2xl' : 'max-w-lg', sheet && 'max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)]', className)} role="document">
        <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] px-5 py-4 bg-[var(--surface-alt)]">
          <h2 id={titleId} className="font-display text-xl font-semibold text-[var(--text)]">{title}</h2>
          <button onClick={onClose} className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--muted)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] transition-colors" aria-label="Close dialog">
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="px-5 py-5">{children}</div>
      </div>
    </dialog>
  )
}
