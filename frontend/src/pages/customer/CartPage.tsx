import { useLanguage } from '@/app/language'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { Minus, Plus, Trash2, ShoppingBag, ArrowRight, ArrowLeft, ShieldCheck } from 'lucide-react'
import { customerApi } from '@/api/endpoints'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { MobileOrderBar, mobileOrderBarSpacing } from '@/components/customer/MobileOrderBar'
import { OrderTotals } from '@/components/customer/OrderTotals'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { cn, formatMoney, pickImageUrl, getErrorMessage } from '@/lib/utils'
import { useState } from 'react'

export function CartPage() {
  const { t } = useLanguage()
  const qc = useQueryClient()
  const nav = useNavigate()
  const [confirmClear, setConfirmClear] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const cartQ = useQuery({ queryKey: ['cart'], queryFn: customerApi.cart })

  const updateMut = useMutation({
    onMutate: () => setErr(null),
    mutationFn: ({ id, quantity }: { id: string | number; quantity: number }) => customerApi.updateCartItem(id, { quantity }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cart'] }),
    onError: (e) => setErr(getErrorMessage(e)),
  })
  const removeMut = useMutation({
    onMutate: () => setErr(null),
    mutationFn: (id: string | number) => customerApi.removeCartItem(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cart'] }),
    onError: (e) => setErr(getErrorMessage(e)),
  })
  const clearMut = useMutation({
    onMutate: () => setErr(null),
    mutationFn: () => customerApi.clearCart(),
    onSettled: () => setConfirmClear(false),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cart'] }),
    onError: (e) => setErr(getErrorMessage(e)),
  })

  const cart = cartQ.data
  const items = cart?.items || []
  const hasItems = !!cart && items.length > 0
  const busy = updateMut.isPending || removeMut.isPending || clearMut.isPending
  const canCheckout = hasItems && !busy && !cartQ.isError && cart.can_checkout !== false
  const checkoutButton = (className: string) => (
    <Button className={className} variant="primary" disabled={!canCheckout} onClick={() => nav('/checkout')}>
      Checkout <ArrowRight className="h-4 w-4" aria-hidden="true" />
    </Button>
  )

  return (
    <div className={cn("bg-[var(--bg)]", hasItems && mobileOrderBarSpacing)}>
      <div className="container-app py-8 sm:py-10">
        <Link to="/menu" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--primary)] transition-colors">
          <ArrowLeft className="h-4 w-4" /> {t('Continue shopping', 'خریداری جاری رکھیں')}
        </Link>
        <div className="cart-heading flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="mt-3 font-display text-4xl font-bold text-[var(--text)]">{t('Your cart', 'آپ کا کارٹ')}</h1>
          </div>
          {items.length > 0 && <Button variant="ghost" onClick={() => setConfirmClear(true)} disabled={busy} className="text-[var(--muted)] hover:text-[var(--error)]"><Trash2 className="h-4 w-4" /> Clear cart</Button>}
        </div>

        <div className="mt-8">
          {err && <div className="mb-4"><Alert tone="error">{err}</Alert></div>}
          {cartQ.isLoading && <Spinner label="Loading cart..." />}
          {cartQ.isError && <Alert tone="error" title="Could not load your cart"><Button variant="outline" size="sm" onClick={() => void cartQ.refetch()}>Try again</Button></Alert>}
          {!cartQ.isLoading && !cartQ.isError && items.length === 0 && (
            <EmptyState icon={ShoppingBag} title={t('Your cart is empty', 'آپ کا کارٹ خالی ہے')} description="Looks like you haven't added anything yet. Let's fix that." action={<Link to="/menu" className="no-underline"><Button variant="primary" size="lg">Browse menu <ArrowRight className="h-4 w-4" /></Button></Link>} />
          )}

          {hasItems && (
            <div className="grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
              <div className="space-y-4">
                {cart?.warnings && cart.warnings.length > 0 && (
                  <Alert tone="warning" title="Cart updated">
                    <ul className="list-disc pl-5 space-y-1">{cart.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul>
                  </Alert>
                )}
                {items.map((item) => {
                  const name = item.product_name || (typeof item.product === 'object' ? item.product.name : 'Item')
                  const img = item.product_image || (typeof item.product === 'object' ? pickImageUrl(item.product.image) : null)
                  const lineTotal = item.line_total
                  const unit = item.unit_price
                  return (
                    <div key={String(item.id)} className="surface flex gap-3 p-3 sm:gap-4 sm:p-5 hover-lift">
                      <div className="h-16 w-16 sm:h-28 sm:w-28 shrink-0 overflow-hidden rounded-[14px] bg-[var(--surface-alt)]">
                        {img ? <img src={img} alt={name} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-[var(--secondary)] bg-[var(--surface-alt)]"><ShoppingBag className="h-6 w-6" /></div>}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                          <div>
                            <h3 className="font-display text-lg font-semibold text-[var(--text)]">{name}</h3>
                            {unit != null && <p className="mt-0.5 text-sm text-[var(--muted)]">{formatMoney(unit, cart.currency)} each</p>}
                            {item.is_available === false && <p className="mt-1 text-sm font-medium text-[var(--error)]">No longer available</p>}
                            {item.price_changed && <p className="mt-1 text-sm font-medium text-[var(--warning)]">Price updated</p>}
                          </div>
                          {lineTotal != null && <p className="font-display text-xl font-bold text-[var(--primary)]">{formatMoney(lineTotal, cart.currency)}</p>}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex items-center rounded-[12px] border border-[var(--border)] bg-[var(--surface-alt)] p-1">
                            <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-[9px] text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--primary)] hover:shadow-sm transition-all" aria-label={`Decrease ${name}`} disabled={busy} onClick={() => item.quantity > 1 ? updateMut.mutate({ id: item.id, quantity: item.quantity - 1 }) : removeMut.mutate(item.id)}><Minus className="h-4 w-4" /></button>
                            <span className="min-w-7 text-center text-sm font-bold" aria-live="polite">{item.quantity}</span>
                            <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-[9px] text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--primary)] hover:shadow-sm transition-all" aria-label={`Increase ${name}`} disabled={busy || item.is_available === false} onClick={() => updateMut.mutate({ id: item.id, quantity: item.quantity + 1 })}><Plus className="h-4 w-4" /></button>
                          </div>
                          <button type="button" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--muted)] hover:text-[var(--error)] transition-colors disabled:opacity-50 min-h-11" disabled={busy} onClick={() => removeMut.mutate(item.id)} aria-label={`Remove ${name}`}>
                            <Trash2 className="h-4 w-4" /> Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>

              <section className="surface cart-ticket min-w-0 p-4 sm:p-6 lg:sticky lg:top-24" aria-label={t('Order summary', 'آرڈر کا خلاصہ')}>
                <h2 className="mb-4 font-display text-2xl font-bold">{t('Order summary', 'آرڈر کا خلاصہ')}</h2>
                <OrderTotals cart={cart} />
                {cart.can_checkout === false && (
                  <div className="mt-4"><Alert tone="warning" title="Checkout unavailable">Review item availability or the minimum order before continuing.</Alert></div>
                )}
                {checkoutButton('mt-6 hidden w-full lg:inline-flex')}
                <div className="mt-4 flex items-start gap-2.5 rounded-xl bg-[var(--surface-alt)] p-3 text-xs text-[var(--muted)]">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--success)]" aria-hidden="true" />
                  <span>Prices and availability are confirmed at checkout.</span>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
      {hasItems && <MobileOrderBar>
        <div className="min-w-0" aria-live="polite">
          <p className="text-xs font-medium text-[var(--muted)]">Order total</p>
          <p className="font-semibold">{formatMoney(cart.total, cart.currency)}</p>
        </div>
        {checkoutButton('shrink-0')}
      </MobileOrderBar>}
      <ConfirmDialog
        open={confirmClear} onClose={() => { if (!clearMut.isPending) setConfirmClear(false) }}
        title="Clear your cart?" message="This removes every item from your cart."
        confirmLabel="Clear cart" onConfirm={() => clearMut.mutate()} loading={clearMut.isPending}
      />
    </div>
  )
}
