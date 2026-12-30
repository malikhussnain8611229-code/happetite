import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { riderApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { DeliveryMessages } from '@/components/common/DeliveryMessages'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Select } from '@/components/ui/Select'
import { OrderStatusPill } from '@/components/ui/StatusPill'
import { Pagination } from '@/components/common/Pagination'
import { formatMoney, getErrorMessage } from '@/lib/utils'
import { config } from '@/lib/config'
import { useWebSocket } from '@/hooks/useWebSocket'
import type { Assignment } from '@/types/api'

const failureReasons = ['NO_ANSWER', 'CUSTOMER_UNAVAILABLE', 'CUSTOMER_REFUSED', 'INCORRECT_ADDRESS', 'CANNOT_LOCATE', 'OTHER']
const contactMethods = ['CALL', 'SMS', 'IN_APP', 'DOORBELL']
const contactOutcomes = ['NO_ANSWER', 'UNREACHABLE', 'ANSWERED']

type FormAction = 'reject' | 'complete' | 'fail' | 'contact'

function shareUrl(assignment: Assignment) {
  return `${config.wsBaseUrl}/ws/tracking/${encodeURIComponent(assignment.order_number)}/`
}

function LocationSharing({ assignment, onStop }: { assignment: Assignment; onStop: () => void }) {
  const [error, setError] = useState('')
  const [lastSent, setLastSent] = useState('')
  const [locationAttempt, setLocationAttempt] = useState(0)
  const { send } = useWebSocket(shareUrl(assignment), { enabled: !config.demoMode })
  useEffect(() => {
    if (!navigator.geolocation) return
    let active = true
    let lastTimestamp = 0
    const id = navigator.geolocation.watchPosition(position => {
      if (position.timestamp - lastTimestamp < 5500) return
      lastTimestamp = position.timestamp
      const location = {
        latitude: position.coords.latitude, longitude: position.coords.longitude,
        accuracy: position.coords.accuracy, recorded_at: new Date(position.timestamp).toISOString(),
      }
      const record = send({ type: 'location', ...location }) ? Promise.resolve() : riderApi.location(assignment.id, location)
      void record.then(() => {
        if (active) { setError(''); setLastSent(new Date().toLocaleTimeString()) }
      }).catch(err => { if (active) setError(getErrorMessage(err)) })
    }, err => setError(err.message), { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 })
    return () => { active = false; navigator.geolocation.clearWatch(id) }
  }, [assignment.id, locationAttempt, send])

  return <div className="my-3 space-y-2">
    <Alert tone={error || !navigator.geolocation ? 'error' : 'info'}>
      <p>{error || (!navigator.geolocation ? 'Location is unavailable on this device.' : lastSent ? 'Sharing your location' : 'Waiting for a GPS fix…')}</p>
      {lastSent && <p>Last sent at {lastSent}</p>}
    </Alert>
    <div className="flex flex-wrap gap-2">
      {error && navigator.geolocation && <Button variant="outline" onClick={() => { setError(''); setLocationAttempt(attempt => attempt + 1) }}>Retry GPS</Button>}
      <Button variant="outline" onClick={onStop}>Stop sharing location</Button>
    </div>
  </div>
}

