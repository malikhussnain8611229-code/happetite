import { useCallback, useEffect, useRef, type ReactNode } from 'react'

export function ScrollReveal({ children, className, as = 'div' }: {
  children: ReactNode
  className?: string
  as?: 'div' | 'ol'
}) {
  const container = useRef<HTMLElement | null>(null)
  const Element = as
  const attach = useCallback((node: HTMLElement | null) => { container.current = node }, [])

  useEffect(() => {
    const element = container.current
    if (!element || !('IntersectionObserver' in window)) return
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    let clearObservers: (() => void) | undefined

    function updateMotion() {
      clearObservers?.()
      clearObservers = undefined
      if (preference.matches || !element) return

      const intersection = new IntersectionObserver(entries => {
        let sequence = 0
        for (const entry of entries) {
          const item = entry.target as HTMLElement
          if (entry.intersectionRatio >= .14 && item.dataset.scrollPhase !== 'in') {
            item.style.setProperty('--reveal-delay', `${Math.min(sequence++, 3) * 45}ms`)
            item.dataset.scrollPhase = 'in'
          } else if (!entry.isIntersecting) {
            item.dataset.scrollPhase = 'out'
          }
        }
      }, { threshold: [0, .14] })

      const watch = (item: Node) => { if (item instanceof HTMLElement) intersection.observe(item) }
      const childrenChanged = new MutationObserver(records => {
        for (const record of records) {
          record.removedNodes.forEach(item => { if (item instanceof HTMLElement) intersection.unobserve(item) })
          record.addedNodes.forEach(watch)
        }
      })
      Array.from(element.children).forEach(watch)
      childrenChanged.observe(element, { childList: true })
      clearObservers = () => {
        childrenChanged.disconnect()
        intersection.disconnect()
        for (const item of element.children) {
          if (item instanceof HTMLElement) {
            delete item.dataset.scrollPhase
            item.style.removeProperty('--reveal-delay')
          }
        }
      }
    }

    updateMotion()
    preference.addEventListener('change', updateMotion)
    return () => {
      clearObservers?.()
      preference.removeEventListener('change', updateMotion)
    }
  }, [])

  return <Element ref={attach} className={`scroll-reveal ${className ?? ''}`}>{children}</Element>
}
