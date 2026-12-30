import { ComplaintThread } from '@/components/common/ComplaintThread'
import { config } from '@/lib/config'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { MessageSquareWarning, Plus } from 'lucide-react'
import { customerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Modal } from '@/components/ui/Modal'
import { Select } from '@/components/ui/Select'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { formatDate, getErrorMessage } from '@/lib/utils'
import { Badge } from '@/components/ui/Badge'

export function ComplaintsPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['complaints'], queryFn: () => customerApi.complaints() })
  const [thread, setThread] = useState<number | string | null>(null)
  const [open, setOpen] = useState(false)
  const [subject, setSubject] = useState('OTHER')
  const [description, setDescription] = useState('')
  const [orderNumber, setOrderNumber] = useState('')
  const [images, setImages] = useState<File[]>([])
  const [err, setErr] = useState<string | null>(null)

  const create = useMutation({
    mutationFn: () => {
      const fd = new FormData()
      fd.append('category', subject)
      fd.append('description', description)
      if (orderNumber) fd.append('order_number', orderNumber)
      for (const image of images) fd.append('images', image)
      return customerApi.createComplaint(fd)
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['complaints'] }); setOpen(false); setSubject('OTHER'); setDescription(''); setOrderNumber(''); setImages([]); setErr(null) },
    onError: (e) => setErr(getErrorMessage(e)),
  })

  const items = q.data?.results || []

  return (
    <div className="container-app py-8 sm:py-10">
      <PageHeader title="Complaints" description="Report an issue and track its resolution." action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New complaint</Button>} />
      <div className="mt-8 space-y-4">
        {q.isLoading && <Spinner label="Loading complaints..." />}
        {q.isError && <Alert tone="error">Could not load complaints.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && (
          <EmptyState icon={MessageSquareWarning} title="No complaints" description="If something goes wrong with an order, you can report it here." action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New complaint</Button>} />
        )}
        {items.map((c) => (
          <div key={String(c.id)} className="surface p-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-[var(--text)]">{c.subject}</p>
                  {c.status && <Badge tone={c.status.toLowerCase().includes('resolv') ? 'success' : c.status.toLowerCase().includes('open') ? 'warning' : 'neutral'}>{c.status}</Badge>}
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(c.created_at)}{c.order_number ? ` · Order ${c.order_number}` : ''}</p>
              </div>
            </div>
            <p className="mt-3 text-sm text-[var(--muted)] whitespace-pre-line">{c.description}</p>
            {!config.demoMode && <Button size="sm" variant="outline" onClick={() => setThread(c.id)}>Open complaint</Button>}
            {c.image && <a href={c.image} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm text-[var(--primary)]">View attachment</a>}
            {c.response && (
              <div className="mt-4 rounded-[10px] bg-[var(--surface-alt)] p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[var(--muted)]">Response</p>
                <p className="mt-2 text-sm text-[var(--text)] whitespace-pre-line">{c.response}</p>
              </div>
            )}
          </div>
        ))}
      </div>

      <Modal open={thread != null} onClose={() => setThread(null)} title="Complaint details" wide>{thread != null && <ComplaintThread id={thread} />}</Modal>
      <Modal open={open} onClose={() => setOpen(false)} title="New complaint">
        <div className="space-y-4">
          {err && <Alert tone="error">{err}</Alert>}
          <Select label="Category" value={subject} onChange={e => setSubject(e.target.value)}>{['INCORRECT_ORDER', 'MISSING_ITEMS', 'FOOD_QUALITY', 'LATE_DELIVERY', 'RIDER_BEHAVIOUR', 'PAYMENT', 'OTHER'].map(category => <option key={category}>{category}</option>)}</Select>
          <Input label="Order number (optional)" value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="e.g. ORD-123" />
          <Textarea label="Description" required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Describe the issue..." />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--text)]">Images (up to 3)</label>
            <input type="file" multiple accept="image/*" onChange={(e) => setImages(Array.from(e.target.files ?? []).slice(0, 3))} className="block w-full text-sm text-[var(--muted)] file:mr-3 file:rounded-[8px] file:border file:border-[var(--border)] file:bg-[var(--surface)] file:px-3 file:py-2 file:text-sm file:font-medium file:text-[var(--text)]" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={() => { setErr(null); create.mutate() }} loading={create.isPending} disabled={!subject.trim() || !description.trim()}>Submit complaint</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
