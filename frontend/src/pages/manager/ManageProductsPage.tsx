import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '@/app/auth'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { managerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { Select } from '@/components/ui/Select'
import { ConfirmDialog } from '@/components/common/ConfirmDialog'
import { formatMoney, getErrorMessage, pickImageUrl } from '@/lib/utils'
import { Package, Plus, Pencil, Trash2 } from 'lucide-react'
import type { Product } from '@/types/api'

const details = { name_ur: '', description_ur: '', spice_level: '', serving_size: '', ingredients: '', allergens: '', pairing_role: '' }
const empty = { name: '', description: '', price: '', category: '', is_available: true, is_featured: false, ...details }

export function ManageProductsPage() {
  const qc = useQueryClient()
  const { hasPermission, hasRole } = useAuth()
  const stockRoute = hasRole('ADMIN') ? '/admin/stock' : '/manager/stock'
  const q = useQuery({ queryKey: ['manage-products'], queryFn: () => managerApi.products() })
  const catsQ = useQuery({ queryKey: ['manage-categories'], queryFn: () => managerApi.categories() })
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [form, setForm] = useState(empty)
  const [image, setImage] = useState<File | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [deleteId, setDeleteId] = useState<string | number | null>(null)

  const save = useMutation({
    mutationFn: () => {
      const fd = new FormData()
      fd.append('name', form.name)
      fd.append('description', form.description)
      fd.append('price', form.price)
      if (form.category) fd.append('category', form.category)
      fd.append('is_available', String(form.is_available))
      fd.append('is_featured', String(form.is_featured))
      for (const name of Object.keys(details) as (keyof typeof details)[]) fd.append(name, form[name])

      if (image) fd.append('image', image)
      return editing ? managerApi.updateProduct(editing.id, fd) : managerApi.createProduct(fd)
    },
    onSuccess: () => {
      for (const key of ['manage-products', 'products', 'product', 'suggestion-catalog', 'suggestion-category', 'suggestion-role']) void qc.invalidateQueries({ queryKey: [key] })
      close()
    },
    onError: (e) => setErr(getErrorMessage(e)),
  })
  const del = useMutation({
    mutationFn: (id: string | number) => managerApi.deleteProduct(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['manage-products'] }); setDeleteId(null) },
    onError: (e) => setErr(getErrorMessage(e)),
  })

  const close = () => { setOpen(false); setEditing(null); setForm(empty); setImage(null); setErr(null) }
  const openCreate = () => { setEditing(null); setForm(empty); setImage(null); setErr(null); setOpen(true) }
  const openEdit = (p: Product) => {
    setEditing(p)
    setForm({ name: p.name, description: p.description || '', price: String(p.price ?? ''), category: String((typeof p.category === 'object' ? (p.category as any)?.id : p.category) || ''), is_available: p.is_available !== false, is_featured: !!p.is_featured,
      name_ur: p.name_ur ?? '', description_ur: p.description_ur ?? '', serving_size: p.serving_size ?? '',
      spice_level: p.spice_level ?? '', ingredients: p.ingredients ?? '', allergens: p.allergens ?? '', pairing_role: p.pairing_role ?? '',
    })
    setImage(null); setErr(null); setOpen(true)
  }

  const products = q.data?.results || []
  const cats = catsQ.data?.results || []

  return (
    <div>
      <PageHeader title="Products" description="Manage menu items, prices, and availability." action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add product</Button>} />
      <div className="mt-6">
        {q.isLoading && <Spinner label="Loading products..." />}
        {q.isError && <Alert tone="error">Could not load products.</Alert>}
        {!q.isLoading && !q.isError && products.length === 0 && <EmptyState icon={Package} title="No products" description="Add your first menu item." action={<Button onClick={openCreate}><Plus className="h-4 w-4" /> Add product</Button>} />}
        {products.length > 0 && (
          <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border)] bg-[var(--surface)]">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-[var(--surface-alt)] text-[var(--muted)]"><tr><th className="px-4 py-3 font-medium">Product</th><th className="px-4 py-3 font-medium">Price</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 font-medium">Actions</th></tr></thead>
              <tbody className="divide-y divide-[var(--border)]">
                {products.map((p) => {
                  const img = pickImageUrl(p.image) || pickImageUrl(p.images?.[0])
                  return (
                    <tr key={String(p.id)}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-[var(--surface-alt)]">{img ? <img src={img} alt={p.name} className="h-full w-full object-cover" /> : null}</div>
                          <div><p className="font-medium text-[var(--text)]">{p.name}</p>{p.category_name && <p className="text-xs text-[var(--muted)]">{p.category_name}</p>}</div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-[var(--text)]">{formatMoney(p.price as any)}</td>
                      <td className="px-4 py-3"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${p.is_available === false ? 'bg-[var(--surface-alt)] text-[var(--muted)]' : 'bg-[#EAF8F1] text-[var(--success)]'}`}>{p.is_available === false ? 'Unavailable' : 'Available'}</span></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1">
                          {hasPermission('manage_inventory') && (
                            <Link to={`${stockRoute}?product=${encodeURIComponent(String(p.id))}`} className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-[var(--primary)] hover:bg-[var(--surface-alt)]" aria-label={`Adjust stock for ${p.name}`}>Stock</Link>
                          )}
                          <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[var(--surface-alt)]" aria-label="Edit" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></button>
                          <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--muted)] hover:bg-[#FDEBEC] hover:text-[var(--error)]" aria-label="Delete" onClick={() => setDeleteId(p.id)}><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={open} onClose={close} title={editing ? 'Edit product' : 'Add product'} wide>
        <div className="space-y-4">
          {err && <Alert tone="error">{err}</Alert>}
          <Input label="Name" required value={form.name} onChange={(e) => setForm(s => ({ ...s, name: e.target.value }))} />
          <Textarea label="Description" value={form.description} onChange={(e) => setForm(s => ({ ...s, description: e.target.value }))} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Price" type="number" min="0" step="0.01" required value={form.price} onChange={(e) => setForm(s => ({ ...s, price: e.target.value }))} />
            <Select label="Category" value={form.category} onChange={(e) => setForm(s => ({ ...s, category: e.target.value }))}>
              <option value="">No category</option>
              {cats.map((c) => <option key={String(c.id)} value={String(c.id)}>{c.name}</option>)}
            </Select>
          </div>
          <details className="space-y-3 rounded-lg border border-[var(--border)] p-3">
            <summary className="cursor-pointer font-semibold">Storefront details</summary>
            <Input dir="rtl" lang="ur" label="Urdu dish name" maxLength={120} value={form.name_ur} onChange={e => setForm(s => ({ ...s, name_ur: e.target.value }))} />
            <Textarea dir="rtl" lang="ur" label="Urdu description" maxLength={2000} value={form.description_ur} onChange={e => setForm(s => ({ ...s, description_ur: e.target.value }))} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Select label="Spice level" value={form.spice_level} onChange={e => setForm(s => ({ ...s, spice_level: e.target.value }))}>
                <option value="">Not specified</option><option value="MILD">Mild</option><option value="MEDIUM">Medium</option><option value="HOT">Hot</option>
              </Select>
              <Input label="Serving size" placeholder="e.g. Serves 2" maxLength={80} value={form.serving_size} onChange={e => setForm(s => ({ ...s, serving_size: e.target.value }))} />
            </div>
            <Textarea label="Ingredients" maxLength={600} value={form.ingredients} onChange={e => setForm(s => ({ ...s, ingredients: e.target.value }))} />
            <Textarea label="Verified allergen information" maxLength={600} value={form.allergens} onChange={e => setForm(s => ({ ...s, allergens: e.target.value }))} />
            <Select label="Suggest as a pairing" value={form.pairing_role} onChange={e => setForm(s => ({ ...s, pairing_role: e.target.value }))}>
              <option value="">Neither</option><option value="SIDE">Side</option><option value="DRINK">Drink</option>
            </Select>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_featured}
              onChange={e => setForm(s => ({ ...s, is_featured: e.target.checked }))} /> Feature on the homepage</label>
          </details>
          <label className="flex items-center gap-2 text-sm text-[var(--text)]"><input type="checkbox" checked={form.is_available} onChange={(e) => setForm(s => ({ ...s, is_available: e.target.checked }))} className="accent-[var(--primary)]" /> Available</label>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-[var(--text)]">Image</label>
            <input type="file" accept="image/*" onChange={(e) => setImage(e.target.files?.[0] || null)} className="block w-full text-sm text-[var(--muted)] file:mr-3 file:rounded-[8px] file:border file:border-[var(--border)] file:bg-[var(--surface)] file:px-3 file:py-2 file:text-sm file:font-medium file:text-[var(--text)]" />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={close}>Cancel</Button>
            <Button onClick={() => { setErr(null); save.mutate() }} loading={save.isPending} disabled={!form.name.trim() || !form.price}>Save</Button>
          </div>
        </div>
      </Modal>
      <ConfirmDialog open={deleteId != null} onClose={() => setDeleteId(null)} onConfirm={() => deleteId != null && del.mutate(deleteId)} title="Delete product" message="This product will be removed." confirmLabel="Delete" loading={del.isPending} />
    </div>
  )
}
