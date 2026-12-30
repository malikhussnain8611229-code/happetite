import { RiderOpeningsForm } from '@/components/common/RiderOpeningsForm'
import { api } from '@/api/client'
import { config } from '@/lib/config'
import { findOperation, RecordView, WorkflowForm } from '@/components/common/WorkflowForm'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { EmptyState } from '@/components/ui/EmptyState'
import { Button } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { Textarea } from '@/components/ui/Textarea'
import { Badge } from '@/components/ui/Badge'
import { getErrorMessage, formatDate } from '@/lib/utils'
import { Bike } from 'lucide-react'

export function AdminRiderApplicationsPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin-rider-apps'], queryFn: () => adminApi.riderApplications() })
  const [selectedId, setSelectedId] = useState<number | string | null>(null)
  const [action, setAction] = useState('')
  const detail = useQuery({
    queryKey: ['admin-rider-application', selectedId],
    queryFn: () => api.get<{ status: string; documents: { id: number; doc_type: string }[]; history: unknown }>(`/admin/rider-applications/${selectedId}/`),
    enabled: selectedId != null,
  })
  const [target, setTarget] = useState<any | null>(null)
  const [reason, setReason] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const review = useMutation({
    mutationFn: ({ id, status }: { id: string | number; status: string }) => status === 'APPROVED' ? adminApi.approveRiderApplication(id) : adminApi.rejectRiderApplication(id, { reason: reason || undefined }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-rider-apps'] }); setTarget(null); setReason(''); setMsg({ tone: 'success', text: 'Application updated.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const items = q.data?.results || []
  return (
    <div>
      <PageHeader title="Rider applications" description="Review rider documents and approve or reject applications." />
      <div className="mt-6 space-y-4">
        <RiderOpeningsForm />
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        {q.isLoading && <Spinner label="Loading applications..." />}
        {q.isError && <Alert tone="error">Could not load rider applications.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={Bike} title="No applications" description="Rider applications will appear here." />}
        {items.map((a: any) => (
          <div key={String(a.id)} className="surface p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-[var(--text)]">{a.rider_name || a.user_name || a.user?.name || a.user?.email || a.email || `Application #${a.id}`}</p>
                  <Badge tone={a.status === 'APPROVED' ? 'success' : a.status === 'REJECTED' ? 'danger' : 'warning'}>{a.status || 'PENDING'}</Badge>
                </div>
                <p className="mt-1 text-sm text-[var(--muted)]">{a.user?.email || a.email || ''}{a.created_at ? ` · ${formatDate(a.created_at)}` : ''}</p>
                {a.rejection_reason && <p className="mt-2 text-sm text-[var(--error)]">Reason: {a.rejection_reason}</p>}
                {a.document && <a href={a.document} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm font-medium text-[var(--primary)]">View document</a>}
              </div>
              <div className="flex flex-wrap gap-2">
                {!config.demoMode && <Button size="sm" variant="outline" onClick={() => { setSelectedId(a.id); setAction('') }}>Review application</Button>}
                {config.demoMode && a.status !== 'APPROVED' && <Button size="sm" onClick={() => review.mutate({ id: a.id, status: 'APPROVED' })} loading={review.isPending}>Approve</Button>}
                {config.demoMode && a.status !== 'REJECTED' && <Button size="sm" variant="danger" onClick={() => { setTarget(a); setReason(''); }}>Reject</Button>}
              </div>
            </div>
          </div>
        ))}
      </div>
      <Modal open={selectedId != null} onClose={() => setSelectedId(null)} title="Review rider application" wide>
        {detail.isLoading && <Spinner label="Loading application..." />}
        {detail.isError && <Alert tone="error">{getErrorMessage(detail.error)}</Alert>}
        {detail.data && selectedId != null && <div className="space-y-4">
          <RecordView data={detail.data} />
          <div className="flex flex-wrap gap-2">
            {detail.data.documents.map(document => <a className="underline" key={document.id} href={`${config.apiBaseUrl}/rider/documents/${document.id}/`}>Download {document.doc_type}</a>)}
          </div>
          <label className="block">Application action
            <select className="mt-2 block w-full rounded border p-2" value={action} onChange={event => setAction(event.target.value)}>
              <option value="">Select a step</option>
              {['start-review', 'request-documents', 'identity', 'verify-identity', 'approve', 'reject', 'suspend', 'reinstate'].map(step => <option key={step}>{step}</option>)}
            </select>
          </label>
          {action && <WorkflowForm key={action} operation={findOperation(action === 'identity' ? 'GET' : 'POST', `/admin/rider-applications/{id}/${action}/`)}
            fixed={{ id: selectedId }} showResult={action === 'identity'} onSuccess={() => {
              void qc.invalidateQueries({ queryKey: ['admin-rider-apps'] })
              void qc.invalidateQueries({ queryKey: ['admin-rider-application', selectedId] })
              void qc.invalidateQueries({ queryKey: ['rider-openings'] })
            }} />}
        </div>}
      </Modal>
      <Modal open={!!target} onClose={() => setTarget(null)} title="Reject application">
        <div className="space-y-4">
          <p className="text-sm text-[var(--muted)]">Provide a reason for rejection. The rider will see this.</p>
          <Textarea label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button><Button variant="danger" onClick={() => target && review.mutate({ id: target.id, status: 'REJECTED' })} loading={review.isPending}>Reject</Button></div>
        </div>
      </Modal>
    </div>
  )
}
