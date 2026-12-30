import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet'
import L from 'leaflet'
import { cn } from '@/lib/utils'
import { useEffect, useState } from 'react'

// Fix default marker icons in bundlers
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
})

type Point = { lat: number; lng: number; label?: string }

function ClickHandler({ onPick }: { onPick?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      const point = e.latlng.wrap()
      onPick?.(point.lat, point.lng)
    },
  })
  return null
}

function MapViewport({ lat, lng }: Point) {
  const map = useMap()
  useEffect(() => {
    map.panTo([lat, lng], { animate: false })
  }, [lat, lng, map])
  useEffect(() => {
    let frame = 0
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const element = map.getContainer()
        if (element.clientWidth && element.clientHeight) {
          map.invalidateSize({ pan: false, debounceMoveend: true })
        }
      })
    })
    observer.observe(map.getContainer())
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [map])
  return null
}

const tileProviders = [
  {
    url: 'https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &middot; &copy; <a href="https://carto.com/attributions">CARTO</a>',
  },
  {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
]

function MapTiles({ onUnavailable }: { onUnavailable: (failed: boolean) => void }) {
  const [provider, setProvider] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  function advance() {
    if (provider + 1 < tileProviders.length) setProvider(provider + 1)
    else setFailed(true)
  }
  useEffect(() => {
    if (loaded || failed) return
    const timer = window.setTimeout(() => {
      if (provider + 1 < tileProviders.length) setProvider(provider + 1)
      else setFailed(true)
    }, 4500)
    return () => window.clearTimeout(timer)
  }, [attempt, provider, loaded, failed])
  useEffect(() => { onUnavailable(failed) }, [failed, onUnavailable])

  return (
    <>
      {!failed && <TileLayer key={`${provider}-${attempt}`} {...tileProviders[provider]}
        eventHandlers={{
          tileload: () => setLoaded(true),
          load: event => {
            const layer = event.target as L.TileLayer
            const hasImage = Array.from(layer.getContainer()?.querySelectorAll('img') ?? []).some(img => img.naturalWidth > 0)
            if (!hasImage) { setLoaded(false); advance() }
          },
        }} />}
      {failed && (
        <div className="absolute inset-x-3 top-3 z-[500] mx-auto max-w-64 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm shadow">
          Map imagery unavailable. <button type="button" className="font-semibold underline" onClick={() => {
            setProvider(0); setLoaded(false); setFailed(false); setAttempt(value => value + 1)
          }}>Reload map</button>
        </div>
      )}
    </>
  )
}

const ignoreTileStatus = () => {}

export function LeafletMap({
  center,
  zoom = 13,
  markers = [],
  onPick,
  className,
  draggableMarker,
  onMarkerDrag,
  onUnavailable = ignoreTileStatus,
}: {
  center: { lat: number; lng: number }
  zoom?: number
  markers?: Point[]
  onPick?: (lat: number, lng: number) => void
  className?: string
  draggableMarker?: Point | null
  onMarkerDrag?: (lat: number, lng: number) => void
  onUnavailable?: (failed: boolean) => void
}) {
  const c: [number, number] = [center.lat, center.lng]
  return (
    <div className={cn("h-full min-h-60 w-full", className)}>
      <MapContainer center={c} zoom={zoom} style={{ height: '100%', width: '100%', minHeight: 240 }} scrollWheelZoom={!onPick} doubleClickZoom={!onPick}>
        <MapTiles onUnavailable={onUnavailable} />
        <MapViewport lat={center.lat} lng={center.lng} />
        {onPick && <ClickHandler onPick={onPick} />}
        {markers.map((m, i) => (
          <Marker key={`${m.lat}-${m.lng}-${i}`} position={[m.lat, m.lng]}>
            {m.label && <Popup>{m.label}</Popup>}
          </Marker>
        ))}
        {draggableMarker && (
          <Marker
            position={[draggableMarker.lat, draggableMarker.lng]}
            draggable={!!onMarkerDrag}
            autoPan={!!onMarkerDrag}
            alt="Delivery location pin"
            eventHandlers={onMarkerDrag ? {
              dragend: (e) => {
                const pos = (e.target as L.Marker).getLatLng().wrap()
                onMarkerDrag(pos.lat, pos.lng)
              },
            } : undefined}
          >
            {draggableMarker.label && <Popup>{draggableMarker.label}</Popup>}
          </Marker>
        )}
      </MapContainer>
    </div>
  )
}
