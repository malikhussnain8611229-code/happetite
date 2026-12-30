import { Link } from 'react-router-dom'
import { Button } from '@/components/ui/Button'
import { Clock } from 'lucide-react'

export function SessionExpiredPage() {
  return (
    <div className="container-app py-16">
      <div className="mx-auto max-w-md text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--highlight)] text-[var(--primary)]">
          <Clock className="h-7 w-7" />
        </div>
        <h1 className="font-display text-4xl font-semibold text-[var(--text)]">Session expired</h1>
        <p className="mt-3 text-[var(--muted)]">For your security, please sign in again to continue.</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/login" className="no-underline"><Button>Sign in</Button></Link>
          <Link to="/" className="no-underline"><Button variant="outline">Go home</Button></Link>
        </div>
      </div>
    </div>
  )
}
