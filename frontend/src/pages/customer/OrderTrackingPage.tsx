import { ReorderButton } from '@/components/customer/ReorderButton'
import { useLanguage } from '@/app/language'
import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MapPin, Clock, Phone, Star, Check } from 'lucide-react'
import { ApiClientError } from '@/api/client'
import { customerApi } from '@/api/endpoints'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { DeliveryMessages } from '@/components/common/DeliveryMessages'
import { Textarea } from '@/components/ui/Textarea'
import { OrderStatusPill, PaymentStatusPill } from '@/components/ui/StatusPill'
import { MapView } from '@/components/common/MapView'
import { formatMoney, formatDate, getErrorMessage } from '@/lib/utils'
import { ORDER_STATUS_META } from '@/lib/constants'
import { config } from '@/lib/config'
import { useWebSocket } from '@/hooks/useWebSocket'
import type { OrderStatus } from '@/types/api'

const CUSTOMER_STATUS: Partial<Record<OrderStatus, string>> = {
  PENDING: 'Waiting for the restaurant to confirm your order',
  CONFIRMED: 'The restaurant accepted your order',
  PREPARING: 'The kitchen is preparing your order',
  READY_FOR_PICKUP: 'Your order is ready for pickup',
  RIDER_ASSIGNED: 'A rider has been assigned',
  PICKED_UP: 'Your rider has picked up your order',
  ON_THE_WAY: 'Your rider is on the way',
  DELIVERED: 'Your order was delivered',
}

const CUSTOMER_STATUS_UR: Partial<Record<OrderStatus, string>> = {
  PENDING: 'ریسٹورنٹ کی تصدیق کا انتظار ہے',
  CONFIRMED: 'ریسٹورنٹ نے آپ کا آرڈر قبول کر لیا ہے',
  PREPARING: 'آپ کا کھانا تیار کیا جا رہا ہے',
  READY_FOR_PICKUP: 'آپ کا کھانا لینے کے لیے تیار ہے',
  RIDER_ASSIGNED: 'آپ کے آرڈر کے لیے رائیڈر مقرر ہو گیا ہے',
  PICKED_UP: 'رائیڈر نے آپ کا آرڈر لے لیا ہے',
  ON_THE_WAY: 'آپ کا رائیڈر راستے میں ہے',
  DELIVERED: 'آپ کا آرڈر پہنچ گیا ہے',
}
const STAGES = [
  { label: 'Placed', ur: 'آرڈر موصول', statuses: ['PENDING'] },
  { label: 'Confirmed', ur: 'تصدیق ہو گئی', statuses: ['CONFIRMED'] },
  { label: 'Preparing', ur: 'تیاری میں', statuses: ['PREPARING', 'READY_FOR_PICKUP', 'RIDER_ASSIGNED'] },
  { label: 'Out for delivery', ur: 'راستے میں', statuses: ['PICKED_UP', 'ON_THE_WAY'] },
  { label: 'Delivered', ur: 'پہنچ گیا', statuses: ['DELIVERED'] },
]
const STOPPED = new Set(['REJECTED', 'CANCELLED_BY_CUSTOMER', 'CANCELLED_BY_RESTAURANT', 'CANCELLED_BY_ADMIN',
  'DELIVERY_FAILED', 'CUSTOMER_UNAVAILABLE', 'CUSTOMER_REFUSED', 'RETURNING_TO_RESTAURANT', 'RETURNED_TO_RESTAURANT'])
const TERMINAL = new Set([...STOPPED].filter(status => status !== 'RETURNING_TO_RESTAURANT').concat('DELIVERED'))
const isTerminal = (status?: string) => !!status && TERMINAL.has(status)
const stageOf = (status: OrderStatus) => STAGES.findIndex(stage => stage.statuses.includes(status))

function buildWsUrl(orderNumber: string) {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const base = config.wsBaseUrl || `${proto}//${window.location.host}`
  return `${base}/ws/tracking/${encodeURIComponent(orderNumber)}/`
}

