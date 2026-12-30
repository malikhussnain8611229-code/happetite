import type { User } from "@/types/api"
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { Pagination } from '@/components/common/Pagination'
import { getErrorMessage } from '@/lib/utils'
import { Plus, Users } from 'lucide-react'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { ApiClientError, getFieldError } from '@/api/client'
import { config } from '@/lib/config'

export function AdminUsersPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [addingRider, setAddingRider] = useState(false)
  const createRider = useMutation({
    mutationFn: adminApi.createRider,
    onSuccess: async (rider) => {
      setAddingRider(false)
      setPage(1)
      setMsg({ tone: 'success', text: `Rider account created for ${rider.email}. Share the initial password privately. The rider can now sign in and submit an application.` })
      await qc.invalidateQueries({ queryKey: ['admin-users'] })
    },
  })
  const submitRider = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    createRider.mutate({
      full_name: String(form.get('full_name')).trim(),
      email: String(form.get('email')).trim(),
      phone: String(form.get('phone')).trim(),
      password: String(form.get('password')),
    })
  }
  const riderError = (field: string) => createRider.error instanceof ApiClientError ? getFieldError(createRider.error.data, field) : undefined
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const q = useQuery({ queryKey: ['admin-users', page], queryFn: () => adminApi.users({ page }) })
  const toggle = useMutation({
    mutationFn: ({ id, is_active, role }: { id: string | number; is_active: boolean; role: User['role'] }) => adminApi.updateUser(id, { is_active }, role),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); setMsg({ tone: 'success', text: 'User updated.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })
  const items = q.data?.results || []
  return (
    <div>
      <PageHeader title="Users" description="Manage customer, manager and rider accounts." action={
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/managers" className="inline-flex min-h-10 items-center rounded-[var(--radius-btn)] border border-[var(--border)] px-3 text-sm font-semibold text-[var(--text)] no-underline hover:bg-[var(--surface-alt)]">Manage managers</Link>
          {!config.demoMode && <Button onClick={() => { createRider.reset(); setAddingRider(true) }}><Plus className="h-4 w-4" aria-hidden="true" /> Add rider</Button>}
        </div>
      } />
      <div className="mt-6 space-y-4">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        {q.isLoading && <Spinner label="Loading users..." />}
        {q.isError && <Alert tone="error">Could not load users.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={Users} title="No users found" description="Registered accounts will appear here." />}
        {items.length > 0 && (
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--surface-alt)] text-[var(--muted)]"><tr><th className="px-4 py-3 font-medium">Name</th><th className="px-4 py-3 font-medium">Email</th><th className="px-4 py-3 font-medium">Role</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Action</th></tr></thead>
              <tbody className="divide-y divide-[var(--border)]">
                {items.map((u: any) => (
                  <tr key={String(u.id)}>
                    <td className="px-4 py-3 text-[var(--text)]">{u.name || [u.first_name, u.last_name].filter(Boolean).join(' ') || '—'}</td>
                    <td className="px-4 py-3 text-[var(--muted)]">{u.email}</td>
                    <td className="px-4 py-3 text-[var(--muted)]">{u.role}</td>
                    <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${u.is_active === false ? 'bg-[var(--surface-alt)] text-[var(--muted)]' : 'bg-[#EAF8F1] text-[var(--success)]'}`}>{u.is_active === false ? 'Inactive' : 'Active'}</span></td>
                    <td className="px-4 py-3"><Button size="sm" variant="outline" onClick={() => toggle.mutate({ id: u.id, role: u.role, is_active: u.is_active === false })} loading={toggle.isPending}>{u.is_active === false ? 'Activate' : 'Deactivate'}</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <Pagination page={page} hasPrev={!!q.data?.previous || page > 1} hasNext={!!(q.data as any)?.next} onPageChange={setPage} />
      </div>
      <Modal open={addingRider} onClose={() => { if (!createRider.isPending) { createRider.reset(); setAddingRider(false) } }} title="Add rider">
        <form onSubmit={submitRider} className="space-y-4">
          <p className="text-sm text-[var(--muted)]">Use an email the rider can access. They’ll sign in with that email and their initial password, then submit their documents for review.</p>
          {createRider.error && !['full_name', 'email', 'phone', 'password'].some(riderError) && <Alert tone="error">{getErrorMessage(createRider.error)}</Alert>}
          <Input name="full_name" label="Full name" required maxLength={120} error={riderError('full_name')} />
          <Input name="email" label="Rider email" type="email" required error={riderError('email')} />
          <Input name="phone" label="Phone" type="tel" required placeholder="+923001234567" maxLength={16} error={riderError('phone')} />
          <Input name="password" label="Initial password" type="password" autoComplete="new-password" required minLength={8} maxLength={128} error={riderError('password')} />
          <Button type="submit" loading={createRider.isPending}>Create rider account</Button>
        </form>
      </Modal>
    </div>
  )
}
