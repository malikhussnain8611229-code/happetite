import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { managerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { getErrorMessage } from '@/lib/utils'
import { Layers, Plus, Pencil, Trash2 } from 'lucide-react'
import type { Category } from '@/types/api'

export function ManageCategoriesPage() {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['manage-categories'], queryFn: () => managerApi.categories() })
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [name, setName] = useState('')
  const [nameUr, setNameUr] = useState('')
  const [description, setDescription] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | number | null>(null)

  const save = useMutation({
    mutationFn: () => editing ? managerApi.updateCategory(editing.id, { name, description, name_ur: nameUr }) : managerApi.createCategory({ name, description, name_ur: nameUr }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manage-categories'] }); qc.invalidateQueries({ queryKey: ['categories'] }); setOpen(false); setEditing(null); setName(''); setNameUr(''); setDescription('') },
    onError: (e) => setErr(getErrorMessage(e)),
  })
  const del = useMutation({
    mutationFn: (id: string | number) => managerApi.deleteCategory(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manage-categories'] }); qc.invalidateQueries({ queryKey: ['categories'] }); setDeleteId(null) },
    onError: (e) => setErr(getErrorMessage(e)),
  })

  const items = ((q.data as any)?.results || []) as any[]
  return (
    <div>
      <PageHeader title="Categories" description="Organize the menu." action={<Button onClick={() => { setEditing(null); setName(''); setNameUr(''); setDescription(''); setErr(null); setOpen(true) }}><Plus className="h-4 w-4" /> Add category</Button>} />
      <div className="mt-6">
        {q.isLoading && <Spinner label="Loading categories..." />}
        {q.isError && <Alert tone="error">Could not load categories.</Alert>}
        {!q.isLoading && !q.isError && items.length === 0 && <EmptyState icon={Layers} title="No categories" description="Create categories to organize your menu." action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Add category</Button>} />}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {items.map((c: any) => (
            <div key={String(c.id)} className="surface p-5 flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-[var(--text)]">{c.name}</p>
                {c.description && <p className="mt-1 text-sm text-[var(--muted)]">{c.description}</p>}
              </div>
              <div className="flex gap-1">
                <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-alt)]" aria-label="Edit" onClick={() => { setEditing(c); setName(c.name); setNameUr(c.name_ur || ''); setDescription(c.description || ''); setErr(null); setOpen(true) }}><Pencil className="h-4 w-4" /></button>
                <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[#FDEBEC] hover:text-[var(--error)]" aria-label="Delete" onClick={() => setDeleteId(c.id)}><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={editing ? 'Edit category' : 'Add category'}>
        <div className="space-y-4">
          {err && <Alert tone="error">{err}</Alert>}
          <Input label="Name" required value={name} onChange={(e) => setName(e.target.value)} />
          <Input dir="rtl" lang="ur" label="Urdu name (optional)" maxLength={80} value={nameUr} onChange={e => setNameUr(e.target.value)} />
          <Input label="Description (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => { setErr(null); save.mutate() }} loading={save.isPending} disabled={!name.trim()}>Save</Button></div>
        </div>
      </Modal>
      <ConfirmDialog open={deleteId != null} onClose={() => setDeleteId(null)} onConfirm={() => deleteId != null && del.mutate(deleteId)} title="Delete category" message="This category will be removed." confirmLabel="Delete" loading={del.isPending} />
    </div>
  )
}