export function OrderTrackingPage() {
  const { t } = useLanguage()
  const { orderNumber = '' } = useParams()
  const qc = useQueryClient()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [product, setProduct] = useState('')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const orderQ = useQuery({ queryKey: ['order', orderNumber], queryFn: () => customerApi.order(orderNumber), enabled: !!orderNumber, refetchInterval: query => isTerminal(query.state.data?.status) ? false : 8000 })
  const sharingStatuses = ["RIDER_ASSIGNED", "PICKED_UP", "ON_THE_WAY", "RETURNING_TO_RESTAURANT"]
  const trackingQ = useQuery({ queryKey: ['order-tracking', orderNumber], queryFn: () => customerApi.orderTracking(orderNumber), enabled: !!orderNumber && sharingStatuses.includes(orderQ.data?.status ?? ''), retry: false, refetchInterval: 8000 })

  const wsUrl = orderNumber ? buildWsUrl(orderNumber) : null
  const { status: wsStatus, lastMessage } = useWebSocket(wsUrl, { enabled: !!orderNumber && !config.demoMode && sharingStatuses.includes(orderQ.data?.status ?? '') })

  useEffect(() => {
    if (!lastMessage) return
    // Any message triggers refetch; backend may send full order or status update
    qc.invalidateQueries({ queryKey: ['order', orderNumber] })
    qc.invalidateQueries({ queryKey: ['order-tracking', orderNumber] })
  }, [lastMessage, qc, orderNumber])

  // Refetch when WS reconnects (status becomes open after closed)
  useEffect(() => {
    if (wsStatus === 'open') {
      qc.invalidateQueries({ queryKey: ['order', orderNumber] })
      qc.invalidateQueries({ queryKey: ['order-tracking', orderNumber] })
    }
  }, [wsStatus, qc, orderNumber])

  const cancelMut = useMutation({
    mutationFn: () => customerApi.cancelOrder(orderNumber, { reason }),
    onSuccess: () => { setCancelOpen(false); setMsg({ tone: 'success', text: 'Order cancelled.' }); qc.invalidateQueries({ queryKey: ['order', orderNumber] }); qc.invalidateQueries({ queryKey: ['orders'] }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const reviewMut = useMutation({
    mutationFn: () => customerApi.reviewOrder(orderNumber, { product: Number(product || orderQ.data?.items.find(item => item.product)?.product), rating, comment: comment || undefined }),
    onSuccess: () => { setReviewOpen(false); setComment(''); setMsg({ tone: 'success', text: 'Thank you for your review.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const order = orderQ.data
  const tracking = trackingQ.data
  const riderLoc = sharingStatuses.includes(order?.status ?? '') ? tracking?.rider_location : null
  const destination = tracking?.destination || (order?.latitude != null && order?.longitude != null ? { latitude: Number(order.latitude), longitude: Number(order.longitude) } : null)
  const canCancel = order && (order.can_cancel ?? ['PENDING', 'CONFIRMED'].includes(order.status))
  const sharingActive = sharingStatuses.includes(order?.status ?? '')
  const estimatedDelivery = tracking?.estimated_delivery_time || order?.estimated_delivery_time
  const isDelivered = order?.status === 'DELIVERED'
  const stopped = !!order && STOPPED.has(order.status)
  const history = useMemo(() => order?.status_history?.length
    ? order.status_history
    : [{ status: order?.status ?? 'PENDING', timestamp: order?.updated_at || order?.created_at || '' }],
    [order])
  const lastUpdate = history.at(-1)?.timestamp || order?.updated_at || order?.created_at
  const statusMessage = order
    ? t(CUSTOMER_STATUS[order.status] || ORDER_STATUS_META[order.status]?.label || order.status,
      CUSTOMER_STATUS_UR[order.status] || ORDER_STATUS_META[order.status]?.label || order.status)
    : ''
  const reachedStage = Math.max(0, ...history.map(entry => stageOf(entry.status)), order ? stageOf(order.status) : -1)
  const refresh = () => {
    void orderQ.refetch()
    if (sharingActive) void trackingQ.refetch()
  }

  if (orderQ.isLoading) return <div className="container-app py-10"><Spinner label="Loading order..." /></div>
  if (!order) {
    const notFound = orderQ.error instanceof ApiClientError && orderQ.error.status === 404
    return <div className="container-app py-10">
      <EmptyState title={notFound ? 'Order not found' : 'Could not load this order'}
        description={notFound ? 'Open your order list to find the correct order.' : 'Check your connection and try again.'}
        action={notFound ? <Link to="/orders" className="underline">Back to orders</Link> : <Button variant="outline" onClick={refresh}>Try again</Button>} />
    </div>
  }

  return (
    <div className="container-app py-8 sm:py-10">
      <Link to="/orders" className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-[var(--muted)] hover:text-[var(--text)] no-underline"><ArrowLeft className="h-4 w-4" /> Back to orders</Link>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--secondary)]">{t('Order tracking', 'آرڈر کی صورتحال')}</p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-[var(--text)] sm:text-4xl">Order {order.order_number}</h1>
          <p className="mt-2 text-[var(--muted)]">Placed {formatDate(order.created_at)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrderStatusPill status={order.status} />
          {order.payment_status && <span className="inline-flex items-center gap-1.5 text-xs text-[var(--muted)]">
            Cash payment <PaymentStatusPill status={order.payment_status} />
          </span>}
        </div>
      </div>

      {msg && <div className="mt-6"><Alert tone={msg.tone}>{msg.text}</Alert></div>}

          <section className="surface tracking-status-panel mt-7 p-5">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-xl font-semibold text-[var(--text)]">{t('Order status', 'آرڈر کی حالت')}</h2>
              <Button variant="outline" size="sm" loading={orderQ.isFetching} onClick={refresh}>{t('Refresh status', 'صورتحال تازہ کریں')}</Button>
            </div>
            <p className="tracking-status-text mt-3" role="status">{statusMessage}</p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {lastUpdate && <>Last status update <time dateTime={lastUpdate}>{formatDate(lastUpdate)}</time></>}
              {!isTerminal(order.status) && !config.demoMode && (wsStatus === 'open' ? ' · Live updates' : ' · Auto-refreshing')}
            </p>
            {orderQ.isRefetchError && <Alert className="mt-3" tone="warning">Updates are temporarily unavailable. Showing the last known status.</Alert>}
            {stopped && <Alert className="mt-3" tone="warning">
              {order.status === 'RETURNING_TO_RESTAURANT' ? 'The rider is returning the order to the restaurant.' : 'This order will not continue through the remaining delivery steps.'}
            </Alert>}
            <ol className="tracking-progress mt-5 grid gap-2 sm:grid-cols-5" aria-label="Delivery progress">
              {STAGES.map(({ label, ur }, i) => {
                const complete = i < reachedStage || (i === reachedStage && (stopped || isDelivered))
                const current = i === reachedStage && !stopped && !isDelivered
                return <li key={label} aria-current={current ? 'step' : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-lg border px-2 py-2 text-sm sm:flex-col sm:items-start ${current ? 'border-[var(--primary)] bg-[var(--primary-soft)] font-semibold' : 'border-[var(--border)]'}`}>
                  <span aria-hidden="true" className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--surface-alt)]">
                    {complete ? <Check className="h-4 w-4 text-[var(--secondary)]" /> : i + 1}
                  </span>
                  <span className="sr-only">{complete ? 'Completed: ' : current ? 'Current: ' : 'Upcoming: '}</span>{t(label, ur)}
                </li>
              })}
            </ol>
            <details className="mt-4 rounded-lg border border-[var(--border)] px-3 py-2 text-sm">
              <summary className="cursor-pointer font-semibold">{t('View status history', 'پچھلی صورتحال دیکھیں')}</summary>
              <ol className="mt-2 space-y-2">
                {[...history].reverse().map((entry, index) => (
                  <li key={`${entry.status}-${index}`} className="flex flex-wrap justify-between gap-1">
                    <span>{ORDER_STATUS_META[entry.status]?.label || entry.status}</span>
                    {entry.timestamp && <time dateTime={entry.timestamp} className="text-[var(--muted)]">{formatDate(entry.timestamp)}</time>}
                  </li>
                ))}
              </ol>
            </details>

            {estimatedDelivery && !isDelivered && !stopped && (
              <div className="mt-4 flex items-center gap-2 rounded-[10px] bg-[var(--surface-alt)] px-4 py-3 text-sm text-[var(--text)]">
                <Clock className="h-4 w-4 text-[var(--secondary)]" />
                <span>Estimated delivery: {formatDate(estimatedDelivery)}</span>
              </div>
            )}
          </section>

      <div className="mt-5 grid gap-5 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="space-y-6">
          {isDelivered && <section className="delivery-thanks surface flex flex-wrap items-center justify-between gap-4 p-5">
            <div><h2 className="font-display text-2xl font-semibold">{t('Thanks for ordering', 'آرڈر کرنے کا شکریہ')}</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">{t('Your meal has arrived. Enjoy!', 'آپ کا کھانا پہنچ گیا۔ لطف اٹھائیں!')}</p></div>
            <ReorderButton number={orderNumber} />
          </section>}

          {order.delivery_code && ['RIDER_ASSIGNED', 'PICKED_UP', 'ON_THE_WAY'].includes(order.status) && (
            <section className="surface handoff-card p-5">
              <p className="font-semibold">{t('Your delivery code', 'آپ کا ڈیلیوری کوڈ')}</p>
              <p className="mt-1 text-sm">{t('Share it with your rider when you receive the order.', 'آرڈر وصول کرتے وقت رائیڈر کو یہ کوڈ دیں۔')}</p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <strong dir="ltr" className="handoff-code">{order.delivery_code}</strong>
                {order.rider_phone && <a href={`tel:${order.rider_phone}`} className="inline-flex min-h-11 items-center gap-2 font-semibold underline underline-offset-4">
                  <Phone className="h-4 w-4" aria-hidden="true" /> {t('Call rider', 'رائیڈر کو کال کریں')}
                </a>}
              </div>
            </section>
          )}

          {(riderLoc || destination) && (
            <section className="surface p-5">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-xl font-semibold text-[var(--text)]">{t('Delivery map', 'ڈیلیوری کا نقشہ')}</h2>
                {sharingActive && <Button variant="outline" size="sm" loading={trackingQ.isFetching} onClick={() => void trackingQ.refetch()}>Refresh</Button>}
              </div>
              {sharingActive && <p className="mt-2 text-sm text-[var(--muted)]" role="status">
                {trackingQ.isError ? 'Rider location is temporarily unavailable. Try refreshing.'
                  : riderLoc?.is_stale ? `Last known location · ${formatDate(riderLoc.updated_at)}`
                  : riderLoc?.updated_at ? `Rider location updated ${formatDate(riderLoc.updated_at)}`
                  : 'Waiting for your rider to share a location.'}
              </p>}
              <div className="mt-4 h-[260px] sm:h-[320px] overflow-hidden rounded-[10px] border border-[var(--border)]">
                <MapView
                  center={{ lat: Number(riderLoc?.latitude ?? destination?.latitude ?? 24.8607), lng: Number(riderLoc?.longitude ?? destination?.longitude ?? 67.0011) }}
                  zoom={14}
                  markers={[
                    ...(riderLoc ? [{ lat: Number(riderLoc.latitude), lng: Number(riderLoc.longitude), label: 'Rider' }] : []),
                    ...(destination ? [{ lat: Number(destination.latitude), lng: Number(destination.longitude), label: 'Delivery address' }] : []),
                  ]}
                />
              </div>
            </section>
          )}

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold text-[var(--text)]">Items</h2>
            <div className="mt-4 divide-y divide-[var(--border)]">
              {order.items?.map((item, i) => (
                <div key={item.id ?? i} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <div>
                    <p className="font-medium text-[var(--text)]">{item.product_name}</p>
                    <p className="text-[var(--muted)]">Qty {item.quantity} · {formatMoney(item.unit_price as any)} each</p>
                  </div>
                  <p className="font-medium text-[var(--text)]">{formatMoney(item.line_total as any)}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-sm">
              <div className="flex justify-between"><span className="text-[var(--muted)]">Subtotal</span><span>{formatMoney(order.subtotal as any)}</span></div>
              <div className="flex justify-between"><span className="text-[var(--muted)]">Delivery</span><span>{formatMoney(order.delivery_fee as any)}</span></div>
              <div className="flex justify-between border-t border-[var(--border)] pt-3 text-base font-semibold"><span>Total</span><span>{formatMoney(order.total as any)}</span></div>
            </div>
          </section>
        </div>

        <div className="space-y-6">
          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold text-[var(--text)]">Delivery details</h2>
            <div className="mt-4 space-y-3 text-sm">
              {order.delivery_address_text && (
                <div className="flex gap-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--secondary)]" /><span className="text-[var(--muted)]">{order.delivery_address_text}</span></div>
              )}
              {typeof order.delivery_address === 'object' && order.delivery_address && (
                <div className="flex gap-3"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[var(--secondary)]" /><span className="text-[var(--muted)]">{[(order.delivery_address as any).address_line, (order.delivery_address as any).area, (order.delivery_address as any).city].filter(Boolean).join(', ')}</span></div>
              )}
              {order.rider_name && <div className="flex gap-3"><span className="text-[var(--muted)]">Rider:</span><span className="text-[var(--text)]">{order.rider_name}</span></div>}
              {order.rider_phone && <div className="flex gap-3"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-[var(--secondary)]" /><span className="text-[var(--muted)]">{order.rider_phone}</span></div>}
            </div>
          </section>

          <section className="surface p-5 space-y-3">
            <h2 className="font-display text-xl font-semibold text-[var(--text)]">Actions</h2>
            {canCancel && <Button variant="outline" block onClick={() => setCancelOpen(true)}>Cancel order</Button>}
            {isDelivered && <Button variant="secondary" block onClick={() => setReviewOpen(true)}><Star className="h-4 w-4" /> Leave a review</Button>}
            {!canCancel && !isDelivered && <p className="text-sm text-[var(--muted)]">No actions available for this order right now.</p>}
          </section>
        </div>
      </div>


      {order.rider_name && <DeliveryMessages orderNumber={orderNumber} />}
      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel order">
        <Textarea label="Cancellation reason" value={reason} onChange={event => setReason(event.target.value)} required />
        <p className="text-[var(--muted)]">Are you sure you want to cancel order {order.order_number}? This can only be done before preparation is too far along.</p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={() => setCancelOpen(false)}>Keep order</Button>
          <Button variant="danger" loading={cancelMut.isPending} disabled={!reason.trim()} onClick={() => cancelMut.mutate()}>Cancel order</Button>
        </div>
      </Modal>

      <Modal open={reviewOpen} onClose={() => setReviewOpen(false)} title="Leave a review">
        <Select label="Product" value={product || String(order.items.find(item => item.product)?.product ?? '')} onChange={event => setProduct(event.target.value)}>{order.items.filter(item => item.product).map(item => <option key={item.product} value={item.product!}>{item.product_name}</option>)}</Select>
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-sm font-medium text-[var(--text)]">Rating</p>
            <div className="flex gap-1">
              {[1,2,3,4,5].map((n) => (
                <button key={n} type="button" onClick={() => setRating(n)} className="p-1 text-[var(--warning)]" aria-label={`${n} star${n===1?'':'s'}`}>
                  <Star className={`h-7 w-7 ${n <= rating ? 'fill-current' : ''}`} />
                </button>
              ))}
            </div>
          </div>
          <Textarea label="Comment (optional)" value={comment} onChange={(e) => setComment(e.target.value)} placeholder="How was your order?" />
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setReviewOpen(false)}>Cancel</Button>
            <Button onClick={() => reviewMut.mutate()} loading={reviewMut.isPending}>Submit review</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
