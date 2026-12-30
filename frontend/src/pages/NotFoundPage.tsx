import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'

export function NotFoundPage() {
  return (
    <div className="container-app py-16">
      <div className="mx-auto max-w-md text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--secondary)]">Page not found</p>
        <h1 className="mt-3 font-display text-5xl font-semibold text-[var(--text)]">This page isn’t on the menu</h1>
        <p className="mt-4 text-[var(--muted)]">The page you’re looking for doesn’t exist or has moved.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/" className="no-underline"><Button>Go home</Button></Link>
          <Link to="/menu" className="no-underline"><Button variant="outline">Browse menu</Button></Link>
        </div>
      </div>
    </div>
  )
}
