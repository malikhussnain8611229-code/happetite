import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeCheck } from 'lucide-react'
import { managerApi } from '@/api/endpoints'
import { useAuth } from '@/app/auth'
import { PageHeader } from '@/components/common/PageHeader'
import { Pagination } from '@/components/common/Pagination'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { Input } from '@/components/ui/Input'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { PaymentStatusPill } from '@/components/ui/StatusPill'
import { Textarea } from '@/components/ui/Textarea'
import { config } from '@/lib/config'
import { formatMoney, formatDate, getErrorMessage } from '@/lib/utils'
import type { Payment } from '@/types/api'

type PaymentAction = 'verify' | 'refund'

function refundableCents(payment: Payment) {
  return Math.max(0, Math.round(Number(payment.amount_collected ?? 0) * 100) -
    Math.round(Number(payment.amount_refunded ?? 0) * 100))
}

export function ManagePaymentsPage() {
  const qc = useQueryClient()
  const { hasPermission } = useAuth()
  const canManage = config.demoMode || hasPermission('manage_payments')
  const [page, setPage] = useState(1)
  const [action, setAction] = useState<{ type: PaymentAction; payment: Payment } | null>(null)
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [success, setSuccess] = useState('')
  const q = useQuery({ queryKey: ['manage-payments', page], queryFn: () => managerApi.payments({ page }) })

  const save = useMutation({
    mutationFn: ({ type, payment }: { type: PaymentAction; payment: Payment }) => type === 'verify'
      ? managerApi.verifyPayment(payment.id, { amount_received: amount, note: note.trim() })
      : managerApi.refundPayment(payment.id, { amount, reason: note.trim() }),
    onSuccess: async (_result, { type }) => {
      await qc.invalidateQueries({ queryKey: ['manage-payments'] })
      await qc.invalidateQueries({ queryKey: ['payments'] })
      setAction(null)
      setSuccess(type === 'verify' ? 'Cash collection verified.' : 'Cash refund recorded.')
    },
  })

  function open(type: PaymentAction, payment: Payment) {
    save.reset()
    setSuccess('')
    setNote('')
    setAmount(type === 'verify' ? String(payment.amount_collected ?? payment.amount) : '')
    setAction({ type, payment })
  }

  const refund = action?.type === 'refund'
  const limit = action && refund ? (refundableCents(action.payment) / 100).toFixed(2) : undefined
  const needsNote = refund || (!!action && amount !== '' && Number(amount) !== Number(action.payment.amount))
  const validAmount = /^\d+(\.\d{1,2})?$/.test(amount) &&
    (limit == null || (Number(amount) > 0 && Number(amount) <= Number(limit)))

  return (
    <div>
      <PageHeader title="Payments" description="Review cash collections and record refunds." />
      <div className="mt-6 space-y-4">
        {success && <Alert tone="success">{success}</Alert>}
        {q.isLoading && <Spinner label="Loading payments..." />}
        {q.isError && <Alert tone="error" title="Could not load payments"><Button variant="outline" size="sm" onClick={() => void q.refetch()}>Try again</Button></Alert>}
        {q.isSuccess && q.data.results.length === 0 && <EmptyState icon={BadgeCheck} title="No payments" description="Payment records will appear here." />}
        {q.data?.results.map(payment => (
          <article key={payment.id} className="surface flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-semibold">{payment.order_number ? `Order ${payment.order_number}` : `Payment #${payment.id}`}</h2>
                <PaymentStatusPill status={payment.status} />
              </div>
              <p className="mt-1 text-sm text-[var(--muted)]">{formatDate(payment.created_at)} · Cash on delivery</p>
              <p className="mt-1 break-words text-sm">Due {formatMoney(payment.amount)}
                {payment.amount_collected != null && ` · Collected ${formatMoney(payment.amount_collected)}`}
                {Number(payment.amount_refunded) > 0 && ` · Refunded ${formatMoney(payment.amount_refunded)}`}
              </p>
            </div>
            {canManage && payment.status === 'COLLECTED' && <Button variant="outline" onClick={() => open('verify', payment)}>Verify payment</Button>}
            {canManage && !config.demoMode && ['VERIFIED', 'ADJUSTED', 'REFUNDED'].includes(payment.status) &&
              refundableCents(payment) > 0 && <Button variant="outline" onClick={() => open('refund', payment)}>Record refund</Button>}
          </article>
        ))}
        <Pagination page={page} hasPrev={!!q.data?.previous || page > 1} hasNext={!!q.data?.next} onPageChange={setPage} />
      </div>
      <Modal open={!!action} onClose={() => { if (!save.isPending) setAction(null) }} title={refund ? 'Record cash refund' : 'Verify cash collection'}>
        <form className="space-y-4" onSubmit={event => {
          event.preventDefault()
          if (action && validAmount && (!needsNote || note.trim()) && !save.isPending) save.mutate(action)
        }}>
          {action?.payment.order_number && <p className="text-sm text-[var(--muted)]">Order {action.payment.order_number}</p>}
          {refund && <p className="text-sm text-[var(--muted)]">Available to refund: {formatMoney(limit)}. Record the amount you returned to the customer.</p>}
          <Input label={refund ? 'Amount refunded' : 'Amount received'} type="number" min={refund ? '0.01' : '0'} max={limit} step="0.01" value={amount} onChange={e => setAmount(e.target.value)} required />
          <Textarea label={refund ? 'Refund reason' : 'Verification note'} required={needsNote} maxLength={300}
            value={note} onChange={e => setNote(e.target.value)} />
          {!refund && needsNote && <p className="text-sm text-[var(--muted)]">Explain why the amount differs from the amount due.</p>}
          {save.isError && <Alert tone="error">{getErrorMessage(save.error)}</Alert>}
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="outline" disabled={save.isPending} onClick={() => setAction(null)}>Cancel</Button>
            <Button type="submit" loading={save.isPending} disabled={!validAmount || (needsNote && !note.trim())}>{refund ? 'Record refund' : 'Verify payment'}</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
