import { useQuery } from '@tanstack/react-query'
import { ArrowRight, ChevronDown, CircleHelp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { catalogApi } from '@/api/endpoints'
import { formatMoney } from '@/lib/utils'

const linkStyle = 'font-semibold text-[var(--primary)] underline underline-offset-4'

export function HelpPage() {
  const { data: restaurant } = useQuery({ queryKey: ['restaurant'], queryFn: catalogApi.restaurant, retry: false })
  const currency = restaurant?.currency || 'PKR'
  const fee = restaurant?.delivery_fee
  const minimum = restaurant?.min_order_amount
  const questions = [
    { title: 'How do I place an order?', answer: <>Choose your dishes from the <Link className={linkStyle} to="/menu">menu</Link>, add a delivery address at checkout, and review your total before placing your order.</> },
    { title: 'How much does delivery cost?', answer: <>{fee == null ? 'Your delivery fee appears in the checkout summary.' : `The current delivery fee is ${formatMoney(fee, currency)}. You can confirm it at checkout.`} {minimum != null && Number(minimum) > 0 && `The current minimum order is ${formatMoney(minimum, currency)}.`}</> },
    { title: 'How do I pay?', answer: <>Happetite uses cash on delivery. Check the total on your order before the rider arrives.</> },
    { title: 'Where can I track my order?', answer: <>Sign in and open <Link className={linkStyle} to="/orders">Track order</Link>. Choose your order to see its status, delivery updates, and delivery code when available.</> },
    { title: 'What if there’s a problem with my order?', answer: <>Use <Link className={linkStyle} to="/complaints">order support</Link> to submit or follow a complaint. You can also <Link className={linkStyle} to="/contact">contact the restaurant</Link> with your order number.</> },
    { title: 'What if I have a food allergy?', answer: <>Please <Link className={linkStyle} to="/contact">contact the restaurant</Link> before ordering to ask about ingredients and preparation. Mention the dish you are considering and the ingredient you need to avoid.</> },
    { title: 'How do I reset my password?', answer: <>Open <Link className={linkStyle} to="/forgot-password">Forgot password?</Link> and enter the email associated with your Happetite account.</> },
  ]

  return (
    <div className="container-app py-12 sm:py-18">
      <div className="mx-auto max-w-3xl">
        <CircleHelp className="mb-4 h-9 w-9 text-[var(--primary)]" aria-hidden="true" />
        <h1 className="font-display text-4xl font-bold sm:text-5xl">How can we help?</h1>
        <p className="mt-3 text-[var(--muted)]">Find answers about ordering, delivery and your Happetite account.</p>
        <div className="motion-list mt-8 space-y-3">
          {questions.map(({ title, answer }) => (
            <details key={title} className="group surface motion-card overflow-hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-semibold hover:bg-[var(--surface-alt)] [&::-webkit-details-marker]:hidden">
                {title}<ChevronDown className="h-5 w-5 shrink-0 text-[var(--primary)] motion-safe:transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <div className="px-5 pb-5 text-sm leading-6 text-[var(--muted)]">{answer}</div>
            </details>
          ))}
        </div>
        <Link to="/contact" className="mt-7 inline-flex items-center gap-2 rounded-[var(--radius-btn)] bg-[var(--action)] px-4 py-3 text-sm font-semibold text-[var(--primary-fg)] no-underline hover:opacity-90">
          Contact the restaurant <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
