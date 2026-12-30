import { useLanguage } from '@/app/language'
import { LocateFixed } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MapView } from '@/components/common/MapView'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'

type Pin = { lat: number; lng: number }
const defaultCenter = { lat: 31.5204, lng: 74.3587 }

export function DeliveryLocationPicker({ value, onChange, initialCenter }: {
  value: Pin | null; onChange: (pin: Pin) => void; initialCenter?: Pin
}) {
  const { t } = useLanguage()
  const [center, setCenter] = useState(value ?? initialCenter ?? defaultCenter)
  const [locating, setLocating] = useState(false)
  const [locationError, setLocationError] = useState('')
  const [tileError, setTileError] = useState(false)
  const [manual, setManual] = useState(false)
  const [coordinates, setCoordinates] = useState({ latitude: '', longitude: '' })
  const request = useRef(0)
  useEffect(() => () => { request.current += 1 }, [])

  const pick = (lat: number, lng: number) => {
    request.current += 1
    setLocating(false)
    setLocationError('')
    setCoordinates({ latitude: lat.toFixed(6), longitude: lng.toFixed(6) })
    onChange({ lat, lng })
  }

  const useLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Device location is unavailable. Tap the map to place the pin.')
      return
    }
    const current = ++request.current
    setLocationError('')
    setLocating(true)
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      if (current !== request.current) return
      const point = { lat: coords.latitude, lng: coords.longitude }
      setCenter(point)
      pick(point.lat, point.lng)
    }, () => {
      if (current !== request.current) return
      setLocating(false)
      setLocationError('Could not get your location. Check browser permissions or tap the map to place the pin.')
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 })
  }

  const setManualPin = () => {
    const lat = Number(coordinates.latitude)
    const lng = Number(coordinates.longitude)
    if (!coordinates.latitude.trim() || !coordinates.longitude.trim() ||
      !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      setLocationError('Enter a latitude from −90 to 90 and a longitude from −180 to 180.')
      return
    }
    setCenter({ lat, lng })
    pick(lat, lng)
  }

  return (
    <section aria-label="Delivery map pin">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">{t('Pin delivery location', 'ڈیلیوری کے لیے پن لگائیں')}</p>
        <Button type="button" variant="outline" size="sm" loading={locating} onClick={useLocation}>
          <LocateFixed className="h-4 w-4" aria-hidden="true" /> {t('Use my location', 'میری جگہ استعمال کریں')}
        </Button>
      </div>
      <p className="mb-2 text-sm text-[var(--muted)]">{t('Tap the map to place the pin or drag it to the delivery entrance.', 'پن لگانے کے لیے نقشے پر دبائیں یا اسے اپنے دروازے تک کھینچیں۔')}</p>
      <MapView className="h-64 overflow-hidden rounded-[14px] border border-[var(--border)]"
        center={center} onPick={pick} draggableMarker={value} onMarkerDrag={pick} onUnavailable={setTileError} />
      <button type="button" className="mt-2 min-h-11 text-sm font-semibold text-[var(--primary)] underline"
        aria-expanded={manual || tileError} onClick={() => setManual(!manual)} hidden={tileError}>
        {manual ? t('Hide coordinate fields', 'کوآرڈینیٹس چھپائیں') : t('Enter coordinates manually', 'کوآرڈینیٹس درج کریں')}
      </button>
      {(manual || tileError) && (
        <div className="mt-3 space-y-3 rounded-lg bg-[var(--surface-alt)] p-3">
          <p className="text-sm text-[var(--muted)]">Use device location, or paste the latitude and longitude of your entrance from your maps app.</p>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Latitude" inputMode="decimal" value={coordinates.latitude}
              onChange={event => setCoordinates(previous => ({ ...previous, latitude: event.target.value }))} />
            <Input label="Longitude" inputMode="decimal" value={coordinates.longitude}
              onChange={event => setCoordinates(previous => ({ ...previous, longitude: event.target.value }))} />
          </div>
          <Button type="button" variant="outline" size="sm" onClick={setManualPin}>{t('Set delivery pin', 'ڈیلیوری پن لگائیں')}</Button>
        </div>
      )}
      <p className="mt-2 text-sm text-[var(--muted)]" role="status">
        {locationError || (value ? `Pin: ${value.lat.toFixed(6)}, ${value.lng.toFixed(6)}` : t('Choose a pin to save this address.', 'پتہ محفوظ کرنے کے لیے پن لگائیں۔'))}
      </p>
    </section>
  )
}
