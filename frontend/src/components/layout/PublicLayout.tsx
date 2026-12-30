import { Outlet, NavLink, Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Bike, House, ShoppingBag, User, Menu, X, LogOut, Moon, Sun, Utensils } from 'lucide-react'
import { useCallback, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { DesignContext } from '@/design/DesignContext'
import { designAttributes, useAppearance } from '@/design/appearance'
import { NavigationDrawer } from '@/design/NavigationDrawer'
import { Brand } from './Brand'
import { InstallApp } from './InstallApp'
import { Footer } from './Footer'
import { NotificationLink } from './NotificationLink'
import { useLanguage } from '@/app/language'
import { useTheme } from '@/app/theme'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/app/auth'
import { customerApi } from '@/api/endpoints'
import { MobileOrderBar, mobileOrderBarSpacing } from '@/components/customer/MobileOrderBar'
import { cn, formatMoney } from '@/lib/utils'

const mainLinks = [
  { to: '/', label: 'Home', ur: 'ہوم', icon: House },
  { to: '/menu', label: 'Menu', ur: 'مینو', icon: Utensils },
  { to: '/orders', label: 'Track order', ur: 'آرڈر کی صورتحال', icon: Bike },
]

const moreLinks = [
  { to: '/about', label: 'About', ur: 'ہمارے بارے میں' },
  { to: '/help', label: 'Help', ur: 'مدد' },
  { to: '/contact', label: 'Contact', ur: 'رابطہ' },
  { to: '/careers/rider', label: 'Rider Apply', ur: 'رائیڈر درخواست' },
]

function navCls({ isActive }: { isActive: boolean }) {
  return cn(
    'storefront-nav-link relative whitespace-nowrap px-2.5 py-2 rounded-lg text-sm font-semibold transition-colors duration-150 no-underline',
    'hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]',
    isActive ? 'text-[var(--primary)] bg-[var(--primary-soft)]' : 'text-[var(--text)]',
  )
}

export function PublicLayout() {
  const { user, isAuthenticated, logout, hasRole } = useAuth()
  const { t, language, toggleLanguage } = useLanguage()
  const { theme, toggle } = useTheme()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const [openFor, setOpenFor] = useState<string>()
  const { design, preview } = useAppearance('storefront')
  const drawer = design.navigation === 'drawer' || design.navigation === 'rail'
  const navKey = pathname + ':' + design.id
  const open = openFor === navKey
  const setOpen = (value: boolean) => setOpenFor(value ? navKey : undefined)
  const close = useCallback(() => setOpenFor(undefined), [])

  const cartQ = useQuery({
    queryKey: ['cart'],
    queryFn: customerApi.cart,
    enabled: isAuthenticated && hasRole('CUSTOMER'),
    retry: false,
  })
  const cartCount = cartQ.data?.items?.reduce((s, i) => s + (Number(i.quantity) || 0), 0) || 0
  const hasTabBar = pathname !== '/cart' && pathname !== '/checkout'
  const browsingMenu = pathname === '/' || pathname === '/menu' || pathname.startsWith('/menu/')
  const showMobileCart = !open && isAuthenticated && hasRole('CUSTOMER') && browsingMenu && cartCount > 0
  const roleHome = user?.role === 'ADMIN' ? '/admin' : user?.role === 'MANAGER' ? '/manager' : user?.role === 'RIDER' ? '/rider' : '/'

  const customerNav = !isAuthenticated || hasRole('CUSTOMER')
  const navigation = customerNav ? mainLinks : mainLinks.filter(link => link.to !== '/orders')

  const handleLogout = async () => {
    await logout()
    setOpen(false)
    nav('/login')
  }

  const panelLinks = <>
    {drawer && [...navigation, ...(customerNav ? [{ to: '/cart', label: 'Cart', ur: 'کارٹ', icon: ShoppingBag }] : []),
      ...(!isAuthenticated ? [{ to: '/login', label: 'Sign in', ur: 'سائن اِن', icon: User }] : [])].map(({ to, label, ur, icon: Icon }) =>
      <NavLink key={to} to={to} end={to === '/'} className={navCls} onClick={close}><Icon size={18} aria-hidden="true" />{t(label, ur)}</NavLink>
    )}
    {moreLinks.map(link => (
      <NavLink key={link.to} to={link.to} className={navCls} onClick={() => setOpen(false)}>{t(link.label, link.ur)}</NavLink>
    ))}
    <InstallApp className="justify-start" />
    <button type="button" onClick={toggleLanguage} className="min-h-10 rounded-lg px-2.5 text-start text-sm font-semibold text-[var(--text)] md:hidden">
      <span lang={language === 'en' ? 'ur' : 'en'}>{t('اردو میں دیکھیں', 'View in English')}</span>
    </button>
    <button type="button" onClick={toggle} className="flex min-h-10 items-center gap-2 rounded-lg px-2.5 text-start text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-alt)] min-[420px]:hidden">
      {theme === 'dark' ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
      {theme === 'dark' ? t('Switch to light mode', 'روشن تھیم') : t('Switch to dark mode', 'گہری تھیم')}
    </button>
    {isAuthenticated && <NavLink to="/notifications" className={navCls} onClick={() => setOpen(false)}>{t('Notifications', 'اطلاعات')}</NavLink>}
    {isAuthenticated && <NavLink to={roleHome === '/' ? '/profile' : roleHome} className={navCls} onClick={() => setOpen(false)}>{roleHome === '/' ? t('Account', 'اکاؤنٹ') : t('Dashboard', 'ڈیش بورڈ')}</NavLink>}
    {isAuthenticated
      ? <Button variant="outline" onClick={handleLogout}>{t('Log out', 'لاگ آؤٹ')}</Button>
      : <Link to="/register" className={navCls({ isActive: false })} onClick={() => setOpen(false)}>{t('Create account', 'اکاؤنٹ بنائیں')}</Link>}

  </>

  const browse = <button type="button" className="design-browse" aria-label="Open navigation" aria-expanded={open}
    aria-controls="storefront-panel" onClick={() => setOpen(true)}><Menu size={20} aria-hidden="true" /><span>{t('Browse', 'دیکھیں')}</span></button>

  return (
    <DesignContext.Provider value={design}>
    <div {...designAttributes(design, 'storefront')} className={cn("min-h-screen bg-[var(--bg)] text-[var(--text)]", hasTabBar && 'has-storefront-tabs', showMobileCart && mobileOrderBarSpacing)}>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-[var(--surface)] focus:px-4 focus:py-2 focus:text-[var(--text)] focus:shadow-lg">
        Skip to content
      </a>
      <header className="storefront-header sticky top-0 z-40">
        <div className="container-app storefront-top-row flex items-center justify-between gap-2 sm:gap-4">
          <div className={cn("flex min-w-0 items-center", design.id === "classic" ? "gap-6" : "gap-2 lg:gap-4")}>
            {drawer && browse}
            <Brand />
            {!drawer &&
            <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
              {(design.navigation === 'top' ? [...navigation, moreLinks[3]] : navigation).map(link => (
                <NavLink key={link.to} to={link.to} end={link.to === '/'} className={navCls}>{t(link.label, link.ur)}</NavLink>
              ))}
            </nav>}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button type="button" onClick={toggleLanguage}
              className="hidden min-h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-sm font-semibold text-[var(--text)] md:inline-flex md:items-center"
              aria-label={t('Switch to Urdu', 'انگریزی میں دیکھیں')}>
              <span lang={language === 'en' ? 'ur' : 'en'}>{t('اردو', 'English')}</span>
            </button>
            <button
              onClick={toggle}
              className="hidden h-10 items-center gap-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-3 text-[var(--text)] hover:bg-[var(--surface-alt)] hover:border-[var(--primary)]/30 active:scale-[0.98] transition-all min-[420px]:inline-flex"
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span className="hidden xl:inline text-sm font-medium">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>

            {isAuthenticated && <NotificationLink className="hidden min-[380px]:inline-flex" />}
            {customerNav && (
              <Link to="/cart" className={cn("relative h-10 w-10 items-center justify-center rounded-[10px] border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)] hover:border-[var(--primary)]/30 active:scale-[0.98] transition-all no-underline", hasTabBar ? "hidden lg:inline-flex" : "inline-flex")} aria-label={cartCount > 0 ? `Cart, ${cartCount} items` : 'Cart'}>
                <ShoppingBag className="h-5 w-5" />
                {cartCount > 0 && <span className="absolute -right-1 -top-1 flex min-w-5 h-5 items-center justify-center rounded-full bg-[var(--action)] px-1 text-[10px] font-bold text-[var(--primary-fg)]">{cartCount > 99 ? '99+' : cartCount}</span>}
              </Link>
            )}

            {!isAuthenticated ? (
              <div className="flex items-center gap-2">
                <Link to="/login" className="inline-flex min-h-10 items-center whitespace-nowrap rounded-[10px] bg-[var(--action)] px-2.5 text-sm font-semibold text-[var(--primary-fg)] no-underline hover:opacity-90">{t('Sign in', 'سائن اِن')}</Link>
              </div>
            ) : (
              <div className="hidden lg:flex items-center gap-2">
                <Link to={roleHome === '/' ? '/profile' : roleHome} className="inline-flex min-h-10 items-center gap-2 rounded-[10px] border border-[var(--border)] px-3 text-sm font-semibold text-[var(--text)] no-underline hover:bg-[var(--surface-alt)]">
                  <User className="h-4 w-4" aria-hidden="true" /> {roleHome === '/' ? 'Account' : 'Dashboard'}
                </Link>
                <Button variant="outline" size="sm" onClick={handleLogout} className="border-[var(--error)]/30 text-[var(--error)] hover:bg-[var(--error-soft)]">
                  <LogOut className="h-4 w-4" /> Logout
                </Button>
              </div>
            )}
            {!drawer && <button type="button" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[10px] border border-[var(--border)] px-2.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-alt)]" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} aria-controls="storefront-more" onClick={() => setOpen(!open)}>
              {open ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
              <span className="hidden min-[360px]:inline">{t('More', 'مزید')}</span>
            </button>}
          </div>
        </div>

        {!drawer && <div id="storefront-more" hidden={!open} className="mobile-nav-reveal storefront-more">
          <nav className="container-app grid gap-2 py-3 sm:grid-cols-2 lg:grid-cols-4" aria-label="More navigation">
            {panelLinks}
          </nav>
        </div>}
      </header>
      {drawer && <NavigationDrawer open={open} onClose={close} id="storefront-panel" title="Happetite">
        <nav className="design-drawer-links" aria-label="Primary navigation">{panelLinks}</nav>
      </NavigationDrawer>}
      {design.navigation === 'rail' && <nav className="design-icon-rail" aria-label="Quick desktop navigation">
        {[...navigation, { ...moreLinks[3], icon: Bike }].map(({ to, label, ur, icon: Icon }) =>
          <NavLink key={to} to={to} end={to === '/'} aria-label={t(label, ur)} title={t(label, ur)}><Icon size={20} aria-hidden="true" /></NavLink>)}
      </nav>}
      {preview && <div className="design-preview-banner">
        <span>Preview · {design.name}</span>
        <Link to={`/?design-preview=${design.id}`}>Home</Link>
        <Link to={`/menu?design-preview=${design.id}`}>Menu</Link>
        <Link to={pathname}>Exit preview</Link>
      </div>}

      <main id="main" className="min-h-[calc(100vh-4rem)]">
        <div className="page-motion" key={pathname}><Outlet /></div>
      </main>

      <Footer />
      {hasTabBar && (
        <nav className="storefront-tabs lg:hidden" aria-label="Quick navigation">
          {navigation.map(({ to, label, ur, icon: Icon }) => (
            <NavLink key={to} to={to} end={to === '/'} onClick={() => setOpen(false)}>
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{t(label, ur)}</span>
            </NavLink>
          ))}
          {customerNav && <NavLink to="/cart" onClick={() => setOpen(false)}>
            <ShoppingBag className="h-5 w-5" aria-hidden="true" />
            <span>{t('Cart', 'کارٹ')}{cartCount > 0 && <span dir="ltr"> ({cartCount})</span>}</span>
          </NavLink>}
        </nav>
      )}
      {showMobileCart && (
        <MobileOrderBar aboveTabs={hasTabBar}>
          <div className="min-w-0" aria-live="polite">
            <p className="text-xs font-medium text-[var(--muted)]">{cartCount} {t(cartCount === 1 ? 'item' : 'items', 'اشیا')} · {t('Subtotal', 'اشیا کی قیمت')}</p>
            <p className="font-semibold">{formatMoney(cartQ.data?.subtotal, cartQ.data?.currency)}</p>
          </div>
          <Link to="/cart" className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-[var(--radius-btn)] bg-[var(--action)] px-4 text-sm font-semibold text-[var(--primary-fg)] no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)]">
            {t('View cart', 'کارٹ دیکھیں')} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </MobileOrderBar>
      )}
    </div>
    </DesignContext.Provider>
  )
}
