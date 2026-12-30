import { NavLink, Outlet, Link, useLocation, useSearchParams } from 'react-router-dom'
import { useCallback, useState, type ReactNode } from 'react'
import { Menu, X, LogOut, LayoutDashboard, Package, ShoppingCart, Users, Bike, BarChart3, MessageSquareWarning, Settings, Store, Tags, Boxes, Truck, CreditCard, Megaphone, ClipboardList, Star, Wallet, ScrollText, MapPin } from 'lucide-react'
import { designAttributes, useAppearance } from '@/design/appearance'
import { NavigationDrawer } from '@/design/NavigationDrawer'
import { Brand } from './Brand'
import { Footer } from './Footer'
import { NotificationLink } from './NotificationLink'
import { useTheme } from '@/app/theme'
import { useAuth } from '@/app/auth'
import { cn } from '@/lib/utils'

export type NavItem = { to: string; label: string; icon: ReactNode; end?: boolean }

const iconCls = 'h-5 w-5 shrink-0'

export const managerNavItems: NavItem[] = [
  { to: '/manager', label: 'Overview', icon: <LayoutDashboard className={iconCls} />, end: true },
  { to: '/manager/appearance', label: 'Appearance', icon: <Settings className={iconCls} /> },
  { to: '/manager/actions', label: 'More actions', icon: <ClipboardList className={iconCls} /> },
  { to: '/manager/orders', label: 'Orders', icon: <ShoppingCart className={iconCls} /> },
  { to: '/manager/products', label: 'Products', icon: <Package className={iconCls} /> },
  { to: '/manager/categories', label: 'Categories', icon: <Tags className={iconCls} /> },
  { to: '/manager/stock', label: 'Stock', icon: <Boxes className={iconCls} /> },
  { to: '/manager/rider-hiring', label: 'Rider hiring', icon: <Bike className={iconCls} /> },
  { to: '/manager/deliveries', label: 'Deliveries', icon: <Truck className={iconCls} /> },
  { to: '/manager/failed-deliveries', label: 'Failed deliveries', icon: <MapPin className={iconCls} /> },
  { to: '/manager/payments', label: 'Payments', icon: <CreditCard className={iconCls} /> },
  { to: '/manager/complaints', label: 'Complaints', icon: <MessageSquareWarning className={iconCls} /> },
  { to: '/manager/announcements', label: 'Announcements', icon: <Megaphone className={iconCls} /> },
  { to: '/manager/reports', label: 'Reports', icon: <BarChart3 className={iconCls} /> },
]

export const adminNavItems: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: <LayoutDashboard className={iconCls} />, end: true },
  { to: '/admin/appearance', label: 'Appearance', icon: <Settings className={iconCls} /> },
  { to: '/admin/actions', label: 'More actions', icon: <ClipboardList className={iconCls} /> },
  { to: '/admin/orders', label: 'Orders', icon: <ShoppingCart className={iconCls} /> },
  { to: '/admin/products', label: 'Products', icon: <Package className={iconCls} /> },
  { to: '/admin/categories', label: 'Categories', icon: <Tags className={iconCls} /> },
  { to: '/admin/stock', label: 'Stock', icon: <Boxes className={iconCls} /> },
  { to: '/admin/deliveries', label: 'Deliveries', icon: <Truck className={iconCls} /> },
  { to: '/admin/failed-deliveries', label: 'Failed deliveries', icon: <MapPin className={iconCls} /> },
  { to: '/admin/payments', label: 'Payments', icon: <CreditCard className={iconCls} /> },
  { to: '/admin/complaints', label: 'Complaints', icon: <MessageSquareWarning className={iconCls} /> },
  { to: '/admin/announcements', label: 'Announcements', icon: <Megaphone className={iconCls} /> },
  { to: '/admin/reports', label: 'Reports', icon: <BarChart3 className={iconCls} /> },
  { to: '/admin/users', label: 'Users', icon: <Users className={iconCls} /> },
  { to: '/admin/managers', label: 'Managers', icon: <Users className={iconCls} /> },
  { to: '/admin/rider-applications', label: 'Rider applications', icon: <Bike className={iconCls} /> },
  { to: '/admin/restaurant', label: 'Restaurant', icon: <Store className={iconCls} /> },
  { to: '/admin/settings', label: 'Settings', icon: <Settings className={iconCls} /> },
  { to: '/admin/audit-logs', label: 'Audit logs', icon: <ScrollText className={iconCls} /> },
]

export const riderNavItems: NavItem[] = [
  { to: '/rider', label: 'Dashboard', icon: <LayoutDashboard className={iconCls} />, end: true },
  { to: '/rider/actions', label: 'More actions', icon: <ClipboardList className={iconCls} /> },
  { to: '/rider/apply', label: 'Application', icon: <ClipboardList className={iconCls} /> },
  { to: '/rider/assignments', label: 'Assignments', icon: <ClipboardList className={iconCls} /> },
  { to: '/rider/history', label: 'History', icon: <ScrollText className={iconCls} /> },
  { to: '/rider/performance', label: 'Performance', icon: <Star className={iconCls} /> },
  { to: '/rider/earnings', label: 'Earnings', icon: <Wallet className={iconCls} /> },
]

