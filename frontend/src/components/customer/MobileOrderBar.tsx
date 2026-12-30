import type { ReactNode } from 'react'

export const mobileOrderBarSpacing = 'max-lg:pb-[calc(5.5rem+env(safe-area-inset-bottom))]'

export function MobileOrderBar({ children, aboveTabs = false }: { children: ReactNode; aboveTabs?: boolean }) {
  return (
    <div data-above-tabs={aboveTabs} className="mobile-order-bar fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border)] bg-[var(--surface)] pt-2.5 pb-[calc(.625rem+env(safe-area-inset-bottom))] shadow-[0_-8px_28px_-20px_rgba(0,0,0,.45)] lg:hidden">
      <div className="container-app flex items-center justify-between gap-3">
        {children}
      </div>
    </div>
  )
}
