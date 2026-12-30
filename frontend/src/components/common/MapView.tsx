import { lazy, Suspense, type ComponentProps } from 'react'
import type { LeafletMap } from './LeafletMap'
import { cn } from '@/lib/utils'

const Map = lazy(() => import('./LeafletMap').then(module => ({ default: module.LeafletMap })))

export function MapView(props: ComponentProps<typeof LeafletMap>) {
  return (
    <Suspense fallback={
      <div role="status" className={cn('grid h-full min-h-60 place-items-center bg-[var(--surface-alt)] text-sm text-[var(--muted)]', props.className)}>
        Loading map…
      </div>
    }>
      <Map {...props} />
    </Suspense>
  )
}
