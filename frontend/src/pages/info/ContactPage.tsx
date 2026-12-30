import { useQuery } from '@tanstack/react-query'
import { catalogApi } from '@/api/endpoints'
import { Mail, MapPin, Phone } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'

export function ContactPage() {
  const { data: restaurant } = useQuery({ queryKey: ['restaurant'], queryFn: catalogApi.restaurant })
  return (
    <div className="container-app py-12">
      <PageHeader eyebrow="Get in touch" title="Contact Us" description="Need help with an order, a delivery, or anything else? Reach the Happetite team." />
      <div className="motion-list mt-8 grid gap-6 lg:grid-cols-3">
        <section className="surface motion-card p-6">
          <MapPin className="h-6 w-6 text-[var(--primary)]" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[var(--text)]">Location</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">{restaurant?.address || 'Address unavailable'}</p>
        </section>
        <section className="surface motion-card p-6">
          <Phone className="h-6 w-6 text-[var(--primary)]" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[var(--text)]">Phone</h2>
          {restaurant?.phone ? <a href={`tel:${restaurant.phone}`} className="mt-2 block text-sm underline">{restaurant.phone}</a> : <p className="mt-2 text-sm">Phone unavailable</p>}
        </section>
        <section className="surface motion-card p-6">
          <Mail className="h-6 w-6 text-[var(--primary)]" />
          <h2 className="mt-4 font-display text-xl font-semibold text-[var(--text)]">Email</h2>
          {restaurant?.email ? <a href={`mailto:${restaurant.email}`} className="mt-2 block break-all text-sm underline">{restaurant.email}</a> : <p className="mt-2 text-sm">Email unavailable</p>}
        </section>
      </div>
      <section className="surface mt-6 p-6">
        <h2 className="font-display text-2xl font-semibold text-[var(--text)]">We are here to help</h2>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">For the fastest support, include your order number when contacting us about a delivery, payment, or complaint. Our team reviews messages throughout the day and will get back to you as soon as possible.</p>
      </section>
    </div>
  )
}
