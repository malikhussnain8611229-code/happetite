import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MapPin, Plus, Pencil, Trash2 } from 'lucide-react'
import { customerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { DeliveryLocationPicker } from '@/components/customer/DeliveryLocationPicker'
import { getErrorMessage } from '@/lib/utils'
import type { Address } from '@/types/api'

const empty = { label: '', recipient_name: '', phone: '', address_line: '', area: '', city: '', instructions: '', is_default: false }

export function AddressesPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['addresses'], queryFn: customerApi.addresses })
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Address | null>(null)
  const [form, setForm] = useState(empty)
  const [pin, setPin] = useState<{ lat: number; lng: number } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | number | null>(null)

  const save = useMutation({
    mutationFn: () => {
      const body = { ...form, latitude: pin?.lat ?? null, longitude: pin?.lng ?? null }
      return editing ? customerApi.updateAddress(editing.id, body) : customerApi.createAddress(body)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['addresses'] }); close() },
    onError: (e) => setErr(getErrorMessage(e)),
  })
  const del = useMutation({
    mutationFn: (id: string | number) => customerApi.deleteAddress(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['addresses'] }); setDeleteId(null) },
    onError: (e) => setErr(getErrorMessage(e)),
  })

  const openCreate = () => { setEditing(null); setForm(empty); setPin(null); setErr(null); setModalOpen(true) }
  const openEdit = (a: Address) => {
    setEditing(a)
    setForm({ label: a.label || '', recipient_name: a.recipient_name || '', phone: a.phone || '', address_line: a.address_line || '', area: a.area || '', city: a.city || '', instructions: a.instructions || '', is_default: !!a.is_default })
    const lat = typeof a.latitude === 'string' ? parseFloat(a.latitude) : a.latitude
    const lng = typeof a.longitude === 'string' ? parseFloat(a.longitude) : a.longitude
    setPin(lat != null && lng != null && !Number.isNaN(lat) && !Number.isNaN(lng) ? { lat, lng } : null)
    setErr(null); setModalOpen(true)
  }
  const close = () => { setModalOpen(false); setEditing(null); setErr(null) }

  const addresses = q.data?.results || []

  return (
    <div className="container-app py-8 sm:py-10">
      <PageHeader title="Delivery addresses" description="Manage where your orders are delivered." action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add address</Button>} />
      <div className="mt-8">
        {err && !modalOpen && <div className="mb-4"><Alert tone="error">{err}</Alert></div>}
        {q.isLoading && <Spinner label="Loading addresses..." />}
        {q.isError && <Alert tone="error">Could not load addresses.</Alert>}
        {!q.isLoading && !q.isError && addresses.length === 0 && (
          <EmptyState icon={MapPin} title="No addresses saved" description="Add a delivery address to make checkout faster." action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add address</Button>} />
        )}
        {addresses.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-2">
            {addresses.map((a) => (
              <div key={String(a.id)} className="surface p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-medium text-[var(--text)]">{a.label || 'Address'}</p>
                      {a.is_default && <span className="rounded-full bg-[var(--secondary-soft)] px-2 py-0.5 text-xs font-medium text-[var(--secondary)]">Default</span>}
                    </div>
                    <p className="mt-2 text-sm text-[var(--muted)]">{[a.address_line, a.area, a.city].filter(Boolean).join(', ')}</p>
                    {a.instructions && <p className="mt-2 text-sm text-[var(--muted)]">Note: {a.instructions}</p>}
                  </div>
                  <div className="flex gap-1">
                    <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]" aria-label="Edit address" onClick={() => openEdit(a)}><Pencil className="h-4 w-4" /></button>
                    <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[#FDEBEC] hover:text-[var(--error)]" aria-label="Delete address" onClick={() => setDeleteId(a.id)}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={close} title={editing ? 'Edit address' : 'Add address'} wide>
        <div className="space-y-4">
          {err && <Alert tone="error">{err}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Label" placeholder="Home, Office..." value={form.label} onChange={(e) => setForm((s) => ({ ...s, label: e.target.value }))} />
            <Input label="City" value={form.city} onChange={(e) => setForm((s) => ({ ...s, city: e.target.value }))} />
          </div>
          <Input label="Recipient name" required value={form.recipient_name} onChange={e => setForm(s => ({...s, recipient_name: e.target.value}))} />
              <Input label="Recipient phone" required type="tel" value={form.phone} onChange={e => setForm(s => ({...s, phone: e.target.value}))} />
              <Input label="Address line" required value={form.address_line} onChange={(e) => setForm((s) => ({ ...s, address_line: e.target.value }))} />
          <Input label="Area" value={form.area} onChange={(e) => setForm((s) => ({ ...s, area: e.target.value }))} />
          <Textarea label="Delivery instructions (optional)" value={form.instructions} onChange={(e) => setForm((s) => ({ ...s, instructions: e.target.value }))} />
          <label className="flex items-center gap-2 text-sm text-[var(--text)]">
            <input type="checkbox" checked={form.is_default} onChange={(e) => setForm((s) => ({ ...s, is_default: e.target.checked }))} className="accent-[var(--primary)]" />
            Set as default address
          </label>
          <DeliveryLocationPicker value={pin} onChange={setPin} />
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!form.address_line.trim() || !form.recipient_name.trim() || !form.phone.trim() || !form.city.trim() || !pin}>Save address</Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={deleteId != null} onClose={() => setDeleteId(null)} onConfirm={() => deleteId != null && del.mutate(deleteId)} title="Delete address" message="This address will be removed from your account." confirmLabel="Delete" loading={del.isPending} />
    </div>
  )
}
