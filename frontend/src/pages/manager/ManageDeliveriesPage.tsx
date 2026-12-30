import { config } from "@/lib/config"
import { useWebSocket } from "@/hooks/useWebSocket"
import { useQuery } from '@tanstack/react-query'
import { managerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { MapView } from '@/components/common/MapView'
import { MapPin } from 'lucide-react'

export function ManageDeliveriesPage() {
  const q = useQuery({ queryKey: ['rider-locations'], queryFn: () => managerApi.riderLocations(), refetchInterval: 10000, retry: false })
  useWebSocket(`${config.wsBaseUrl}/ws/monitor/`, { enabled: !config.demoMode && q.isSuccess, onMessage: () => void q.refetch() })
  const data = q.data
  const locations = Array.isArray(data) ? data : (data?.results || [])
  const points = locations.map((r: any) => {
    const lat = Number(r.latitude ?? r.lat ?? r.location?.latitude)
    const lng = Number(r.longitude ?? r.lng ?? r.location?.longitude)
    if (Number.isNaN(lat) || Number.isNaN(lng)) return null
    return { lat, lng, label: r.rider_name || r.name || (r.order_number ? `Order ${r.order_number}` : 'Rider') }
  }).filter(Boolean) as { lat: number; lng: number; label: string }[]

  const center = points[0] || { lat: 24.8607, lng: 67.0011 }

  return (
    <div>
      <PageHeader title="Live delivery map" description="Track active rider locations in real time." />
      <div className="mt-6 space-y-4">
        {q.isLoading && <Spinner label="Loading rider locations..." />}
        {q.isError && <Alert tone="error">Could not load rider locations.</Alert>}
        {!q.isLoading && !q.isError && points.length === 0 && <EmptyState icon={MapPin} title="No active rider locations" description="Rider locations will appear here during active deliveries." />}
        <div className="surface overflow-hidden">
          <div className="h-[520px]">
            <MapView center={center} zoom={12} markers={points} />
          </div>
        </div>
        {points.length > 0 && <p className="text-sm text-[var(--muted)]">{points.length} active rider location{points.length === 1 ? '' : 's'}.</p>}
      </div>
    </div>
  )
}
