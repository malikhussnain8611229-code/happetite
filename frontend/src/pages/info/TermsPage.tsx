import { PageHeader } from '@/components/common/PageHeader'

const currentYear = new Date().getFullYear()

const sections = [
  { title: 'Using Happetite', body: 'By placing an order or using Happetite, you agree to provide accurate account, address, and contact details. You are responsible for activity that happens under your account.' },
  { title: 'Orders and delivery', body: 'Order availability, prices, delivery fees, and estimated times are shown before checkout. Delivery times may change because of weather, traffic, restaurant load, or other conditions in Lahore.' },
  { title: 'Payments', body: 'Cash on delivery and any other supported payment methods must be settled according to the terms shown at checkout. Happetite may cancel or hold an order if a payment cannot be verified.' },
  { title: 'Cancellations and refunds', body: 'Cancellation options depend on the current order status. Eligible refunds are reviewed by our team and returned through the original or agreed payment method.' },
  { title: 'Changes to these terms', body: 'We may update these Terms & Conditions as Happetite grows. The current version will always be available on this page.' },
]

export function TermsPage() {
  return (
    <div className="container-app py-12">
      <PageHeader eyebrow="Legal" title="Terms & Conditions" description="Please read these terms before placing an order or using the Happetite platform." />
      <div className="surface mt-8 divide-y divide-[var(--border)]">
        {sections.map((section) => (
          <section key={section.title} className="p-6">
            <h2 className="font-display text-xl font-semibold text-[var(--text)]">{section.title}</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{section.body}</p>
          </section>
        ))}
      </div>
      <p className="mt-4 text-xs text-[var(--muted)]">Last updated: {currentYear}</p>
    </div>
  )
}
