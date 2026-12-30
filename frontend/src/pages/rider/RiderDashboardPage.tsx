import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bike, CheckCircle2, Clock, Navigation, Package, Power, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { riderApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { OrderStatusPill } from '@/components/ui/StatusPill'
import { PageSkeleton } from '@/components/ui/Spinner'
import { formatDate, formatMoney, getErrorMessage } from '@/lib/utils'
import type { Order } from '@/types/api'

export function RiderDashboardPage() {
  const qc = useQueryClient()
  const profileQ = useQuery({ queryKey: ['rider', 'me'], queryFn: riderApi.me, retry: false })
  const assignmentsQ = useQuery({ queryKey: ['rider', 'assignments'], queryFn: () => riderApi.assignments({ page: 1 }) as Promise<any>, retry: false })

  const toggleM = useMutation({
    mutationFn: riderApi.setAvailability,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['rider'] }) },
  })

  const rider = profileQ.data
  const available = rider?.is_available ?? false
  const assignments = ((assignmentsQ.data as any)?.results || []) as Order[]
  const active = assignments.filter((o) => !['DELIVERED', 'CANCELLED', 'FAILED_DELIVERY', 'RETURNED'].includes(o.status))
  const deliveredToday = assignments.filter((o) => o.status === 'DELIVERED').length


  return (
    <div>
      <PageHeader
        title="Rider dashboard"
        description="Manage your availability, accept assignments, and update delivery status in real time."
        action={
          <div className="flex gap-2">
            <Link to="/rider/assignments" className="no-underline"><Button variant="outline">Assignments</Button></Link>
            <Button onClick={() => toggleM.mutate(!available)} loading={toggleM.isPending} disabled={!rider?.is_approved} variant={available ? 'secondary' : 'primary'}>
              <Power className="h-4 w-4" /> {available ? 'Go offline' : 'Go online'}
            </Button>
          </div>
        }
      />

      {toggleM.isError && <Alert tone="error">{getErrorMessage(toggleM.error)}</Alert>}
      {profileQ.isError && <Alert tone="error">Could not load your rider profile.</Alert>}
      {rider && !rider.is_approved && <div className="mb-5"><Alert tone="warning" title="Rider approval required">
        <Link to="/rider/apply" className="font-semibold underline">Open your application</Link> to submit your details or check its status. You can go online once approved.
      </Alert></div>}
      {profileQ.isLoading ? <PageSkeleton lines={4} /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Card>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)]"><Power className="h-5 w-5" /></div>
              <div><p className="text-sm text-[var(--muted)]">Availability</p><p className="text-lg font-semibold text-[var(--text)]">{available ? 'Online' : 'Offline'}</p></div>
            </div>
          </Card>
          <Card>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--secondary-soft)] text-[var(--secondary)]"><Navigation className="h-5 w-5" /></div>
              <div><p className="text-sm text-[var(--muted)]">Active deliveries</p><p className="text-lg font-semibold text-[var(--text)]">{active.length}</p></div>
            </div>
          </Card>
          <Card>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--warning-soft)] text-[var(--warning)]"><CheckCircle2 className="h-5 w-5" /></div>
              <div><p className="text-sm text-[var(--muted)]">Delivered (loaded)</p><p className="text-lg font-semibold text-[var(--text)]">{deliveredToday}</p></div>
            </div>
          </Card>
          <Card>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--surface-alt)] text-[var(--text)]"><Wallet className="h-5 w-5" /></div>
              <div><p className="text-sm text-[var(--muted)]">Earnings</p><p className="text-lg font-semibold text-[var(--text)]">{rider?.total_earnings != null ? formatMoney(rider.total_earnings) : '—'}</p></div>
            </div>
          </Card>
        </div>
      )}

      <div className="mt-8 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl font-semibold text-[var(--text)]">Active assignments</h2>
            <Link to="/rider/assignments" className="text-sm font-semibold text-[var(--primary)] no-underline hover:underline">View all</Link>
          </div>
          {assignmentsQ.isLoading && <PageSkeleton lines={5} />}
          {assignmentsQ.isError && <Alert tone="error">Could not load assignments.</Alert>}
          {!assignmentsQ.isLoading && active.length === 0 && (
            <Card>
              <div className="py-8 text-center">
                <Bike className="h-10 w-10 text-[var(--muted)] mx-auto mb-3" />
                <p className="font-medium text-[var(--text)]">No active assignments</p>
                <p className="mt-1 text-sm text-[var(--muted)]">When the manager assigns an order, it will appear here.</p>
              </div>
            </Card>
          )}
          <div className="space-y-4">
            {active.map((o) => {
              const id = (o.order_number || o.id) as string | number
              return (
                <div key={String(id)} className="surface p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-3">
                        <p className="font-display text-xl font-semibold text-[var(--text)]">#{String(o.order_number || o.id).slice(-8).toUpperCase()}</p>
                        <OrderStatusPill status={o.status as any} />
                      </div>
                      <p className="mt-2 text-sm text-[var(--muted)]"><Clock className="inline h-4 w-4 mr-1" />{o.created_at ? formatDate(o.created_at) : '—'}</p>
                      <p className="mt-1 text-sm text-[var(--muted)]"><Package className="inline h-4 w-4 mr-1" />{o.items?.length || 0} item(s) · {formatMoney(o.total)}</p>
                      {o.delivery_address_text && <p className="mt-2 text-sm text-[var(--text)]"><span className="text-[var(--muted)]">Deliver to:</span> {o.delivery_address_text}</p>}
                    </div>
                    <Link className="underline" to="/rider/assignments">Open assignment</Link>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="space-y-4">
          <Card>
            <h3 className="font-display text-xl font-semibold text-[var(--text)]">How rider flow works</h3>
            <ol className="mt-4 space-y-3 text-sm text-[var(--muted)]">
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-semibold">1</span><span>Submit your application and wait for approval.</span></li>
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-semibold">2</span><span>Go online to receive assignments.</span></li>
              <li className="flex gap-3"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--primary-soft)] text-[var(--primary)] font-semibold">3</span><span>Pick up the order, start delivery, and mark delivered.</span></li>
            </ol>
            <div className="mt-5">
              <Link to="/rider/apply" className="no-underline"><Button variant="outline" block>Rider application</Button></Link>
            </div>
          </Card>
          <Card>
            <h3 className="font-display text-xl font-semibold text-[var(--text)]">Quick links</h3>
            <div className="mt-4 flex flex-col gap-2">
              <Link to="/rider/history" className="text-sm font-medium text-[var(--primary)] no-underline hover:underline">Delivery history</Link>
              <Link to="/rider/performance" className="text-sm font-medium text-[var(--primary)] no-underline hover:underline">Performance</Link>
              <Link to="/rider/earnings" className="text-sm font-medium text-[var(--primary)] no-underline hover:underline">Earnings</Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
