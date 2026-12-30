import { Navigate, Outlet, useLocation, Link, type To } from 'react-router-dom'
import { useAuth } from './auth'
import { Spinner } from '@/components/ui/Spinner'
import { Button } from '@/components/ui/Button'
import type { Role } from '@/types/api'

export function RequireAuth() {
  const { isAuthenticated, isLoading } = useAuth()
  const loc = useLocation()
  if (isLoading) return <div className="container-app py-10"><Spinner label="Checking session..." /></div>
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: loc }} replace />
  return <Outlet />
}

export function RequireRole({ roles, allowPortal }: { roles: Role[]; allowPortal?: boolean }) {
  const { user, isLoading } = useAuth()
  const loc = useLocation()
  if (isLoading) return <div className="container-app py-10"><Spinner label="Checking access..." /></div>
  if (!user) return <Navigate to="/login" state={{ from: loc }} replace />
  if (!roles.includes(user.role)) {
    if (allowPortal) {
      return (
        <div className="container-app py-16">
          <div className="mx-auto max-w-lg surface p-8 text-center">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--secondary)]">Access restricted</p>
            <h1 className="mt-3 font-display text-3xl font-semibold text-[var(--text)]">This area is for {roles.join(' / ')} accounts</h1>
            <p className="mt-3 text-[var(--muted)]">You are signed in as {user.email}. Please sign in with the correct account to continue.</p>
            <div className="mt-6 flex justify-center gap-3">
              <Link to={homeForRole(user.role)} className="no-underline"><Button variant="outline">Go to my dashboard</Button></Link>
              <Link to="/login" className="no-underline"><Button>Switch account</Button></Link>
            </div>
          </div>
        </div>
      )
    }
    return <Navigate to={homeForRole(user.role)} replace />
  }
  return <Outlet />
}

export function GuestOnly() {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()
  if (isLoading) return <div className="container-app py-10"><Spinner label="Loading..." /></div>
  if (isAuthenticated && user) return <Navigate to={redirectAfterLogin(location.state, user.role)} replace />
  return <Outlet />
}

export function redirectAfterLogin(state: { from?: { pathname?: string; search?: string; hash?: string } } | null, role: Role): To {
  const from = state?.from
  const home = homeForRole(role)
  const pathname = from?.pathname
  if (!pathname?.startsWith('/') || pathname.startsWith('//') || pathname.includes('\\')) return home
  const dashboardPath = /^\/(admin|manager|rider)(\/|$)/.test(pathname)
  const canResume = role === 'CUSTOMER' ? !dashboardPath : pathname === home || pathname.startsWith(`${home}/`)
  return canResume ? { pathname, search: from?.search, hash: from?.hash } : home
}

export function homeForRole(role: Role): string {
  switch (role) {
    case 'ADMIN': return '/admin'
    case 'MANAGER': return '/manager'
    case 'RIDER': return '/rider'
    case 'CUSTOMER':
    default: return '/'
  }
}
