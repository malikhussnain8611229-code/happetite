import { PageHeader } from '@/components/common/PageHeader'

const currentYear = new Date().getFullYear()

const sections = [
  { title: 'Information we collect', body: 'We collect the details you provide when you create an account, place an order, apply as a rider, or contact support. This may include your name, email address, phone number, delivery address, and order details.' },
  { title: 'How we use information', body: 'We use your information to process orders, arrange delivery, respond to support requests, improve the Happetite experience, and meet legal or safety requirements.' },
  { title: 'Sharing and safety', body: 'We only share information with people and services involved in fulfilling your order, such as restaurant staff and delivery riders. We do not sell your personal information.' },
  { title: 'Your choices', body: 'You can update your profile and addresses from your account. If you need help accessing or removing your information, contact us through the Contact page.' },
  { title: 'Contact', body: 'Happetite is based in Lahore, Pakistan. For privacy questions, email hello@happetite.local or call +92 300 1234567.' },
]

export function PrivacyPage() {
  return (
    <div className="container-app py-12">
      <PageHeader eyebrow="Legal" title="Privacy Policy" description="This policy explains what information Happetite collects and how we use it." />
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
