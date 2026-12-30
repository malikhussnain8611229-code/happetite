import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { RotateCcw } from 'lucide-react'
import { customerApi } from '@/api/endpoints'
import { ApiClientError } from '@/api/client'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { Modal } from '@/components/ui/Modal'
import { Spinner } from '@/components/ui/Spinner'
import { useLanguage } from '@/app/language'
import { formatMoney, getErrorMessage } from '@/lib/utils'

export function ReorderButton({ number }: { number: string }) {
  const { t } = useLanguage()
  const [open, setOpen] = useState(false)
  const cache = useQueryClient()
  const preview = useQuery({
    queryKey: ['reorder', number], queryFn: () => customerApi.reorder(number), enabled: open,
    staleTime: 0, refetchOnMount: 'always',
  })
  const add = useMutation({
    mutationFn: (quote: string) => customerApi.reorder(number, quote),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['cart'] }),
    onError: error => {
      if (error instanceof ApiClientError && error.data?.code === 'reorder_changed') void preview.refetch()
    },
  })
  const rows = add.data?.items ?? preview.data?.items ?? []
  const count = rows.reduce((total, row) => total + row.add_quantity, 0)
  const total = rows.reduce((sum, row) => sum + Number(row.current_price) * row.add_quantity, 0)
  return <>
    <Button variant="outline" onClick={() => { add.reset(); setOpen(true) }}><RotateCcw className="h-4 w-4" aria-hidden="true" /> {t('Order again', 'دوبارہ آرڈر کریں')}</Button>
    <Modal open={open} wide onClose={() => { if (!add.isPending) setOpen(false) }} title={t('Review your repeat order', 'اپنا دوبارہ آرڈر دیکھیں')}>
      <div className="space-y-4">
        <p className="text-sm text-[var(--muted)]">{t('Review today’s prices and quantities. Available dishes are added to your existing cart.', 'آج کی قیمتیں اور مقدار دیکھیں۔ دستیاب کھانے آپ کے کارٹ میں شامل ہوں گے۔')}</p>
        {preview.isPending && <Spinner label={t('Checking dishes…', 'کھانے چیک کیے جا رہے ہیں…')} />}
        {preview.isError && <Alert tone="error">{getErrorMessage(preview.error)} <Button variant="outline" size="sm" onClick={() => void preview.refetch()}>{t('Retry', 'دوبارہ کوشش کریں')}</Button></Alert>}
        {add.isError && <Alert tone="error">{getErrorMessage(add.error)}</Alert>}
        {preview.isSuccess && !rows.length && <p>{t('There are no dishes available to repeat from this order.', 'اس آرڈر سے دوبارہ لینے کے لیے کوئی کھانا دستیاب نہیں۔')}</p>}
        <ul className="divide-y divide-[var(--border)]">
          {rows.map(row => <li key={row.product} className="flex flex-wrap justify-between gap-2 py-3">
            <div>
              <b>{row.name}</b>
              <p className="text-sm text-[var(--muted)]">{row.quantity} {t('previously ordered', 'پہلے آرڈر کیے گئے')} · {row.add_quantity} {t('available to add', 'شامل کرنے کے لیے دستیاب')}</p>
              {row.problem && <p className="text-sm font-semibold text-[var(--warning)]">{row.problem === 'quantity_limited'
                ? t('Limited quantity', 'محدود مقدار') : t('Currently unavailable', 'فی الحال دستیاب نہیں')}</p>}
            </div>
            <div className="text-sm">
              {row.current_price && row.current_price !== row.old_price && <del className="me-2 text-[var(--muted)]">{formatMoney(row.old_price)}</del>}
              {row.current_price && <span>{formatMoney(row.current_price)} {t('each', 'فی عدد')}</span>}
            </div>
          </li>)}
        </ul>
        {count > 0 && !add.isSuccess && <p className="font-semibold">{t('Items subtotal', 'اشیا کی مجموعی قیمت')} · {formatMoney(total)}</p>}
        {add.isSuccess
          ? <div className="flex flex-wrap items-center gap-3" role="status"><p>{t('Available dishes added.', 'دستیاب کھانے شامل کر دیے گئے۔')}</p><Link className="font-semibold underline" to="/cart">{t('View cart', 'کارٹ دیکھیں')}</Link></div>
          : <Button disabled={!count || preview.isFetching || preview.isError} loading={add.isPending}
            onClick={() => preview.data && add.mutate(preview.data.quote)}>{t('Add available dishes to cart', 'دستیاب کھانے کارٹ میں شامل کریں')}</Button>}
      </div>
    </Modal>
  </>
}
