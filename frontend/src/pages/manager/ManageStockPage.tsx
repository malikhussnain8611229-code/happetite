import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { managerApi } from '@/api/endpoints'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import { Alert } from '@/components/ui/Alert'
import { Modal } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { getErrorMessage, formatDate } from '@/lib/utils'

export function ManageStockPage() {
  const qc = useQueryClient()
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedProduct = searchParams.get('product') || ''
  function closeAdjuster() {
    const next = new URLSearchParams(searchParams)
    next.delete('product')
    setSearchParams(next, { replace: true })
    setOpen(false)
  }
  const stockQ = useQuery({ queryKey: ['manage-stock'], queryFn: () => managerApi.stock(), retry: false })
  const lowQ = useQuery({ queryKey: ['manage-low-stock'], queryFn: () => (managerApi as any).lowStock ? (managerApi as any).lowStock() : managerApi.stock(), retry: false })
  const historyQ = useQuery({ queryKey: ['manage-stock-history'], queryFn: () => (managerApi as any).stockAdjustments ? (managerApi as any).stockAdjustments() : Promise.resolve({ results: [] }), retry: false })
  const productsQ = useQuery({ queryKey: ['manage-products'], queryFn: () => managerApi.products() })

  const [open, setOpen] = useState(!!linkedProduct)
  const [product, setProduct] = useState(linkedProduct)
  const [action, setAction] = useState('add')
  const [quantity, setQuantity] = useState('')
  const [reason, setReason] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const adjust = useMutation({
    mutationFn: () => managerApi.adjustStock(product, { action, quantity: Number(quantity), reason: reason.trim() }),
    onSuccess: () => {
      for (const key of ['manage-stock', 'manage-low-stock', 'manage-stock-history', 'manage-products', 'products']) {
        void qc.invalidateQueries({ queryKey: [key] })
      }
      closeAdjuster()
      setProduct('')
      setQuantity('')
      setReason('')
      setMsg({ tone: 'success', text: 'Stock updated.' })
    },
    onError: (e) => setMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  const products = (productsQ.data as any)?.results || []
  const low = (lowQ.data as any)?.results || []
  const history = (historyQ.data as any)?.results || []
  const stock = (stockQ.data as any)?.results || []

  return (
    <div>
      <PageHeader title="Stock" description="Track inventory and make adjustments." action={<Button onClick={() => setOpen(true)}>Adjust stock</Button>} />
      <div className="mt-6 space-y-6">
        {msg && <Alert tone={msg.tone}>{msg.text}</Alert>}

        <section className="surface p-5">
          <h2 className="font-display text-xl font-semibold text-[var(--text)]">Low stock</h2>
          {lowQ.isLoading && <div className="mt-4"><Spinner label="Loading..." /></div>}
          {!lowQ.isLoading && low.length === 0 && <p className="mt-3 text-sm text-[var(--muted)]">No low-stock items.</p>}
          {low.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm text-left"><thead className="text-[var(--muted)]"><tr><th className="py-2 pr-4 font-medium">Product</th><th className="py-2 pr-4 font-medium">Stock</th></tr></thead>
                <tbody className="divide-y divide-[var(--border)]">{low.map((r: any, i: number) => <tr key={i}><td className="py-2 pr-4 text-[var(--text)]">{r.product_name || r.name || String(r.product || '')}</td><td className="py-2 pr-4 text-[var(--warning)] font-medium">{r.stock ?? r.quantity ?? '—'}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="surface p-5">
          <h2 className="font-display text-xl font-semibold text-[var(--text)]">Stock levels</h2>
          {stockQ.isLoading && <div className="mt-4"><Spinner label="Loading..." /></div>}
          {!stockQ.isLoading && stock.length === 0 && <p className="mt-3 text-sm text-[var(--muted)]">No stock records available.</p>}
          {stock.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm text-left"><thead className="text-[var(--muted)]"><tr><th className="py-2 pr-4 font-medium">Product</th><th className="py-2 pr-4 font-medium">Stock</th></tr></thead>
                <tbody className="divide-y divide-[var(--border)]">{stock.map((r: any, i: number) => <tr key={i}><td className="py-2 pr-4 text-[var(--text)]">{r.product_name || r.name || String(r.product || '')}</td><td className="py-2 pr-4 text-[var(--text)]">{r.stock ?? r.quantity ?? '—'}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>

        <section className="surface p-5">
          <h2 className="font-display text-xl font-semibold text-[var(--text)]">Stock history</h2>
          {historyQ.isLoading && <div className="mt-4"><Spinner label="Loading..." /></div>}
          {!historyQ.isLoading && history.length === 0 && <p className="mt-3 text-sm text-[var(--muted)]">No stock history yet.</p>}
          {history.length > 0 && (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-sm text-left"><thead className="text-[var(--muted)]"><tr><th className="py-2 pr-4 font-medium">Product</th><th className="py-2 pr-4 font-medium">Action</th><th className="py-2 pr-4 font-medium">Qty</th><th className="py-2 pr-4 font-medium">Date</th></tr></thead>
                <tbody className="divide-y divide-[var(--border)]">{history.map((r: any, i: number) => <tr key={i}><td className="py-2 pr-4 text-[var(--text)]">{r.product_name || r.name || String(r.product || '')}</td><td className="py-2 pr-4 text-[var(--muted)]">{r.transaction_type || r.type || '—'}</td><td className="py-2 pr-4 text-[var(--text)]">{r.quantity_change ?? r.amount ?? '—'}</td><td className="py-2 pr-4 text-[var(--muted)]">{formatDate(r.created_at || r.timestamp)}</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <Modal open={open} onClose={closeAdjuster} title="Adjust stock">
        <div className="space-y-4">
          {adjust.isError && <Alert tone="error">{getErrorMessage(adjust.error)}</Alert>}
          <Select label="Product" value={product} onChange={(e) => setProduct(e.target.value)}>
            <option value="">Select product</option>
            {products.map((p: any) => <option key={String(p.id)} value={String(p.id)}>{p.name}</option>)}
          </Select>
          <Select label="Action" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="add">Add</option>
            <option value="reduce">Reduce</option>
            <option value="adjust">Set/Adjust</option>
          </Select>
          <Input label="Quantity" type="number" min="0" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
          <Input label="Reason (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex justify-end gap-3"><Button variant="outline" onClick={closeAdjuster}>Cancel</Button><Button onClick={() => adjust.mutate()} loading={adjust.isPending} disabled={!product || !quantity || !Number.isInteger(Number(quantity)) || Number(quantity) < (action === 'adjust' ? 0 : 1) || (action === 'adjust' && !reason.trim())}>Save</Button></div>
        </div>
      </Modal>
    </div>
  )
}
