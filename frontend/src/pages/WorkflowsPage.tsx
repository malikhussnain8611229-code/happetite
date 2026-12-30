import { useMemo, useState } from 'react'
import { useAuth } from '@/app/auth'
import { config } from '@/lib/config'
import actions from '@/api/actions.json'
import { PageHeader } from '@/components/common/PageHeader'
import { WorkflowForm, words, type Operation } from '@/components/common/WorkflowForm'
import { Select } from '@/components/ui/Select'
import { Alert } from '@/components/ui/Alert'
import type { User } from '@/types/api'

const personalAreas = ['accounts', 'announcements', 'complaints', 'customers', 'deliveries', 'notifications', 'orders', 'payments', 'riders', 'reviews']
const internal = /\/(?:auth\/(?:csrf|login|logout|register|password|phone|email)|customer\/cart)\//
function canUse(operation: Operation, user: User) {
  if (internal.test(operation.path) || (operation.path === '/orders/' && operation.method === 'POST')) return false
  if (user.role === 'ADMIN') return !['CUSTOMER', 'RIDER'].includes(operation.role)
  if (user.role !== 'MANAGER' && !personalAreas.includes(operation.area)) return false
  const rule = operation.role
  if (rule.includes('Public read') && operation.method === 'GET') return true
  if (rule.includes('MANAGER') && user.role === 'MANAGER') {
    const permission = rule.match(/with '([^']+)'/)?.[1]
    return !permission || !!user.permissions?.includes(permission)
  }
  return rule === user.role || rule === 'Any authenticated user' || rule === 'Public'
}

function operationName(action: Operation) {
  const summary = action.description.split(/[.\n]/)[0]
  return summary || `${action.method === 'GET' ? 'View' : action.method === 'DELETE' ? 'Remove' : 'Manage'} ${action.path.split('/').filter(Boolean).map(words).join(' / ')}`
}

export function WorkflowsPage({ publicLayout = false }: { publicLayout?: boolean }) {
  const { user } = useAuth()
  const [area, setArea] = useState('')
  const [selected, setSelected] = useState('')
  const permitted = useMemo(() => user ? actions.filter(action => canUse(action, user)) : [], [user])
  const areas = [...new Set(permitted.map(action => action.area))].sort()
  const activeArea = area || areas[0]
  const operations = permitted.filter(action => action.area === activeArea)
  const operation = operations.find(action => `${action.method} ${action.path}` === selected) || operations[0]

  return <div className={publicLayout ? 'container-app py-8' : ''}>
    <PageHeader title="More actions" description="Find account, delivery, complaint, inventory, and reporting actions available to your role." />
    {config.demoMode ? <Alert tone="info">Connect the Happetite backend to use these actions.</Alert> : operation && <section className="surface mt-6 max-w-4xl space-y-4 p-5">
      <Select label="Area" value={activeArea} onChange={event => { setArea(event.target.value); setSelected('') }}>
        {areas.map(key => <option key={key}>{key}</option>)}
      </Select>
      <Select label="Action" value={`${operation.method} ${operation.path}`} onChange={event => setSelected(event.target.value)}>
        {operations.map(action => <option key={`${action.method} ${action.path}`} value={`${action.method} ${action.path}`}>{operationName(action)}</option>)}
      </Select>
      <WorkflowForm operation={operation} key={`${operation.method} ${operation.path}`} />
    </section>}
  </div>
}
