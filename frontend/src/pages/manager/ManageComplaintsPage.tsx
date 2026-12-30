import { ComplaintThread } from '@/components/common/ComplaintThread'
import { config } from '@/lib/config'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { managerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { Select } from '@/components/ui/Select'
import { Badge } from '@/components/ui/Badge'
import { formatDate, getErrorMessage } from '@/lib/utils'
import { MessageSquareWarning } from 'lucide-react'

export function ManageComplaintsPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['manage-complaints'], queryFn: () => managerApi.complaints() })
  const [thread, setThread] = useState<number | string | null>(null)
  const [target, setTarget] = useState<any | null>(null)
  const [status, setStatus] = useState('UNDER_REVIEW')
  const [response, setResponse] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const update = useMutation({
    mutationFn: () => managerApi.updateComplaint(target.id, { status, response: response || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manage-complaints'] }); setTarget(null); setResponse(''); setMsg({ tone: 'success', text: 'Complaint updated.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const items = ((q.data as any)?.results || []) as any[]
  return (
    <div>
      <PageHeader title="Complaints" description="Review and respond to customer complaints." />
      <div className="mt-6 space-y-4">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        {q.isLoading && <Spinner label="Loading complaints..." />}
        {q.isError && <Alert tone="error">Could not load complaints.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={MessageSquareWarning} title="No complaints" description="Customer complaints will appear here." />}
        {items.map((c: any) => (
          <div key={String(c.id)} className="surface p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-[var(--text)]">{c.subject}</p>
                  {c.status && <Badge tone={String(c.status).toLowerCase().includes('resolv') ? 'success' : 'warning'}>{c.status}</Badge>}
                </div>
                <p className="mt-1 text-xs text-[var(--muted)]">{formatDate(c.created_at)}{c.order_number ? ` · Order ${c.order_number}` : ''}</p>
                <p className="mt-2 text-sm text-[var(--muted)] whitespace-pre-line">{c.description}</p>
                {c.response && <p className="mt-3 text-sm text-[var(--text)]"><span className="font-medium">Response:</span> {c.response}</p>}
              </div>
              {!config.demoMode && <Button variant="outline" size="sm" onClick={() => setThread(c.id)}>Open complaint</Button>}
              <Button variant="outline" size="sm" onClick={() => { setTarget(c); setStatus(c.status || 'UNDER_REVIEW'); setResponse(c.response || ''); }}>Update</Button>
            </div>
          </div>
        ))}
      </div>
      <Modal open={thread != null} onClose={() => setThread(null)} title="Complaint details" wide>{thread != null && <ComplaintThread id={thread} />}</Modal>
      <Modal open={!!target} onClose={() => setTarget(null)} title="Update complaint">
        <div className="space-y-4">
          <Select label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="OPEN">Open</option>
            <option value="UNDER_REVIEW">In review</option>
            <option value="WAITING_FOR_CUSTOMER">Waiting for customer</option>
            <option value="REJECTED">Rejected</option>
            <option value="RESOLVED">Resolved</option>
            <option value="CLOSED">Closed</option>
          </Select>
          <Textarea label="Response" value={response} onChange={(e) => setResponse(e.target.value)} />
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button><Button onClick={() => update.mutate()} loading={update.isPending}>Save</Button></div>
        </div>
      </Modal>
    </div>
  )
}
