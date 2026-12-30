import { useEffect, useId, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function NavigationDrawer({ open, onClose, title, id, children }: {
  open: boolean; onClose: () => void; title: string; id: string; children: ReactNode
}) {
  const label = useId()
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  useEffect(() => {
    if (!open) return
    const element = dialog.current
    if (!element) return
    let timer: ReturnType<typeof setTimeout>
    const restart = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if (element.querySelector('dialog[open]')) restart()
        else onClose()
      }, 15_000)
    }
    restart()
    element.addEventListener('pointermove', restart)
    element.addEventListener('keydown', restart)
    element.addEventListener('focusin', restart)
    element.addEventListener('scroll', restart, true)
    return () => {
      clearTimeout(timer)
      element.removeEventListener('pointermove', restart)
      element.removeEventListener('keydown', restart)
      element.removeEventListener('focusin', restart)
      element.removeEventListener('scroll', restart, true)
    }
  }, [open, onClose])

  return <dialog id={id} ref={dialog} className="design-drawer" aria-labelledby={label}
    onCancel={event => { event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div className="design-drawer-inner">
      <div className="design-drawer-heading">
        <h2 id={label}>{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close navigation"><X size={22} aria-hidden="true" /></button>
      </div>
      {children}
    </div>
  </dialog>
}
