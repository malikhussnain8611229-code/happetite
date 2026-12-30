import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/app/auth'
import { hiringApi } from '@/api/endpoints'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { RiderOpeningsForm } from '@/components/common/RiderOpeningsForm'

export function ManageRiderHiringPage() {
  const { hasPermission } = useAuth()
  const canManage = hasPermission('assign_riders')
  const queue = useQuery({ queryKey: ['hiring-queue'], queryFn: hiringApi.queue, enabled: canManage, refetchInterval: 30000 })
  return <div className="space-y-6">
    <PageHeader title="Rider hiring" description="Manage public openings. Administrators review applicants and verify their documents." />
    {canManage && <section className="surface p-5">
      <h2 className="font-display text-xl font-semibold">Application queue</h2>
      {queue.isPending && <p className="mt-2 text-sm text-[var(--muted)]">Loading the queue…</p>}
      {queue.isError && <Alert className="mt-2" tone="error">Could not load the queue. <Button variant="ghost" size="sm" onClick={() => void queue.refetch()}>Retry</Button></Alert>}
      {queue.data && <dl className="mt-3 grid gap-2 sm:grid-cols-3">
        {[
          ['Awaiting review', queue.data.pending],
          ['Under review', queue.data.under_review],
          ['Awaiting documents', queue.data.documents_required],
        ].map(([label, count]) => <div key={label} className="rounded-lg bg-[var(--surface-alt)] p-3">
          <dt className="text-sm text-[var(--muted)]">{label}</dt><dd className="text-xl font-semibold">{count}</dd>
        </div>)}
      </dl>}
    </section>}
    <RiderOpeningsForm />
    <Link to="/careers/rider" className="inline-block font-semibold text-[var(--primary)] underline underline-offset-4">View the Rider Apply page</Link>
  </div>
}
