import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiRequest } from '@/api/client'
import actions from '@/api/actions.json'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { getErrorMessage } from '@/lib/utils'

type Field = { name: string; source: string; required: boolean; type: string; itemType?: string; choices?: string[] }
export type Operation = Omit<(typeof actions)[number], "fields"> & { fields: Field[] }

export const words = (key: string) => key.replaceAll('_', ' ').replaceAll('-', ' ').toLowerCase()
const label = (key: string) => words(key).replace(/^./, first => first.toUpperCase())

export function findOperation(method: string, path: string) {
  const operation = actions.find(item => item.path === path && item.method === method)
  if (!operation) throw new Error(`Workflow missing for ${method} ${path}`)
  return operation
}

function FieldInput({ field, value }: { field: Field; value?: string | number }) {
  const name = field.name
  const title = label(name)
  const required = field.required
  if (field.type === 'binary' || field.itemType === 'binary') {
    return <Input label={title} name={name} type="file" multiple={field.itemType === 'binary'} required={required} />
  }
  if (field.choices || field.type === 'boolean') {
    const choices = field.choices ?? ['true', 'false']
    return <Select label={title} name={name} required={required} defaultValue={value ?? ''}>
      <option value="">Select {words(name)}</option>
      {choices.map(option => <option key={option} value={option}>{option === 'true' ? 'Yes' : option === 'false' ? 'No' : label(option)}</option>)}
    </Select>
  }
  if (['body', 'description', 'notes', 'note', 'message', 'resolution', 'resolution_notes', 'comment', 'reason'].includes(name)) {
    return <Textarea label={title} name={name} required={required} defaultValue={value} />
  }
  const numeric = ['integer', 'decimal', 'double', 'float', 'number'].includes(field.type)
  const type = name.includes('password') ? 'password'
    : field.type === 'date-time' ? 'datetime-local'
    : numeric ? 'number' : ['email', 'date', 'time', 'uri'].includes(field.type) ? (field.type === 'uri' ? 'url' : field.type) : 'text'
  return <Input label={title} name={name} type={type} defaultValue={value} required={required}
    step={numeric && field.type !== 'integer' ? 'any' : undefined}
    hint={field.type === 'array' ? 'Enter values separated by commas.' : undefined} />
}

function convert(value: string, type: string) {
  if (type === 'boolean') return value === 'true'
  if (type === 'integer' || type === 'number' || type === 'double') return Number(value)
  if (type === 'date-time') return new Date(value).toISOString()
  return value
}

function downloadFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function RecordView({ data }: { data: unknown }) {
  if (Array.isArray(data)) {
    if (!data.length) return <p className="text-sm text-[var(--muted)]">No results.</p>
    return <ul className="space-y-2">{data.map((item, i) => <li className="rounded-lg border border-[var(--border)] p-3" key={i}><RecordView data={item} /></li>)}</ul>
  }
  if (data && typeof data === 'object') return <dl className="space-y-1 text-sm">
    {Object.entries(data).map(([key, value]) => <div key={key} className="grid gap-1 sm:grid-cols-[minmax(7rem,1fr)_minmax(0,3fr)]">
      <dt className="font-medium text-[var(--muted)]">{label(key)}</dt><dd className="break-words"><RecordView data={value} /></dd>
    </div>)}
  </dl>
  return <span>{data == null ? '—' : typeof data === 'boolean' ? (data ? 'Yes' : 'No') : String(data)}</span>
}

export function WorkflowForm({ operation, fixed = {}, defaults = {}, buttonText, onSuccess, showResult = true }: {
  operation: Operation
  fixed?: Partial<Record<string, string | number>>
  defaults?: Record<string, string | number>
  buttonText?: string
  onSuccess?: () => void
  showResult?: boolean
}) {
  const cache = useQueryClient()
  const mutation = useMutation({
    mutationFn: async (form: FormData) => {
      let path = operation.path
      const params: Record<string, string | number | boolean> = {}
      const body: Record<string, unknown> = {}
      const upload = new FormData()
      const headers = new Headers()
      for (const field of operation.fields) {
        const raw = fixed[field.name] ?? form.get(field.name)
        if (field.source === 'path') {
          path = path.replace(`{${field.name}}`, encodeURIComponent(String(raw)))
          continue
        }
        if (field.source === 'header') {
          headers.set(field.name, field.name === 'Idempotency-Key' ? String(raw || crypto.randomUUID()) : String(raw))
          continue
        }
        if (field.type === 'binary' || field.itemType === 'binary') {
          for (const file of form.getAll(field.name)) {
            if (file instanceof File && file.size) upload.append(field.name, file)
          }
          continue
        }
        if (raw == null || raw === '' || raw instanceof File) continue
        const value = convert(String(raw), field.type)
        if (field.source === 'query') params[field.name] = value
        else if (operation.upload) upload.append(field.name, String(value))
        else body[field.name] = field.type === 'array'
          ? String(raw).split(',').map(item => item.trim()).filter(Boolean).map(item => convert(item, field.itemType ?? 'string'))
          : value
      }
      const data = await apiRequest(path, {
        method: operation.method, params, headers,
        body: operation.method === 'GET' || operation.method === 'DELETE' ? undefined : operation.upload ? upload : body,
        responseType: operation.download ? 'blob' : undefined,
      })
      if (data instanceof Blob) {
        const suffix = data.type === 'application/pdf' ? '.pdf' : data.type === 'image/jpeg' ? '.jpg' : data.type === 'image/png' ? '.png' : ''
        downloadFile(data, `happetite-${path.split('/').filter(Boolean).at(-1)}${suffix}`)
        return undefined
      }
      return data
    },
    onSuccess: () => {
      if (operation.method !== 'GET') void cache.invalidateQueries()
      onSuccess?.()
    },
  })

  return <form className="space-y-4" onSubmit={event => {
    event.preventDefault()
    if (operation.method === 'DELETE' && !window.confirm('Confirm this action?')) return
    mutation.mutate(new FormData(event.currentTarget))
  }}>
    {operation.fields.filter(field => !(field.name in fixed) && field.source !== 'header').map(field =>
      <FieldInput key={field.name} field={field} value={defaults[field.name]} />)}
    {mutation.isError && <Alert tone="error">{getErrorMessage(mutation.error)}</Alert>}
    {mutation.isSuccess && <Alert tone="success">{operation.download ? 'Download ready.' : 'Request completed.'}</Alert>}
    <Button type="submit" loading={mutation.isPending} variant={operation.method === 'DELETE' ? 'danger' : 'primary'}>
      {buttonText ?? (operation.download ? 'Download' : operation.method === 'GET' ? 'View results' : 'Apply')}
    </Button>
    {showResult && mutation.isSuccess && mutation.data != null && <div className="max-h-[36rem] overflow-auto"><RecordView data={mutation.data} /></div>}
  </form>
}
