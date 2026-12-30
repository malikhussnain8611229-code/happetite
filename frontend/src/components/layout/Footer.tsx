import { useQuery } from '@tanstack/react-query'
import { catalogApi } from '@/api/endpoints'
import { Link } from 'react-router-dom'
import { Mail, MapPin, Phone } from 'lucide-react'

const owners = ['Huzaifa Nawaz', 'Muhammad Sufyan', 'Ali Hussnain', 'Muhammad Ahmad']
const currentYear = new Date().getFullYear()

const quickLinks = [
  { label: 'Home', to: '/' },
  { label: 'Menu', to: '/menu' },
  { label: 'Orders', to: '/orders' },
  { label: 'Help', to: '/help' },
  { label: 'My account', to: '/profile' },
]

const companyLinks = [
  { label: 'About Us', to: '/about' },
  { label: 'Contact', to: '/contact' },
  { label: 'Rider Apply', to: '/careers/rider' },
  { label: 'Privacy Policy', to: '/privacy' },
  { label: 'Terms & Conditions', to: '/terms' },
]

const footerLinkCls = 'text-sm leading-6 text-[var(--muted)] no-underline transition-colors hover:text-[var(--primary)]'

export function Footer() {
  const { data: restaurant } = useQuery({ queryKey: ['restaurant'], queryFn: catalogApi.restaurant, retry: false })
  return (
    <footer className="storefront-footer">
      <div className="container-app grid gap-x-8 gap-y-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="font-display text-xl font-semibold text-[var(--text)]">{restaurant?.name || 'Happetite'}</p>
          <p className="mt-2 max-w-xs text-sm text-[var(--muted)]">Order from the Happetite kitchen and follow your delivery to your door.</p>
          <div className="mt-5 space-y-2.5 text-sm text-[var(--muted)]">
            {restaurant?.address && <p className="flex items-start gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />{restaurant.address}</p>}
            {restaurant?.phone && <a href={`tel:${restaurant.phone}`} className="flex items-center gap-2 no-underline hover:text-[var(--primary)]"><Phone className="h-4 w-4" />{restaurant.phone}</a>}
            {restaurant?.email && <a href={`mailto:${restaurant.email}`} className="flex items-center gap-2 break-all no-underline hover:text-[var(--primary)]"><Mail className="h-4 w-4 shrink-0" />{restaurant.email}</a>}
          </div>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text)]">Quick navigation</h2>
          <ul className="mt-4 space-y-1.5">
            {quickLinks.map((link) => <li key={link.to}><Link to={link.to} className={footerLinkCls}>{link.label}</Link></li>)}
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text)]">Company</h2>
          <ul className="mt-4 space-y-1.5">
            {companyLinks.map((link) => <li key={link.to}><Link to={link.to} className={footerLinkCls}>{link.label}</Link></li>)}
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--text)]">Owners</h2>
          <ul className="mt-4 space-y-1.5 text-sm text-[var(--muted)]">
            {owners.map((owner) => <li key={owner}>{owner}</li>)}
          </ul>
        </div>
      </div>

      <div className="border-t border-[var(--border)]">
        <div className="container-app flex flex-col gap-3 py-6 text-sm text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between">
          <p>© {currentYear} Happetite. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
