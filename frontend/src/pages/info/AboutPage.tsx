import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'

const owners = ['Huzaifa Nawaz', 'Muhammad Sufyan', 'Ali Hussnain', 'Muhammad Ahmad']

export function AboutPage() {
  return (
    <div className="container-app py-12">
      <PageHeader eyebrow="Our story" title="About Us" description="Happetite brings warm, comforting meals from Lahore's favourite kitchens straight to your door." />
      <div className="motion-list mt-8 grid gap-6 lg:grid-cols-2">
        <section className="surface motion-card p-6">
          <h2 className="font-display text-2xl font-semibold text-[var(--text)]">Made for everyday cravings</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">We built Happetite to make ordering food simple, reliable, and personal. From desi favourites to quick bites, every order is handled with care from preparation to delivery.</p>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)]">Our team is based in Lahore, Pakistan, and our riders work hard to deliver food while it is still warm.</p>
        </section>
        <section className="surface motion-card p-6">
          <h2 className="font-display text-2xl font-semibold text-[var(--text)]">Meet the owners</h2>
          <ul className="mt-4 space-y-2 text-sm text-[var(--muted)]">{owners.map((owner) => <li key={owner}>{owner}</li>)}</ul>
          <p className="mt-4 text-sm text-[var(--muted)]">Questions or feedback? <Link to="/contact" className="text-[var(--primary)] no-underline hover:underline">Contact us</Link>.</p>
        </section>
      </div>
    </div>
  )
}
