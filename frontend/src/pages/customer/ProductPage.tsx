import { useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Minus, Plus, ShoppingBag, Star } from 'lucide-react'
import { catalogApi, customerApi } from '@/api/endpoints'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { formatMoney, getErrorMessage, formatDate } from '@/lib/utils'
import { DishFacts, DishPhoto } from '@/components/customer/DishContent'
import { DishSuggestions } from '@/components/customer/DishSuggestions'
import { useLanguage } from '@/app/language'
import type { Product } from '@/types/api'
import { useAuth } from '@/app/auth'

export function ProductPage() {
  const { t, language } = useLanguage()
  const { productId = '' } = useParams()
  const qc = useQueryClient()
  const { isAuthenticated, hasRole } = useAuth()
  const [qty, setQty] = useState(1)
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const productQ = useQuery({ queryKey: ['product', productId], queryFn: () => catalogApi.product(productId), enabled: !!productId })
  const reviewsQ = useQuery({ queryKey: ['product-reviews', productId], queryFn: () => catalogApi.productReviews(productId), enabled: !!productId, retry: false })

  const addMut = useMutation({
    mutationFn: ({ product, quantity }: { product: Product; quantity: number }) => customerApi.addCartItem({ product: product.id, quantity }),
    onSuccess: (_data, { product }) => {
      setMsg({ tone: 'success', text: t(`${product.name} added to your cart.`, 'کھانا کارٹ میں شامل ہو گیا۔') })
      return qc.invalidateQueries({ queryKey: ['cart'] })
    },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const p = productQ.data
  const price = p ? (p.discounted_price ?? p.price) : null
  const hasDiscount = p && p.discounted_price != null && String(p.discounted_price) !== String(p.price)
  const reviews = reviewsQ.data?.results || []

  if (productQ.isLoading) return <div className="container-app py-10"><Spinner label="Loading item..." /></div>
  if (productQ.isError || !p) return (
    <div className="container-app py-10">
      <EmptyState title="Item not found" description="This menu item could not be loaded." action={<Link to="/menu" className="no-underline"><Button variant="outline">{t('Back to menu', 'مینو پر واپس جائیں')}</Button></Link>} />
    </div>
  )

  const name = language === 'ur' ? p.name_ur || p.name : p.name
  const description = language === 'ur' ? p.description_ur || p.description : p.description
  const canOrder = isAuthenticated && hasRole('CUSTOMER')

  return (
    <div className="dish-page">
      <div className="container-app py-8 sm:py-10">
        <Link to="/menu" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-[var(--muted)] hover:text-[var(--primary)] transition-colors">
          <ArrowLeft className="h-4 w-4" /> {t('Back to menu', 'مینو پر واپس جائیں')}
        </Link>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12 lg:items-start">
          <DishPhoto product={p} priority className="product-photo aspect-[4/3] self-start" />
          <div className="py-1 animate-fade-up delay-1">
            {p.category_name && <p className="section-kicker">{p.category_name}</p>}
            <h1 className="mt-3 font-display text-4xl font-bold text-[var(--text)] sm:text-5xl">{name}</h1>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3">
                <span className="font-display text-3xl font-bold text-[var(--primary)]">{formatMoney(price as any)}</span>
                {hasDiscount && <span className="text-xl text-[var(--muted)] line-through">{formatMoney(p.price as any)}</span>}
              </div>
              {p.average_rating != null && <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--warning-soft)] px-3 py-1.5 text-sm font-semibold text-[var(--warning)]">
                <Star className="h-4 w-4 fill-[var(--highlight)] text-[var(--highlight)]" /> {Number(p.average_rating).toFixed(1)} rating
              </span>}
            </div>

            {(p.is_available === false || p.in_stock === false) && (
              <div className="mt-5"><Alert tone="warning">{t('This dish is currently unavailable.', 'یہ کھانا ابھی دستیاب نہیں۔')}</Alert></div>
            )}
            {description && <p className="mt-6 text-[1.02rem] leading-8 text-[var(--muted)] whitespace-pre-line">{description}</p>}

            <div className="mt-5"><DishFacts product={p} full /></div>

            {msg?.tone === 'error' && <div className="mt-6"><Alert tone={msg.tone}>{msg.text}</Alert></div>}

            <div className="mt-8 rounded-[20px] border border-[var(--border)] bg-[var(--surface)] p-5 shadow-sm">
              <p className="text-sm font-semibold text-[var(--muted)] mb-4">{t('Quantity', 'مقدار')}</p>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="inline-flex items-center self-start rounded-[14px] border border-[var(--border)] bg-[var(--surface-alt)] p-1">
                  <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--primary)] hover:shadow-sm transition-all disabled:opacity-40" aria-label="Decrease quantity" onClick={() => setQty((q) => Math.max(1, q - 1))} disabled={qty <= 1}><Minus className="h-4 w-4" /></button>
                  <span className="min-w-12 text-center text-base font-bold text-[var(--text)]" aria-live="polite">{qty}</span>
                  <button type="button" className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--primary)] hover:shadow-sm transition-all" aria-label="Increase quantity" disabled={qty >= 50} onClick={() => setQty((q) => q + 1)}><Plus className="h-4 w-4" /></button>
                </div>

                {canOrder ? (
                  <Button size="lg" variant="primary" onClick={() => addMut.mutate({ product: p, quantity: qty })} loading={addMut.isPending} disabled={(p.is_available === false || p.in_stock === false)} className="sm:flex-1">
                    <ShoppingBag className="h-4 w-4" /> {t('Add to cart', 'کارٹ میں شامل کریں')} · {formatMoney((Number(price || 0) * qty) as any)}
                  </Button>
                ) : (
                  <Link to="/login" state={{ from: { pathname: `/menu/${productId}` } }} className="no-underline sm:flex-1">
                    <Button size="lg" variant="primary" block><ShoppingBag className="h-4 w-4" />{t('Sign in to order', 'آرڈر کے لیے سائن اِن کریں')}</Button>
                  </Link>
                )}
              </div>
              {canOrder && msg?.tone === 'success' && (
                <div className="mt-4 flex items-center justify-between gap-4 rounded-xl bg-[var(--primary-soft)] px-4 py-3">
                  <p role="status" className="text-sm font-medium text-[var(--primary)]">{msg.text}</p>
                  <Link to="/cart" className="text-sm font-bold text-[var(--secondary)] no-underline hover:underline">{t('View cart', 'کارٹ دیکھیں')}</Link>
                </div>
              )}
            </div>
            <DishSuggestions product={p} onAdd={canOrder ? item => addMut.mutate({ product: item, quantity: 1 }) : undefined}
              busy={addMut.isPending} />
          </div>
        </div>

        <div className="mt-16 border-t border-[var(--border)] pt-10">
          <div className="flex items-end justify-between gap-4 mb-6">
            <div>
              <span className="section-kicker">Reviews</span>
              <h2 className="mt-3 font-display text-3xl font-bold text-[var(--text)]">{t('What customers say', 'گاہکوں کی آرا')}</h2>
            </div>
          </div>
          {reviewsQ.isLoading && <div className="mt-4"><Spinner label="Loading reviews..." /></div>}
          {!reviewsQ.isLoading && reviews.length === 0 && (
            <div className="rounded-[20px] border border-dashed border-[var(--border)] bg-[var(--surface-alt)] p-8 text-center">
              <p className="text-[var(--muted)]">No reviews yet. Be the first to share your experience!</p>
            </div>
          )}
          {reviews.length > 0 && (
            <div className="grid gap-4 sm:grid-cols-2">
              {reviews.map((r) => (
                <div key={String(r.id)} className="surface p-5 hover-lift">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--primary-soft)] text-sm font-bold text-[var(--primary)]">
                        {(r.user_name || 'C').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-semibold text-[var(--text)]">{r.user_name || 'Customer'}</p>
                        <p className="text-xs text-[var(--muted)]">{formatDate(r.created_at)}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 text-[var(--highlight)]" aria-label={`Rating ${r.rating} out of 5`}>
                      {Array.from({ length: 5 }).map((_, i) => <Star key={i} className={`h-4 w-4 ${i < r.rating ? 'fill-current' : 'text-[var(--border)]'}`} />)}
                    </div>
                  </div>
                  {r.comment && <p className="mt-4 text-sm leading-relaxed text-[var(--muted)]">{r.comment}</p>}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
