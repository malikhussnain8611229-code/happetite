import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { adminApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { getErrorMessage } from '@/lib/utils'

export function AdminSettingsPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin-settings'], queryFn: adminApi.settings, retry: false })
  const [form, setForm] = useState<Record<string, any>>({})
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => { if (q.data && typeof q.data === 'object') setForm({ ...(q.data as any) }) }, [q.data])

  const save = useMutation({
    mutationFn: () => adminApi.updateSettings(form),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-settings'] }); setMsg({ tone: 'success', text: 'Settings saved.' }) },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const entries = Object.entries(form).filter(([, v]) => typeof v !== 'object' || v === null)

  return (
    <div>
      <PageHeader title="System settings" description="Configure system-level settings." />
      <div className="mt-6 max-w-3xl">
        {q.isLoading && <Spinner label="Loading settings..." />}
        {q.isError && <Alert tone="error">Could not load settings.</Alert>}
        {msg && <div className="mb-4"><Alert tone={msg.tone}>{msg.text}</Alert></div>}
        {!q.isLoading && !q.isError && (
          <div className="surface p-6 space-y-4">
            {entries.length === 0 && <p className="text-sm text-[var(--muted)]">No configurable settings were returned by the backend.</p>}
            {entries.map(([k, v]) => (
              typeof v === 'boolean'
                ? <label key={k} className="flex gap-2"><input type="checkbox" checked={v} onChange={e => setForm(s => ({ ...s, [k]: e.target.checked }))} />{k.replaceAll('_', ' ')}</label>
                : <Input key={k} label={k.replaceAll('_', ' ')} value={v ?? ''} onChange={e => setForm(s => ({ ...s, [k]: e.target.value || (v == null ? null : '') }))} />
            ))}
            {entries.length > 0 && <div className="pt-2"><Button onClick={() => { setMsg(null); save.mutate() }} loading={save.isPending}>Save settings</Button></div>}
          </div>
        )}
      </div>
    </div>
  )
}
