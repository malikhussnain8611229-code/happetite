import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Clock, MapPin } from 'lucide-react'
import { catalogApi } from '@/api/endpoints'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { Modal } from '@/components/ui/Modal'
import { DeliveryLocationPicker } from './DeliveryLocationPicker'
import { useLanguage } from '@/app/language'
import { formatMoney, getErrorMessage } from '@/lib/utils'
import type { Restaurant } from '@/types/api'

export function DeliveryAreaCheck({ restaurant }: { restaurant?: Restaurant }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null)
  const coverage = useMutation({ mutationFn: catalogApi.deliveryArea })
  const hours = restaurant?.opening_time && restaurant.closing_time &&
    `${restaurant.opening_time.slice(0, 5)}–${restaurant.closing_time.slice(0, 5)}`
  const kitchen = restaurant?.latitude != null && restaurant.longitude != null
    ? { lat: Number(restaurant.latitude), lng: Number(restaurant.longitude) } : undefined
  return <>
    <div className="delivery-ribbon flex flex-wrap items-center gap-x-5 gap-y-2">
      <Button className="min-h-11" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <MapPin className="h-4 w-4" aria-hidden="true" /> {t('Check delivery area', 'ڈیلیوری کا علاقہ چیک کریں')}
      </Button>
      {hours && <span className="inline-flex items-center gap-1.5 text-sm"><Clock className="h-4 w-4" aria-hidden="true" /><span dir="ltr">{hours}</span></span>}
      {restaurant?.delivery_fee != null && <span className="text-sm">{t('Delivery fee', 'ڈیلیوری فیس')} <strong>{formatMoney(restaurant.delivery_fee, restaurant.currency ?? undefined)}</strong></span>}
      {Number(restaurant?.free_delivery_threshold) > 0 && <span className="text-sm">{t('Free delivery from', 'اس رقم سے مفت ڈیلیوری')} {formatMoney(restaurant?.free_delivery_threshold, restaurant?.currency ?? undefined)}</span>}
      {Number(restaurant?.min_order_amount) > 0 && <span className="text-sm">{t('Minimum order', 'کم از کم آرڈر')} {formatMoney(restaurant?.min_order_amount, restaurant?.currency ?? undefined)}</span>}
    </div>
    <Modal open={open} onClose={() => setOpen(false)} title={t('Check your delivery address', 'اپنا ڈیلیوری پتہ چیک کریں')} wide>
      <div className="space-y-4">
        <p className="text-sm text-[var(--muted)]">{t('Place a pin at your entrance to check coverage before adding dishes.', 'کھانے شامل کرنے سے پہلے اپنے دروازے پر پن لگائیں۔')}</p>
        <DeliveryLocationPicker value={pin} initialCenter={kitchen} onChange={point => { coverage.reset(); setPin(point) }} />
        {coverage.isError && <Alert tone="error">{getErrorMessage(coverage.error)}</Alert>}
        {coverage.data && <div role="status">
          {coverage.data.radius_configured && !coverage.data.in_area
            ? <Alert tone="warning">{t('This pin is outside our delivery area.', 'یہ جگہ ہماری ڈیلیوری کے علاقے سے باہر ہے۔')}</Alert>
            : <Alert tone="success">{coverage.data.radius_configured
              ? t('This pin is within our delivery area.', 'یہ جگہ ہماری ڈیلیوری کے علاقے میں ہے۔')
              : t('The kitchen has no distance limit set. Add your full address at checkout.', 'ریسٹورنٹ نے فاصلے کی حد مقرر نہیں کی۔ چیک آؤٹ پر مکمل پتہ دیں۔')}</Alert>}
          {!coverage.data.accepting_orders && <Alert className="mt-2" tone="info">{t('The kitchen is currently taking a break from orders.', 'ریسٹورنٹ اس وقت آرڈر نہیں لے رہا۔')}</Alert>}
        </div>}
        <Button loading={coverage.isPending} disabled={!pin} onClick={() => pin && coverage.mutate(pin)}>{t('Check this pin', 'اس جگہ کو چیک کریں')}</Button>
      </div>
    </Modal>
  </>
}
