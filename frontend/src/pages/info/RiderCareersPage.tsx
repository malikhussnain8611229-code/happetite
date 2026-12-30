import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Bike, ClipboardCheck, FileCheck2, MapPin, ShieldCheck } from 'lucide-react'
import { Link } from 'react-router-dom'
import { hiringApi } from '@/api/endpoints'
import { useAuth } from '@/app/auth'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'

export function RiderCareersPage() {
  const { user } = useAuth()
  const openings = useQuery({ queryKey: ['rider-openings'], queryFn: hiringApi.openings })
  const seats = openings.data?.openings ?? 0
  const rider = user?.role === 'RIDER'
  const apply = '/rider/apply'

  return (
    <div>
      <section className="career-hero">
        <div className="container-app grid items-center gap-8 py-12 sm:py-16 lg:grid-cols-[1.12fr_0.88fr] lg:py-20">
          <div className="motion-stagger">
            <h1 className="max-w-2xl font-display text-5xl font-semibold leading-[1.02] tracking-tight text-inherit sm:text-6xl">Deliver with Happetite</h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#D2DAF5]">Collect prepared meals from the kitchen and bring them to customers. Apply online when Happetite is hiring, then track each step from your rider account.</p>
            <div className="mt-7 flex flex-wrap items-center gap-4">
              {rider && <Link to={apply} className="career-button">Open my application <ArrowRight size={18} /></Link>}
              {!user && seats > 0 && <Link to="/register/rider" className="career-button">Apply as a rider <ArrowRight size={18} /></Link>}
              {!user && <Link to="/login" state={{ from: { pathname: apply } }} className="font-semibold text-inherit underline underline-offset-4">Sign in to my rider account</Link>}
            </div>
          </div>
          <div className="motion-card career-availability">
            <Bike className="mb-4 h-11 w-11 text-[#D1EF7A]" aria-hidden="true" />
            <h2 className="font-display text-2xl font-semibold text-inherit">Current openings</h2>
            {openings.isLoading && <Spinner label="Checking hiring availability..." />}
            {openings.isError && <div className="mt-4"><Alert tone="error">Could not load hiring availability. <button className="underline" onClick={() => void openings.refetch()}>Try again</button></Alert></div>}
            {openings.isSuccess && <>
              <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold">
                <span className={seats ? 'status-dot status-dot--open' : 'status-dot'} aria-hidden="true" />
                {seats === 0 ? 'Applications closed' : `${seats} ${seats === 1 ? 'position' : 'positions'} available`}
              </p>
              <p className="mt-4 leading-relaxed text-[#D2DAF5]">{seats ? 'An opening is filled when a rider is approved. You can check your application status after signing in.' : 'Check back when the restaurant publishes new openings. If you already applied, sign in to see your status.'}</p>
            </>}
          </div>
        </div>
      </section>
      <section className="container-app py-11 sm:py-16">
        {user && !rider && <div className="mb-6"><Alert tone="info">You’re signed in with a {user.role.toLowerCase()} account. To apply for a rider opening, sign out and create a rider account with a different email and phone number.</Alert></div>}
        <h2 className="font-display text-3xl font-semibold sm:text-4xl">From application to first delivery</h2>
        <ol className="motion-list mt-6 grid gap-4 md:grid-cols-3">
          {[
            { icon: ClipboardCheck, title: 'Create your rider account', text: 'Use an email you can access and verify it. Then sign in and open Application in the rider dashboard.' },
            { icon: FileCheck2, title: 'Submit your details', text: 'Add your contact and vehicle details. Have clear photos of both sides of your CNIC and a recent portrait ready for review.' },
            { icon: ShieldCheck, title: 'Follow the decision', text: 'You’ll receive a notification when the team reviews your documents. After approval, you can go online and receive deliveries.' },
          ].map(({ icon: Icon, title, text }) => <li key={title} className="surface motion-card p-6">
            <Icon className="mb-4 h-6 w-6 text-[var(--primary)]" aria-hidden="true" />
            <h3 className="font-display text-xl font-semibold">{title}</h3>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{text}</p>
          </li>)}
        </ol>
        <p className="mt-7 flex flex-wrap items-center gap-2 text-sm text-[var(--muted)]"><MapPin className="h-5 w-5 text-[var(--secondary)]" aria-hidden="true" /> Questions about joining? <Link className="font-semibold text-[var(--primary)] underline" to="/contact">Contact the restaurant</Link>.</p>
      </section>
    </div>
  )
}