function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm font-medium transition-all no-underline',
          isActive ? 'bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm' : 'text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]',
        )
      }
    >
      {item.icon}
      <span>{item.label}</span>
    </NavLink>
  )
}

export function DashboardLayout({ title, items }: { title: string; items: NavItem[] }) {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const { theme, toggle } = useTheme()
  const [search] = useSearchParams()
  const area = title === 'Manager' || (title === 'Admin' && search.has('design-preview') && search.get('preview-area') === 'manager') ? 'manager' : 'admin'
  const { design, preview } = useAppearance(area, title !== 'Rider')
  const custom = design.id !== 'classic'
  const top = design.navigation === 'top'
  const rail = design.navigation === 'rail'
  const [openFor, setOpenFor] = useState<string>()
  const navKey = pathname + ':' + design.id
  const mobileOpen = navKey === openFor
  const setMobileOpen = (value: boolean) => setOpenFor(value ? navKey : undefined)
  const close = useCallback(() => setOpenFor(undefined), [])
  const navLinks = items.map(item => <SidebarLink key={item.to} item={item} onNavigate={close} />)

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5 border-b border-[var(--border)]">
        <Brand to="/" />
        <button className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--muted)] hover:bg-[var(--surface-alt)]" onClick={() => setMobileOpen(false)} aria-label="Close menu">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="px-5 py-4 border-b border-[var(--border)]">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">{title}</p>
        <p className="mt-1 text-sm text-[var(--text)] font-medium truncate">{user?.name || user?.email}</p>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label={`${title} navigation`}>
        {items.map((item) => <SidebarLink key={item.to} item={item} onNavigate={() => setMobileOpen(false)} />)}
      </nav>
      <div className="p-4 border-t border-[var(--border)] space-y-2">
        <Link to="/" className="block text-sm text-[var(--muted)] hover:text-[var(--primary)] no-underline px-2 py-1.5">← Back to website</Link>
        <button onClick={() => logout()} className="flex w-full items-center gap-2 rounded-[10px] px-3 py-2.5 text-sm font-medium text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--error)] transition-colors">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div {...designAttributes(design, area)} dir="ltr" lang="en" className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <a href="#dash-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[var(--surface)] focus:px-4 focus:py-2 focus:shadow-lg">Skip to content</a>

      {!custom && <aside className="dashboard-sidebar hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:flex lg:w-[280px] lg:flex-col lg:border-r lg:border-[var(--border)] lg:bg-[var(--surface)]">
        {sidebar}
      </aside>}
      {rail && <nav className="design-icon-rail" aria-label={`${title} shortcuts`}>
        {items.slice(0, 6).map(item => <NavLink key={item.to} to={item.to} end={item.end} title={item.label} aria-label={item.label}>{item.icon}</NavLink>)}
      </nav>}
      {custom && <NavigationDrawer id="dashboard-navigation" open={mobileOpen} onClose={close} title={`${title} navigation`}>
        <nav className="design-drawer-links" aria-label={`${title} sections`}>{navLinks}</nav>
        <div className="design-drawer-links"><Link to="/" onClick={close}>Back to website</Link>
          <button type="button" onClick={() => void logout()}><LogOut size={18} aria-hidden="true" /> Sign out</button>
        </div>
      </NavigationDrawer>}

      {!custom && mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button className="absolute inset-0 bg-[#161F40]/55" aria-label="Close menu" onClick={() => setMobileOpen(false)} />
          <aside className="dashboard-drawer absolute inset-y-0 left-0 w-[min(300px,85vw)] bg-[var(--surface)] border-r border-[var(--border)] shadow-xl">
            {sidebar}
          </aside>
        </div>
      )}

      <div className={custom ? 'design-dashboard-shell' : 'lg:pl-[280px]'}>
        <header className="dashboard-topbar sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button className={cn(!custom && 'lg:hidden', 'inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-alt)] active:scale-[0.98]')} aria-expanded={mobileOpen} aria-controls={custom ? 'dashboard-navigation' : undefined} aria-label="Open menu" onClick={() => setMobileOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>
            <p className="font-display text-lg font-semibold text-[var(--text)]">{title}</p>
          </div>
          <div className="flex items-center gap-2">
            {custom && <Link to="/" className="hidden text-sm underline sm:block">Website</Link>}
            <NotificationLink />
            <button
              onClick={toggle}
              className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)] active:scale-[0.98] transition-all"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg> : <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>}
              <span className="hidden sm:inline text-sm font-medium">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <Link to="/profile" aria-label="Account settings" title="Account settings" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-sm font-semibold text-[var(--primary)] no-underline hover:opacity-80">
              {(user?.name || user?.email || 'U').charAt(0).toUpperCase()}
            </Link>
          </div>
        </header>
        {top && <nav className="design-dashboard-nav" aria-label={`${title} navigation`}>{navLinks}</nav>}
        {preview && <div className="design-preview-banner">
          <span>Preview · {design.name}</span><Link to={pathname}>Exit preview</Link>
        </div>}
        <main id="dash-main" className="dashboard-workspace p-4 sm:p-6 lg:p-8">
          <div className="page-motion" key={pathname}><Outlet /></div>
        </main>
        <Footer />
      </div>
    </div>
  )
}
