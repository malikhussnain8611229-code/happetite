import { findOperation, WorkflowForm } from '@/components/common/WorkflowForm'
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
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { getErrorMessage, formatDate } from '@/lib/utils'
import { AlertTriangle } from 'lucide-react'

export function ManageFailedDeliveriesPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['manage-failed-deliveries'], queryFn: () => managerApi.failedDeliveries(), retry: false })
  const [decisionId, setDecisionId] = useState<number | null>(null)
  const [target, setTarget] = useState<any | null>(null)
  const [foodCondition, setFoodCondition] = useState('INTACT')
  const [disposition, setDisposition] = useState('RESTOCK')
  const [notes, setNotes] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const receive = useMutation({
    mutationFn: () => managerApi.receiveReturn(target.delivery, { food_condition: foodCondition, disposition, resolution: notes }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manage-failed-deliveries'] }); setTarget(null); setNotes(''); setMsg({ tone: 'success', text: 'Return received.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const items = ((q.data as any)?.results || []) as any[]
  return (
    <div>
      <PageHeader title="Failed deliveries" description="Review failed deliveries and record returned food." />
      <div className="mt-6 space-y-4">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}
        {q.isLoading && <Spinner label="Loading..." />}
        {q.isError && <Alert tone="error">Could not load failed deliveries.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={AlertTriangle} title="No failed deliveries" description="Failed delivery reports will appear here." />}
        {items.map((item: any, i) => (
          <div key={item.id ?? i} className="surface p-5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="font-medium text-[var(--text)]">Order {item.order_number || item.order || '—'}</p>
              <p className="mt-1 text-sm text-[var(--muted)]">{item.reason || item.status || 'Failed delivery'}{item.created_at ? ` · ${formatDate(item.created_at)}` : ''}</p>
              {item.notes && <p className="mt-2 text-sm text-[var(--muted)]">{item.notes}</p>}
            </div>
            {item.decision === "PENDING" && !config.demoMode && <Button variant="outline" size="sm" onClick={() => setDecisionId(item.delivery)}>Review failure</Button>}
            {item.decision === "RETURN" && !item.return_confirmed_at && <Button variant="outline" size="sm" onClick={() => { setTarget(item); setFoodCondition('INTACT'); setDisposition('RESTOCK'); setNotes('') }}>Receive return</Button>}
          </div>
        ))}
      </div>
      <Modal open={decisionId != null} onClose={() => setDecisionId(null)} title="Decide next delivery step">{decisionId != null && <WorkflowForm operation={findOperation("POST", "/staff/deliveries/{id}/decide/")} fixed={{ id: decisionId }} showResult={false} buttonText="Save decision" onSuccess={() => setDecisionId(null)} />}</Modal>
      <Modal open={!!target} onClose={() => setTarget(null)} title="Receive return">
        <div className="space-y-4">
          <Select label="Food condition" value={foodCondition} onChange={(e) => setFoodCondition(e.target.value)}>
            <option value="INTACT">Intact</option>
            <option value="DAMAGED">Damaged</option>
            <option value="SPOILED">Spoiled</option>
          </Select>
          <Select label="Disposition" value={disposition} onChange={(e) => setDisposition(e.target.value)}>
            <option value="RESTOCK">Restock</option>
            <option value="DISCARD">Discard</option>
          </Select>
          <Textarea label="Resolution" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setTarget(null)}>Cancel</Button><Button onClick={() => receive.mutate()} loading={receive.isPending} disabled={!notes.trim()}>Save</Button></div>
        </div>
      </Modal>
    </div>
  )
}
