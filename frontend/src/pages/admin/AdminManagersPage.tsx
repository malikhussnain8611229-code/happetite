import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { getErrorMessage } from '@/lib/utils'
import { UserCircle, Plus } from 'lucide-react'

const DEFAULT_PERMS = ['manage_orders', 'assign_riders', 'view_tracking', 'manage_products', 'manage_inventory', 'manage_complaints']
const PERMS = ['manage_orders', 'assign_riders', 'view_tracking', 'manage_products', 'manage_categories', 'manage_inventory', 'manage_payments', 'manage_complaints', 'manage_announcements', 'view_reports']

export function AdminManagersPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin-managers'], queryFn: () => adminApi.managers() })
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<any | null>(null)
  const [form, setForm] = useState({ first_name: '', last_name: '', email: '', phone: '', password: '' })
  const [perms, setPerms] = useState<string[]>([])
  const [err, setErr] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const save = useMutation({
    mutationFn: () => {
      const body: any = { ...form, permissions: perms }
      if (editing && !body.password) delete body.password
      return editing ? adminApi.updateManager(editing.id, body) : adminApi.createManager(body)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-managers'] }); setOpen(false); setMsg({ tone: 'success', text: 'Manager saved.' }) },
    onError: (e) => setErr(getErrorMessage(e)),
  })

  const openCreate = () => { setEditing(null); setForm({ first_name: '', last_name: '', email: '', phone: '', password: '' }); setPerms(DEFAULT_PERMS); setErr(null); setOpen(true) }
  const openEdit = (m: any) => { setEditing(m); setForm({ first_name: m.first_name || '', last_name: m.last_name || '', email: m.email || '', phone: m.phone || '', password: '' }); setPerms(Array.isArray(m.permissions) ? m.permissions : []); setErr(null); setOpen(true) }
  const togglePerm = (p: string) => setPerms((prev) => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])

  const items = q.data?.results || []
  return (
    <div>
      <PageHeader title="Managers" description="Create manager accounts with the email they’ll use to sign in, and set their permissions." action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add manager</Button>} />
      <div className="mt-6 space-y-4">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        {q.isLoading && <Spinner label="Loading managers..." />}
        {q.isError && <Alert tone="error">Could not load managers.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={UserCircle} title="No managers" description="Add a manager to help run operations." action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add manager</Button>} />}
        {items.map((m: any) => (
          <div key={String(m.id)} className="surface p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-medium text-[var(--text)]">{m.name || [m.first_name, m.last_name].filter(Boolean).join(' ') || m.email}</p>
              <p className="text-sm text-[var(--muted)]">{m.email}</p>
              {Array.isArray(m.permissions) && m.permissions.length > 0 && <p className="mt-2 text-xs text-[var(--muted)]">{m.permissions.length} permissions</p>}
            </div>
            <Button variant="outline" size="sm" onClick={() => openEdit(m)}>Edit</Button>
          </div>
        ))}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit manager' : 'Add manager'} wide>
        <div className="space-y-4">
          {err && <Alert tone="error">{err}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="First name" value={form.first_name} onChange={(e) => setForm(s => ({...s, first_name: e.target.value}))} />
            <Input label="Last name" value={form.last_name} onChange={(e) => setForm(s => ({...s, last_name: e.target.value}))} />
          </div>
          <Input label="Email" disabled={!!editing} type="email" value={form.email} onChange={(e) => setForm(s => ({...s, email: e.target.value}))} />
          <Input label="Phone" type="tel" value={form.phone} onChange={e => setForm(s => ({ ...s, phone: e.target.value }))} />
          {!editing && <Input label="Initial password" autoComplete="new-password" type="password" value={form.password} onChange={e => setForm(s => ({ ...s, password: e.target.value }))} />}
          <div>
            <p className="mb-2 text-sm font-medium text-[var(--text)]">Permissions</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {PERMS.map((p) => (
                <label key={p} className="flex items-center gap-2 text-sm text-[var(--muted)]">
                  <input type="checkbox" checked={perms.includes(p)} onChange={() => togglePerm(p)} className="accent-[var(--primary)]" />
                  <span>{p}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { setErr(null); save.mutate() }} loading={save.isPending} disabled={!form.phone.trim() || !form.email.trim() || (!editing && !form.password)}>Save</Button></div>
        </div>
      </Modal>
    </div>
  )
}
