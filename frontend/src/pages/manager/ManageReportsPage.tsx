import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { useAuth } from '@/app/auth'
import { PageHeader } from '@/components/common/PageHeader'
import { RecordView } from '@/components/common/WorkflowForm'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { config } from '@/lib/config'
import { getErrorMessage } from '@/lib/utils'

const reports = [
  ['orders', 'Orders'], ['sales', 'Sales'], ['products', 'Product performance'],
  ['customers', 'Customer activity'], ['riders', 'Rider performance'], ['inventory', 'Stock movements'],
  ['low-stock', 'Low stock'], ['failed-deliveries', 'Failed deliveries'], ['complaints', 'Complaints'],
] as const

export function ManageReportsPage() {
  const { hasPermission } = useAuth()
  const [key, setKey] = useState('sales')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [period, setPeriod] = useState('daily')
  const invalidRange = !!(start && end && start > end)
  const reportOptions = [
    ...(hasPermission('view_reports') ? reports : []),
    ...(hasPermission('manage_payments') ? [['reconciliation', 'Cash reconciliation']] : []),
  ]
  const selected = reportOptions.some(([value]) => value === key) ? key : reportOptions[0]?.[0]
  const report = useQuery({
    queryKey: ['report', selected, start, end, period],
    enabled: !!selected && !invalidRange,
    queryFn: () => config.demoMode ? Promise.resolve([{ period: 'Today', orders: 12, total: '18500.00' }])
      : api.get(`/reports/${selected}/`, { params: { start, end, period: selected === 'sales' ? period : undefined } }),
  })

  function exportReport() {
    const blob = new Blob([JSON.stringify(report.data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `happetite-${selected}.json`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div>
    <PageHeader title="Reports" description="Review restaurant operations and download filtered results." />
    <div className="surface mt-6 space-y-4 p-5">
      {!selected ? <Alert tone="info">Your account has no reporting permissions.</Alert> : <>
        <Select label="Report" value={selected} onChange={event => setKey(event.target.value)}>
          {reportOptions.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
        </Select>
        {!['riders', 'low-stock'].includes(selected) && <div className="grid gap-3 sm:grid-cols-2">
          <Input label="From" type="date" value={start} onChange={event => setStart(event.target.value)} />
          <Input label="To" type="date" value={end} onChange={event => setEnd(event.target.value)} />
        </div>}
        {selected === 'sales' && <Select label="Group sales by" value={period} onChange={event => setPeriod(event.target.value)}>
          <option value="daily">Day</option><option value="weekly">Week</option><option value="monthly">Month</option>
        </Select>}
        {invalidRange && <Alert tone="error">The end date must be on or after the start date.</Alert>}
        {!invalidRange && report.isLoading && <Spinner label="Loading report..." />}
        {report.isError && <Alert tone="error">{getErrorMessage(report.error)}</Alert>}
        {!invalidRange && report.isSuccess && <>
          <Button variant="outline" onClick={exportReport}>Download report</Button>
          <RecordView data={report.data} />
        </>}
      </>}
    </div>
  </div>
}