export function RiderAssignmentsPage() {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [tracking, setTracking] = useState<Assignment['id'] | null>(null)
  const [modal, setModal] = useState<{ assignment: Assignment; action: FormAction } | null>(null)
  const [value, setValue] = useState('')
  const [method, setMethod] = useState('CALL')
  const [notes, setNotes] = useState('')
  const [success, setSuccess] = useState('')
  const q = useQuery({ queryKey: ['rider-assignments', page], queryFn: () => riderApi.assignments({ page }), refetchInterval: 10000 })
  const assignments = q.data?.results ?? []
  const refresh = () => Promise.all(
    ['rider-assignments', 'rider-history', 'rider'].map(key => cache.invalidateQueries({ queryKey: [key] })),
  )
  const change = useMutation({
    mutationFn: ({ assignment, status }: { assignment: Assignment; status: string }) =>
      status === 'accept' ? riderApi.acceptAssignment(assignment.id) : riderApi.updateDeliveryStatus(assignment.id, status),
    onSuccess: async () => { await refresh(); setSuccess('Assignment updated.') },
  })
  const submit = useMutation({
    mutationFn: async () => {
      if (!modal) return
      const { id } = modal.assignment
      switch (modal.action) {
        case 'reject': return riderApi.rejectAssignment(id, { reason: value })
        case 'complete': return riderApi.complete(id, value)
        case 'fail': return riderApi.fail(id, value, notes)
        case 'contact': return riderApi.contact(id, method, value)
      }
    },
    onSuccess: async () => { setModal(null); await refresh(); setSuccess('Assignment updated.') },
  })
  const open = (assignment: Assignment, action: FormAction, initial = '') => {
    setValue(initial); setNotes(''); setMethod('CALL'); setSuccess(''); submit.reset()
    setModal({ assignment, action })
  }
  const transition = (assignment: Assignment, status: string) => {
    setSuccess(''); change.mutate({ assignment, status })
  }

  return <div>
    <PageHeader title="Assignments" description="Accept jobs and update delivery progress." />
    <div className="mt-6 space-y-4">
      {success && <Alert tone="success">{success}</Alert>}
      {change.isError && <Alert tone="error">{getErrorMessage(change.error)}</Alert>}
      {q.isLoading && <Spinner label="Loading assignments..." />}
      {q.isError && <Alert tone="error">{getErrorMessage(q.error)}</Alert>}
      {q.isSuccess && !assignments.length && <EmptyState title="No active assignments" />}
      {assignments.map(a => {
        const status = a.deliveryStatus || (a.status === 'RIDER_ASSIGNED' ? 'ACCEPTED' : a.status)
        const isOnWay = status === 'ON_THE_WAY'
        const canTrack = ['ACCEPTED', 'PICKED_UP', 'ON_THE_WAY', 'RETURNING'].includes(status)
        const address = a.delivery_address
        const map = address?.latitude != null && address.longitude != null
          ? `https://www.google.com/maps/dir/?api=1&destination=${address.latitude},${address.longitude}` : null
        return <section key={a.id} className="surface p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-3"><h2 className="font-semibold">Order {a.order_number}</h2><OrderStatusPill status={a.status} /></div>
          <address className="mt-3 space-y-1 text-sm not-italic text-[var(--muted)]">
            {a.customer_name && <p>{a.customer_name} {a.customer_phone && <a className="ml-1 font-semibold underline" href={`tel:${a.customer_phone}`}>{a.customer_phone}</a>}</p>}
            {a.delivery_address_text && <p className="break-words">{a.delivery_address_text}</p>}
            {a.delivery_instructions && <p className="rounded-md bg-[var(--surface-alt)] px-3 py-2">{a.delivery_instructions}</p>}
          </address>
          {a.total != null && <p className="mt-3 font-semibold">Cash due {formatMoney(a.total)}</p>}
          <div className="my-4 grid gap-2 sm:flex sm:flex-wrap">
            {status === 'ASSIGNED' && <Button size="lg" onClick={() => transition(a, 'accept')} loading={change.isPending}>Accept</Button>}
            {status === 'ACCEPTED' && <Button size="lg" onClick={() => transition(a, 'PICKED_UP')} loading={change.isPending}>Pick up order</Button>}
            {status === 'PICKED_UP' && <Button size="lg" onClick={() => transition(a, 'ON_THE_WAY')} loading={change.isPending}>Start delivery</Button>}
            {isOnWay && !a.arrived_at && <Button size="lg" onClick={() => transition(a, 'ARRIVED')} loading={change.isPending}>Mark arrived</Button>}
            {isOnWay && a.arrived_at && <Button size="lg" onClick={() => open(a, 'complete')}>Complete with code</Button>}
            {status === 'FAILED' && <Button size="lg" onClick={() => transition(a, 'RETURNING_TO_RESTAURANT')} loading={change.isPending}>Start return</Button>}
            {status === 'RETURNING' && !a.returned_to_base_at && <Button size="lg" onClick={() => transition(a, 'RETURNED_TO_RESTAURANT')} loading={change.isPending}>Mark returned to restaurant</Button>}
          </div>
          <div className="my-3 grid gap-2 sm:flex sm:flex-wrap">
            {status === 'ASSIGNED' && <Button variant="outline" onClick={() => open(a, 'reject')}>Reject</Button>}
            {isOnWay && <>
              <Button variant="outline" onClick={() => open(a, 'contact', 'NO_ANSWER')}>Log contact attempt</Button>
              {!a.arrived_at && <Button variant="outline" onClick={() => open(a, 'complete')}>Complete with code</Button>}
              <Button variant="danger" onClick={() => open(a, 'fail', 'NO_ANSWER')}>Report failed delivery</Button>
            </>}
            {map && <a href={map} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center justify-center rounded-[var(--radius-btn)] border border-[var(--border)] px-4 text-sm font-semibold text-[var(--primary)] no-underline focus-visible:outline-2 focus-visible:outline-[var(--ring)]">Directions</a>}
            {canTrack && tracking !== a.id && <Button variant="outline" onClick={() => setTracking(a.id)}>Share live location</Button>}
          </div>
          {canTrack && tracking === a.id && <LocationSharing assignment={a} onStop={() => setTracking(null)} />}
          {isOnWay && <DeliveryMessages orderNumber={a.order_number} />}
        </section>
      })}
      {q.data && <Pagination page={page} onPageChange={setPage} hasNext={!!q.data.next} hasPrev={!!q.data.previous} />}
    </div>
    <Modal open={!!modal} onClose={() => setModal(null)} title={{ reject: 'Reject assignment', complete: 'Confirm delivery', fail: 'Report failed delivery', contact: 'Log contact attempt' }[modal?.action ?? 'complete']}>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); submit.mutate() }}>
        {modal?.action === 'contact' && <Select label="Method" value={method} onChange={e => setMethod(e.target.value)}>{contactMethods.map(option => <option key={option}>{option}</option>)}</Select>}
        {modal?.action === 'fail' || modal?.action === 'contact'
          ? <Select label={modal.action === 'fail' ? 'Reason' : 'Outcome'} value={value} onChange={e => setValue(e.target.value)}>{(modal.action === 'fail' ? failureReasons : contactOutcomes).map(option => <option key={option}>{option}</option>)}</Select>
          : <Input label={modal?.action === 'complete' ? 'Customer delivery code' : 'Reason'} value={value} required inputMode={modal?.action === 'complete' ? 'numeric' : undefined}
            maxLength={modal?.action === 'complete' ? 6 : 300} onChange={e => setValue(e.target.value)} />}
        {modal?.action === 'fail' && <Textarea label="Notes" value={notes} onChange={e => setNotes(e.target.value)} />}
        {submit.isError && <Alert tone="error">{getErrorMessage(submit.error)}</Alert>}
        <Button type="submit" disabled={!value.trim() || (modal?.action === 'complete' && !/^\d{6}$/.test(value))} loading={submit.isPending}>Submit</Button>
      </form>
    </Modal>
  </div>
}
