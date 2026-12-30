import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { getErrorMessage } from '@/lib/utils'

export function AdminRestaurantPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin-restaurant'], queryFn: adminApi.restaurant, retry: false })
  const [form, setForm] = useState<any>({})
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => { if (q.data) setForm({ ...q.data }) }, [q.data])

  const save = useMutation({
    mutationFn: () => adminApi.updateRestaurant({
      ...form, latitude: form.latitude || null, longitude: form.longitude || null,
      delivery_radius_km: form.delivery_radius_km || null,
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-restaurant'] }); qc.invalidateQueries({ queryKey: ['restaurant'] }); setMsg({ tone: 'success', text: 'Restaurant details saved.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const set = (k: string, v: any) => setForm((s: any) => ({ ...s, [k]: v }))

  return (
    <div>
      <PageHeader title="Restaurant" description="Manage restaurant profile and delivery settings." />
      <div className="mt-6 max-w-3xl">
        {q.isLoading && <Spinner label="Loading..." />}
        {q.isError && <Alert tone="error">Could not load restaurant settings.</Alert>}
        {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
        {q.data && (
          <div className="surface p-6 space-y-4">
            <Input label="Name" value={form.name || ''} onChange={(e) => set('name', e.target.value)} />
            <Textarea label="Description" value={form.description || ''} onChange={(e) => set('description', e.target.value)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Phone" value={form.phone || ''} onChange={(e) => set('phone', e.target.value)} />
              <Input label="Email" value={form.email || ''} onChange={(e) => set('email', e.target.value)} />
            </div>
            <Input label="Address" value={form.address || ''} onChange={(e) => set('address', e.target.value)} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Opening time" value={form.opening_time || ''} onChange={(e) => set('opening_time', e.target.value)} placeholder="09:00" />
              <Input label="Closing time" value={form.closing_time || ''} onChange={(e) => set('closing_time', e.target.value)} placeholder="23:00" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Delivery fee" type="number" min="0" step="0.01" value={form.delivery_fee ?? ''} onChange={(e) => set('delivery_fee', e.target.value)} />
              <Input label="Minimum order amount" type="number" min="0" step="0.01" value={form.min_order_amount ?? ''} onChange={(e) => set('min_order_amount', e.target.value)} />
            </div>
            <fieldset className="space-y-3 rounded-lg border border-[var(--border)] px-4 pb-4">
              <legend className="px-2 font-semibold">Delivery area</legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Kitchen latitude" type="number" step="0.000001" value={form.latitude ?? ''} onChange={e => set('latitude', e.target.value)} />
                <Input label="Kitchen longitude" type="number" step="0.000001" value={form.longitude ?? ''} onChange={e => set('longitude', e.target.value)} />
              </div>
              <Input label="Delivery radius (km)" type="number" min="0.01" step="0.01" value={form.delivery_radius_km ?? ''}
                hint="Straight-line distance from the kitchen. Leave blank if you do not use a radius." onChange={e => set('delivery_radius_km', e.target.value)} />
            </fieldset>
            <label className="flex items-center gap-2 text-sm text-[var(--text)]"><input type="checkbox" checked={!!form.is_open} onChange={(e) => set('is_open', e.target.checked)} className="accent-[var(--primary)]" /> Restaurant is open</label>
            <div className="pt-2"><Button onClick={() => { setMsg(null); save.mutate() }} loading={save.isPending}>Save changes</Button></div>
          </div>
        )}
      </div>
    </div>
  )
}
