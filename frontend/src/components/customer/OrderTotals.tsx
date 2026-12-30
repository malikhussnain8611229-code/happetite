import { useLanguage } from '@/app/language'
import { formatMoney } from '@/lib/utils'
import type { Cart } from '@/types/api'

export function OrderTotals({ cart }: { cart: Cart }) {
  const { t } = useLanguage()
  const rows = [
    { label: t('Subtotal', 'اشیا کی قیمت'), value: cart.subtotal },
    { label: t('Delivery fee', 'ڈیلیوری فیس'), value: cart.delivery_fee },
    ...(Number(cart.previous_dues) > 0 ? [{ label: t('Previous dues', 'پچھلے بقایاجات'), value: cart.previous_dues }] : []),
  ]

  return (
    <dl className="space-y-3 text-sm">
      {rows.map(({ label, value }) => (
        <div key={label} className="flex justify-between gap-3">
          <dt className="text-[var(--muted)]">{label}</dt>
          <dd className="font-medium">{value == null ? '—' : formatMoney(value, cart.currency)}</dd>
        </div>
      ))}
      <div className="checkout-total flex flex-wrap items-center justify-between gap-2 px-3 py-3">
        <dt className="font-semibold">{t('Order total', 'آرڈر کی کل قیمت')}</dt>
        <dd className="font-display text-2xl font-bold tabular-nums text-[var(--text)]">{cart.total == null ? '—' : formatMoney(cart.total, cart.currency)}</dd>
      </div>
    </dl>
  )
}
