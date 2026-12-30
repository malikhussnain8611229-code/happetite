import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@/app/auth'
import { api, ApiClientError } from '@/api/client'
import { riderApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { findOperation, WorkflowForm, words } from '@/components/common/WorkflowForm'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Spinner } from '@/components/ui/Spinner'
import { config } from '@/lib/config'
import { getErrorMessage } from '@/lib/utils'

type ApplicationDocument = { id: number; doc_type: string }
type Application = { status: string; rejection_reason?: string | null; requested_documents?: string; documents?: ApplicationDocument[] }

export function RiderApplyPage() {
  const { user } = useAuth()
  const application = useQuery({
    queryKey: ['rider-application'],
    queryFn: async (): Promise<Application | null> => {
      if (config.demoMode) return riderApi.application()
      try { return await api.get<Application>('/rider/application/') }
      catch (error) { if (error instanceof ApiClientError && error.status === 404) return null; throw error }
    },
    retry: false,
  })
  const app = application.data

  return <div>
    <PageHeader title="Rider application" description="Submit your details and track your application." />
    <div className="surface mt-6 max-w-2xl space-y-5 p-6">
      {application.isLoading && <Spinner label="Loading application..." />}
      {application.isError && <Alert tone="error">{getErrorMessage(application.error)}</Alert>}
      {app && <div className="space-y-2">
        <Badge tone={app.status === 'APPROVED' ? 'success' : app.status === 'REJECTED' ? 'danger' : 'warning'}>{app.status}</Badge>
        {app.requested_documents && <p>{app.requested_documents}</p>}
        {app.rejection_reason && <p>{app.rejection_reason}</p>}
        {app.documents?.map(document => <p key={document.id}>
          <a className="underline" href={`${config.apiBaseUrl}/rider/documents/${document.id}/`}>Download {words(document.doc_type)}</a>
        </p>)}
        {app.status === 'APPROVED' && <Link className="underline" to="/rider">Open rider dashboard</Link>}
      </div>}
      {application.isSuccess && (!app || app.status === 'REJECTED') && !config.demoMode && <WorkflowForm
        operation={findOperation('POST', '/rider/application/')}
        defaults={{ full_name: user?.full_name || '', phone: user?.phone || '', email: user?.email || '' }}
        buttonText={app ? 'Resubmit application' : 'Submit application'} showResult={false} onSuccess={() => { void application.refetch() }} />}
      {app && ['PENDING', 'UNDER_REVIEW', 'DOCUMENTS_REQUIRED'].includes(app.status) && !config.demoMode && <WorkflowForm
        operation={findOperation('POST', '/rider/application/documents/')} buttonText="Upload document" showResult={false} onSuccess={() => { void application.refetch() }} />}
    </div>
  </div>
}
