import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { hiringApi } from '@/api/endpoints'
import { useAuth } from '@/app/auth'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { getErrorMessage } from '@/lib/utils'

export function RiderOpeningsForm() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission('assign_riders')
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['rider-openings'], queryFn: hiringApi.openings, enabled: canManage })
  const [draft, setDraft] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: hiringApi.save,
    onSuccess(data) {
      qc.setQueryData(['rider-openings'], data)
      setDraft(null)
    },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (draft != null && draft !== '') save.mutate(Number(draft))
  }

  if (!canManage) return <Alert tone="info">An admin or a manager with the Assign riders permission can manage open positions.</Alert>
  return (
    <section className="surface space-y-4 p-5 sm:p-6">
      <div>
        <h2 className="font-display text-2xl font-semibold">Open rider positions</h2>
        <p className="mt-2 max-w-2xl text-sm text-[var(--muted)]">Set how many positions are available on the public Rider Apply page. Enter zero to close hiring. Approving a public applicant fills one position.</p>
      </div>
      {q.isError && <Alert tone="error">{getErrorMessage(q.error)}</Alert>}
      {save.isError && <Alert tone="error">{getErrorMessage(save.error)}</Alert>}
      {save.isSuccess && <Alert tone="success">Opening count updated.</Alert>}
      {q.data && <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
        <Input label="Available positions" type="number" min={0} max={999} step={1} required value={draft ?? q.data.openings} onChange={event => { setDraft(event.target.value); save.reset() }} />
        <Button type="submit" loading={save.isPending} disabled={draft == null || draft === ''}>Save openings</Button>
      </form>}
    </section>
  )
}
