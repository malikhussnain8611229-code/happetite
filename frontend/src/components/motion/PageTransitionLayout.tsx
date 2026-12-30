import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router-dom'
import { SteamSweep } from './SteamSweep'

const emblem = `${import.meta.env.BASE_URL}happetite-mark.webp`
const reducedMotionQuery = '(prefers-reduced-motion: reduce)'

export function PageTransitionLayout() {
  const { pathname } = useLocation()
  const lastPage = useRef(pathname)
  const [cover, setCover] = useState<string | null>(null)

  useLayoutEffect(() => {
    if (lastPage.current === pathname) return
    const previousPage = lastPage.current
    lastPage.current = pathname
    // Keep the ordering and fulfillment paths immediate.
    const quick = [pathname, previousPage].some(path => /^\/(cart|checkout|orders|rider|manager|admin)(\/|$)/.test(path))
    setCover(quick || window.matchMedia(reducedMotionQuery).matches ? null : pathname)
  }, [pathname])

  useEffect(() => {
    if (!cover) return
    const dismiss = () => setCover(path => path === cover ? null : path)
    const preference = window.matchMedia(reducedMotionQuery)
    const fallback = window.setTimeout(dismiss, 1930)
    preference.addEventListener('change', dismiss)
    window.addEventListener('keydown', dismiss, { once: true })
    return () => {
      window.clearTimeout(fallback)
      preference.removeEventListener('change', dismiss)
      window.removeEventListener('keydown', dismiss)
    }
  }, [cover])

  return (
    <>
      <Outlet />
      <ScrollRestoration />
      {cover && (
        <div key={cover} className="page-transition-cover" aria-hidden="true"
          onPointerDown={() => setCover(null)}
          onAnimationEnd={event => { if (event.target === event.currentTarget) setCover(null) }}>
          <span className="page-transition-emblem">
            <img className="page-transition-pan" src={emblem} alt="" width="128" height="125" />
            <img className="page-transition-steam" src={emblem} alt="" width="128" height="125" />
            <SteamSweep />
          </span>
        </div>
      )}
    </>
  )
}
