import { useLanguage } from '@/app/language'
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { MapPin, Plus, ArrowLeft, CheckCircle2, Banknote } from 'lucide-react'
import { useAuth } from '@/app/auth'
import { hasUncertainOutcome, loadCheckoutAttempt, newCheckoutAttempt, saveCheckoutAttempt, type CheckoutAttempt } from '@/lib/checkoutAttempt'
import { catalogApi, customerApi } from '@/api/endpoints'
import { ApiClientError } from '@/api/client'
import { MobileOrderBar, mobileOrderBarSpacing } from '@/components/customer/MobileOrderBar'
import { OrderTotals } from '@/components/customer/OrderTotals'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Modal } from '@/components/ui/Modal'
import { DeliveryLocationPicker } from '@/components/customer/DeliveryLocationPicker'
import type { Address } from '@/types/api'
import { cn, formatMoney, getErrorMessage } from '@/lib/utils'

const blankAddress = { label: '', recipient_name: '', phone: '', address_line: '', area: '', city: '', instructions: '' }

export function CheckoutPage() {
  const { t } = useLanguage()
  const nav = useNavigate()
  const qc = useQueryClient()
  const cartQ = useQuery({ queryKey: ['cart'], queryFn: customerApi.cart })
  const { user } = useAuth()
  const storageKey = `happetite:checkout:${user?.id ?? ''}`
  const [attempt, setAttempt] = useState(() => loadCheckoutAttempt(storageKey))
  const restaurantQ = useQuery({ queryKey: ['restaurant'], queryFn: catalogApi.restaurant })
  const kitchen = restaurantQ.data
  const addrQ = useQuery({ queryKey: ['addresses'], queryFn: customerApi.addresses })
  const [selected, setSelected] = useState<string>('')
  const [note, setNote] = useState('')
  const [addrModal, setAddrModal] = useState(false)
  const [editing, setEditing] = useState<Address | null>(null)
  const [newAddr, setNewAddr] = useState(blankAddress)
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null)

  const addresses = addrQ.data?.results || []
  useEffect(() => {
    if (addrQ.isSuccess && addresses.length > 0 && !addresses.some(address => String(address.id) === selected)) {
      const def = addresses.find((a) => a.is_default) || addresses[0]
      setSelected(String(def.id))
    }
  }, [addresses, selected, addrQ.isSuccess])

  const createAddr = useMutation({
    mutationFn: () => {
      const body = { ...newAddr, latitude: pin?.lat, longitude: pin?.lng }
      return editing ? customerApi.updateAddress(editing.id, body)
        : customerApi.createAddress({ ...body, is_default: addresses.length === 0 || undefined })
    },
    onSuccess: (address) => {
      qc.setQueryData(['addresses'], { ...addrQ.data, results: [address, ...addresses.filter(item => item.id !== address.id)] })
      void qc.invalidateQueries({ queryKey: ['addresses'] })
      setSelected(String(address.id))
      setAddrModal(false)
    },
  })

  const submitLock = useRef(false)
  const failureRef = useRef<HTMLDivElement>(null)
  const remember = (pending: CheckoutAttempt | null) => {
    setAttempt(pending)
    saveCheckoutAttempt(storageKey, pending)
  }
  const placeOrder = useMutation({
    mutationFn: (pending: CheckoutAttempt) => customerApi.checkout(pending.body, pending.key),
    onSuccess: order => {
      remember(null)
      void qc.invalidateQueries({ queryKey: ['cart'] })
      void qc.invalidateQueries({ queryKey: ['orders'] })
      const num = order?.order_number || order?.id
      nav(num ? `/orders/${encodeURIComponent(String(num))}` : '/orders', { replace: true })
    },
    onError: async error => {
      if (hasUncertainOutcome(error)) return
      remember(null)
      await qc.invalidateQueries({ queryKey: ['cart'] })
    },
    onSettled: () => { submitLock.current = false },
  })

  useEffect(() => { if (placeOrder.isError) failureRef.current?.focus() }, [placeOrder.isError])

  const cart = cartQ.data
  const items = cart?.items || []
  const selectedAddr = addresses.find((a) => String(a.id) === selected)
  const hasItems = !!cart && items.length > 0
  const canPlace = !!selectedAddr && hasItems && !cartQ.isError && !addrQ.isError &&
    !attempt && !addrQ.isLoading && !cartQ.isFetching && cart.can_checkout !== false && cart.total != null && !placeOrder.isPending
  const submit = (pending: CheckoutAttempt) => {
    if (submitLock.current) return
    submitLock.current = true
    remember(pending)
    placeOrder.mutate(pending)
  }
  const placeButton = (className: string) => (
    <Button className={className} variant="primary" loading={placeOrder.isPending} disabled={!canPlace} onClick={() => {
      if (!canPlace) return
      submit(newCheckoutAttempt({
        address_id: Number(selected), note, expected_total: cart.total,
        expected_items: Object.fromEntries(items.map(item => [typeof item.product === 'object' ? item.product.id : item.product, item.quantity])),
      }))
    }}>{placeOrder.isPending ? t('Placing order…', 'آرڈر بھیجا جا رہا ہے…') : t('Place order', 'آرڈر کریں')}</Button>
  )
  const openAddress = (address?: Address) => {
    createAddr.reset()
    setEditing(address ?? null)
    setNewAddr(address ? {
      label: address.label ?? '', recipient_name: address.recipient_name ?? '', phone: address.phone ?? '',
      address_line: address.address_line ?? '', area: address.area ?? '', city: address.city ?? '', instructions: address.instructions ?? '',
    } : blankAddress)
    setPin(address?.latitude != null && address.longitude != null ? { lat: Number(address.latitude), lng: Number(address.longitude) } : null)
    setAddrModal(true)
  }

  return (
    <div className={cn("checkout-page", hasItems && mobileOrderBarSpacing)}>
      <div className="container-app py-5 sm:py-10">
        <Link to="/cart" className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--primary)]"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> {t('Back to cart', 'کارٹ پر واپس جائیں')}</Link>
        <header className="checkout-header">
          <h1 className="font-display text-4xl font-bold text-[var(--text)] sm:text-5xl">{t('Checkout', 'چیک آؤٹ')}</h1>
        </header>

        {attempt && !placeOrder.isPending && (
          <div ref={failureRef} tabIndex={-1} className="mt-6 scroll-mt-24 outline-none">
            <Alert tone="warning" title="Order confirmation interrupted">
              <p>Check the original submission before trying a new order. This uses the same confirmation number and will not place a duplicate.</p>
              <Button className="mt-3" variant="outline" onClick={() => submit(attempt)}>Check order and retry safely</Button>
            </Alert>
          </div>
        )}
        {placeOrder.isError && !attempt && (
          <div ref={failureRef} tabIndex={-1} className="mt-6 outline-none">
            <Alert tone="error" title="Order could not be placed">
              <p>{placeOrder.error instanceof ApiClientError && placeOrder.error.data?.code === 'total_changed'
                ? 'Your total changed. Review the updated order summary before placing the order again.'
                : getErrorMessage(placeOrder.error)}</p>
              <Link className="mt-2 inline-block font-semibold underline" to="/cart">{t('Review cart', 'کارٹ دیکھیں')}</Link>
            </Alert>
          </div>
        )}
        {cartQ.isError && (
          <Alert className="mt-6" tone="error" title="Could not load your cart">
            <Button size="sm" variant="outline" onClick={() => void cartQ.refetch()}>Retry cart</Button>
          </Alert>
        )}
        {(cartQ.isLoading || addrQ.isLoading) && <div className="mt-8"><Spinner label="Loading checkout..." /></div>}

        {cartQ.isSuccess && items.length === 0 && (
          <div className="mt-8"><EmptyState title="Your cart is empty" description="Add items before checking out." action={<Link to="/menu" className="no-underline"><Button variant="primary">{t('Browse menu', 'مینو دیکھیں')}</Button></Link>} /></div>
        )}

        {hasItems && (
          <div className="checkout-workspace mt-8">
            <div className="min-w-0 space-y-4 sm:space-y-6">
              <section className="surface checkout-address p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="checkout-heading-icon" aria-hidden="true"><MapPin className="h-5 w-5" /></span>
                    <h2 className="font-display text-xl font-semibold">{t('Delivery address', 'ڈیلیوری کا پتہ')}</h2>
                  </div>
                  {(addresses.length > 0 || addrQ.isError) && <Button className="min-h-11 shrink-0" variant="outline" size="sm" onClick={() => openAddress()}><Plus className="h-4 w-4" aria-hidden="true" /> {t('Add address', 'پتہ شامل کریں')}</Button>}
                </div>

                {addrQ.isError ? (
                  <Alert className="mt-4" tone="error" title="Could not load saved addresses">
                    <Button size="sm" variant="outline" onClick={() => void addrQ.refetch()}>Retry addresses</Button>
                  </Alert>
                ) : addrQ.isLoading ? null : addresses.length === 0 ? (
                  <div className="mt-5">
                    <EmptyState icon={MapPin} title={t('No address yet', 'ابھی کوئی پتہ نہیں')} description="Add a delivery address to place your order." action={<Button variant="primary" onClick={() => openAddress()}><Plus className="h-4 w-4" /> {t('Add address', 'پتہ شامل کریں')}</Button>} />
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    {addresses.map((a) => {
                      const active = selected === String(a.id)
                      return (
                        <label key={String(a.id)} data-selected={active}
                          className="checkout-choice flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors">
                          <input type="radio" name="address" value={String(a.id)} checked={active} onChange={() => setSelected(String(a.id))} className="mt-1 accent-[var(--action)]" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-[var(--text)]">{a.label || 'Address'}</p>
                              {a.is_default && <span className="rounded-full bg-[var(--surface-alt)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--muted)]">Default</span>}
                            </div>
                            <p className="mt-1 text-sm text-[var(--muted)]">{[a.address_line, a.area, a.city].filter(Boolean).join(', ')}</p>
                            {a.instructions && <p className="mt-1 text-sm text-[var(--muted)]">{t('Landmark or instructions', 'قریبی نشانی یا ہدایات')} · {a.instructions}</p>}
                          </div>
                          {active && <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--primary)]" aria-hidden="true" />}
                        </label>
                      )
                    })}
                    {selectedAddr && <Button variant="ghost" className="min-h-11" disabled={!!attempt} onClick={() => openAddress(selectedAddr)}>Edit selected address or pin</Button>}
                  </div>
                )}
              </section>

              <section className="surface p-4 sm:p-6">
                <div className="flex items-center gap-3">
                  <span className="checkout-heading-icon" aria-hidden="true"><Banknote className="h-5 w-5" /></span>
                  <div>
                    <h2 className="font-display text-xl font-semibold">{t('Payment method', 'ادائیگی کا طریقہ')}</h2>
                    <p className="mt-1 text-sm text-[var(--muted)]">{t('Cash on delivery', 'ڈیلیوری پر نقد ادائیگی')}</p>
                  </div>
                </div>
              </section>

              <section className="surface p-4 sm:p-6">
                <div className="flex items-start gap-3">
                  <div>
                    <h2 className="font-display text-xl font-semibold text-[var(--text)]">{t('Order note', 'آرڈر کا نوٹ')}</h2>
                    <p className="mt-1 text-sm text-[var(--muted)]">Any special instructions? (optional)</p>
                  </div>
                </div>
                <div className="mt-5">
                  <Textarea label={t('Note for the restaurant', 'ریسٹورنٹ کے لیے نوٹ')} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Less spicy, ring the bell, leave at door..." />
                </div>
              </section>
            </div>

            <section className="surface min-w-0 p-4 sm:p-6 lg:sticky lg:top-24" aria-label={t('Order summary', 'آرڈر کا خلاصہ')}>
              <h2 className="checkout-summary-title font-display text-2xl font-bold">{t('Order summary', 'آرڈر کا خلاصہ')}</h2>
              <details className="checkout-breakdown mb-4 border-b border-[var(--border)]">
                <summary className="cursor-pointer py-3 text-sm font-semibold">{t('Items in this order', 'اس آرڈر کی اشیا')}</summary>
                <ul className="mb-4 mt-1 divide-y divide-[var(--border)]">
                  {items.map(item => (
                    <li key={String(item.id)} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                      <span>{item.product_name || (typeof item.product === 'object' ? item.product.name : 'Item')} <span className="text-[var(--muted)]">× {item.quantity}</span></span>
                      <span className="shrink-0 font-medium">{formatMoney(item.line_total, cart.currency)}</span>
                    </li>
                  ))}
                </ul>
              </details>
              <OrderTotals cart={cart} />
              {cart.can_checkout === false && (
                <Alert className="mt-4" tone="warning" title="Checkout unavailable">
                  Review item availability or the minimum order in <Link to="/cart" className="font-semibold underline">your cart</Link>.
                </Alert>
              )}
              {selectedAddr && (
                <p className="mt-4 flex items-start gap-2 rounded-lg bg-[var(--surface-alt)] p-3 text-sm">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--secondary)]" aria-hidden="true" />
                  <span><strong>Deliver to</strong> {selectedAddr.recipient_name || selectedAddr.label}{' · '}{[selectedAddr.address_line, selectedAddr.area, selectedAddr.city].filter(Boolean).join(', ')}</span>
                </p>
              )}
              {!selectedAddr && addrQ.isSuccess && <p className="mt-3 text-sm text-[var(--muted)]">Add or select a delivery address to continue.</p>}
              {placeButton('mt-5 hidden w-full lg:inline-flex')}
            </section>
          </div>
        )}

        <Modal open={addrModal} onClose={() => { if (!createAddr.isPending) setAddrModal(false) }} title={editing ? t('Edit delivery address', 'ڈیلیوری پتہ تبدیل کریں') : t('Add delivery address', 'ڈیلیوری پتہ شامل کریں')} wide>
          <form className="space-y-4" onSubmit={event => {
            event.preventDefault()
            if (pin && !createAddr.isPending) createAddr.mutate()
          }}>
            {createAddr.isError && <Alert tone="error" title="Could not save this address">{getErrorMessage(createAddr.error)}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={t('Label', 'پتے کا نام')} maxLength={40} placeholder="Home, Office..." value={newAddr.label} onChange={(e) => setNewAddr((s) => ({ ...s, label: e.target.value }))} />
              <Input label={t('City', 'شہر')} required autoComplete="address-level2" maxLength={80} value={newAddr.city} onChange={(e) => setNewAddr((s) => ({ ...s, city: e.target.value }))} />
            </div>
            <Input label={t('Recipient name', 'وصول کنندہ کا نام')} autoComplete="name" maxLength={120} required value={newAddr.recipient_name} onChange={e => setNewAddr(s => ({...s, recipient_name: e.target.value}))} />
              <Input label={t('Recipient phone', 'وصول کنندہ کا فون')} required type="tel" autoComplete="tel" maxLength={16} placeholder="+923001234567" value={newAddr.phone} onChange={e => setNewAddr(s => ({...s, phone: e.target.value}))} />
              <Input label={t('Street address', 'گلی اور مکان کا پتہ')} required autoComplete="address-line1" maxLength={200} value={newAddr.address_line} onChange={(e) => setNewAddr((s) => ({ ...s, address_line: e.target.value }))} />
            <Input label={t('Area', 'علاقہ')} maxLength={200} value={newAddr.area} onChange={(e) => setNewAddr((s) => ({ ...s, area: e.target.value }))} />
            <Textarea label={t('Landmark or delivery instructions (optional)', 'قریبی نشانی یا ہدایات (اختیاری)')} maxLength={300} placeholder="e.g. Opposite the pharmacy, use gate 2" value={newAddr.instructions} onChange={(e) => setNewAddr((s) => ({ ...s, instructions: e.target.value }))} />
            <DeliveryLocationPicker value={pin} onChange={setPin} initialCenter={
              kitchen?.latitude != null && kitchen?.longitude != null
                ? { lat: Number(kitchen.latitude), lng: Number(kitchen.longitude) }
                : undefined
            } />
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" disabled={createAddr.isPending} onClick={() => setAddrModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" loading={createAddr.isPending} disabled={!newAddr.address_line.trim() || !newAddr.recipient_name.trim() || !newAddr.phone.trim() || !newAddr.city.trim() || !pin}>{t('Save address', 'پتہ محفوظ کریں')}</Button>
            </div>
          </form>
        </Modal>
      </div>
      {hasItems && <MobileOrderBar>
        <div className="min-w-0" aria-live="polite">
          <p className="text-xs font-medium text-[var(--muted)]">{t('Order total', 'آرڈر کی کل قیمت')}</p>
          <p className="font-display text-xl font-semibold tabular-nums">{formatMoney(cart.total, cart.currency)}</p>
        </div>
        {placeButton('shrink-0')}
      </MobileOrderBar>}
    </div>
  )
}
