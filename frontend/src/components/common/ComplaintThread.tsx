import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { useAuth } from '@/app/auth'
import { config } from '@/lib/config'
import { Alert } from '@/components/ui/Alert'
import { Spinner } from '@/components/ui/Spinner'
import { findOperation, WorkflowForm, words } from './WorkflowForm'
import { formatDate, getErrorMessage } from '@/lib/utils'

type ComplaintDetails = {
  status: string
  attachments: { id: number }[]
  messages: { id: number; body: string; author_role: string; is_internal: boolean; created_at: string }[]
  history?: { new_status: string; created_at: string; note: string }[]
}

export function ComplaintThread({ id }: { id: number | string }) {
  const { user, hasPermission } = useAuth()
  const q = useQuery({ queryKey: ['complaint-detail', id], queryFn: () => api.get<ComplaintDetails>(`/complaints/${id}/`) })
  if (q.isLoading) return <Spinner label="Loading complaint..." />
  if (!q.data) return <Alert tone="error">{getErrorMessage(q.error)}</Alert>
  const canReply = user?.role === 'CUSTOMER' || hasPermission('manage_complaints')
  return <section className="space-y-4">
    {q.data.attachments.map(attachment => <a className="block underline" key={attachment.id} href={`${config.apiBaseUrl}/complaints/${id}/attachments/${attachment.id}/`}>Download attachment {attachment.id}</a>)}
    {q.data.messages.map(message => <div key={message.id} className="rounded border border-[var(--border)] p-3">
      <p className="text-sm text-[var(--muted)]">{words(message.author_role)} · {formatDate(message.created_at)}{message.is_internal ? ' · Internal' : ''}</p>
      <p>{message.body}</p>
    </div>)}
    {!!q.data.history?.length && <details><summary>Complaint history</summary>
      {q.data.history.map((entry, index) => <p key={index} className="text-sm">{formatDate(entry.created_at)} · {words(entry.new_status)} {entry.note}</p>)}
    </details>}
    {canReply && q.data.status !== 'CLOSED' && <WorkflowForm
      operation={findOperation('POST', '/complaints/{id}/messages/')}
      fixed={user?.role === 'CUSTOMER' ? { id, is_internal: 'false' } : { id }} showResult={false} buttonText="Send reply" />}
    {hasPermission('manage_complaints') && <details><summary>Assign complaint</summary>
      <WorkflowForm operation={findOperation('POST', '/complaints/{id}/assign/')} fixed={{ id }} showResult={false} buttonText="Assign manager" />
    </details>}
  </section>
}
