import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { managerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { getErrorMessage, formatDate } from '@/lib/utils'
import { Megaphone, Plus } from 'lucide-react'

export function ManageAnnouncementsPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['manage-announcements'], queryFn: () => managerApi.announcements() })
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<any | null>(null)
  const [title, setTitle] = useState('')
  const [message, setMessage] = useState('')
  const [isActive, setIsActive] = useState(true)
  const [err, setErr] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: () => editing ? managerApi.updateAnnouncement(editing.id, { title, message, is_active: isActive }) : managerApi.createAnnouncement({ title, message, is_active: isActive }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manage-announcements'] }); qc.invalidateQueries({ queryKey: ['announcements'] }); setOpen(false); },
    onError: (e) => setErr(getErrorMessage(e)),
  })

  const items = ((q.data as any)?.results || []) as any[]
  return (
    <div>
      <PageHeader title="Announcements" description="Share updates with customers." action={<Button onClick={() => { setEditing(null); setTitle(''); setMessage(''); setIsActive(true); setErr(null); setOpen(true) }}><Plus className="h-4 w-4" /> New announcement</Button>} />
      <div className="mt-6 space-y-4">
        {q.isLoading && <Spinner label="Loading announcements..." />}
        {q.isError && <Alert tone="error">Could not load announcements.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={Megaphone} title="No announcements" description="Create an announcement to notify customers." />}
        {items.map((a: any) => (
          <div key={String(a.id)} className="surface p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium text-[var(--text)]">{a.title}</p>
                {a.is_active === false && <span className="text-xs text-[var(--muted)]">(Inactive)</span>}
              </div>
              <p className="mt-1 text-sm text-[var(--muted)] whitespace-pre-line">{a.message}</p>
              {a.created_at && <p className="mt-2 text-xs text-[var(--muted)]">{formatDate(a.created_at)}</p>}
            </div>
            <Button variant="outline" size="sm" onClick={() => { setEditing(a); setTitle(a.title || ''); setMessage(a.message || ''); setIsActive(a.is_active !== false); setErr(null); setOpen(true) }}>Edit</Button>
          </div>
        ))}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit announcement' : 'New announcement'}>
        <div className="space-y-4">
          {err && <Alert tone="error">{err}</Alert>}
          <Input label="Title" required value={title} onChange={(e) => setTitle(e.target.value)} />
          <Textarea label="Message" required value={message} onChange={(e) => setMessage(e.target.value)} />
          <label className="flex items-center gap-2 text-sm text-[var(--text)]"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="accent-[var(--primary)]" /> Active</label>
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { setErr(null); save.mutate() }} loading={save.isPending} disabled={!title.trim() || !message.trim()}>Save</Button></div>
        </div>
      </Modal>
    </div>
  )
}
