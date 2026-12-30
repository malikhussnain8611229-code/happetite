import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowRight, Plus } from 'lucide-react'
import { catalogApi } from '@/api/endpoints'
import { useLanguage } from '@/app/language'
import { formatMoney } from '@/lib/utils'
import type { Product } from '@/types/api'
import { Button } from '@/components/ui/Button'
import { DishPhoto, useDishText } from './DishContent'

export function isOrderable(dish: Product) {
  return dish.is_available !== false && dish.in_stock !== false
}

function Suggestion({ dish, onAdd, busy }: {
  dish: Product; onAdd?: (dish: Product) => void; busy?: boolean
}) {
  const { t } = useLanguage()
  const { name } = useDishText(dish)
  return <article className="meal-pairing-card flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5">
    <DishPhoto product={dish} className="h-16 w-16 shrink-0 rounded-lg" decorative />
    <div className="min-w-0 flex-1">
      <Link to={`/menu/${encodeURIComponent(String(dish.slug || dish.id))}`} className="font-semibold hover:underline">{name}</Link>
      <p className="mt-1 text-sm text-[var(--primary)]">{formatMoney(dish.discounted_price ?? dish.price)}</p>
    </div>
    {onAdd ? <Button variant="outline" size="sm" className="h-11 min-w-11 px-2" disabled={busy}
      aria-label={`${t('Add', 'شامل کریں')} ${name}`} onClick={() => onAdd(dish)}><Plus className="h-4 w-4" aria-hidden="true" /></Button>
      : <Link className="grid h-11 w-11 shrink-0 place-items-center text-[var(--primary)]"
        to={`/menu/${encodeURIComponent(String(dish.slug || dish.id))}`} aria-label={`${t('View', 'دیکھیں')} ${name}`}><ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>}
  </article>
}

export function DishSuggestions({ product, onAdd, busy }: {
  product: Product; onAdd?: (dish: Product) => void; busy?: boolean
}) {
  const { t } = useLanguage()
  const alternative = !isOrderable(product)
  const categoryId = typeof product.category === 'object' ? product.category?.id : product.category
  const wantsPairings = !alternative && !product.pairing_role
  const sides = useQuery({
    queryKey: ['suggestion-role', 'SIDE'],
    queryFn: () => catalogApi.products({ available: true, pairing_role: 'SIDE', page_size: 8 }),
    enabled: wantsPairings,
  })
  const drinks = useQuery({
    queryKey: ['suggestion-role', 'DRINK'],
    queryFn: () => catalogApi.products({ available: true, pairing_role: 'DRINK', page_size: 8 }),
    enabled: wantsPairings,
  })
  const available = useQuery({
    queryKey: ['suggestion-catalog'],
    queryFn: () => catalogApi.products({ available: true, page_size: 100 }),
    staleTime: 45_000,
    enabled: alternative || (wantsPairings &&
      (sides.isError || drinks.isError || (sides.isSuccess && !sides.data.results.length) ||
        (drinks.isSuccess && !drinks.data.results.length))),
  })
  const category = useQuery({
    queryKey: ['suggestion-category', categoryId],
    queryFn: () => catalogApi.products({ available: true, page_size: 8, category: categoryId }),
    enabled: alternative && !!categoryId,
  })
  const usable = (items: Product[] = []) => items.filter(dish => String(dish.id) !== String(product.id) && isOrderable(dish))
  const candidates = usable(available.data?.results)
  const pick = (curated: Product[], patterns: RegExp[]) =>
    patterns.map(pattern => curated.find(dish => pattern.test(dish.name))).find(Boolean) || curated[0] ||
    patterns.map(pattern => candidates.find(dish => !dish.pairing_role && pattern.test(dish.name))).find(Boolean)
  const side = pick(usable(sides.data?.results), [/naan/i, /samosa|fries|wedges/i])
  const drink = pick(usable(drinks.data?.results), [/lassi/i, /lemonade|chai|drink/i])
  const similar = usable(category.data?.results)
  const dishes = alternative
    ? (similar.length ? similar : candidates).slice(0, 2)
    : [side, drink].filter((dish): dish is Product => !!dish && !product.pairing_role)
  if (!dishes.length) return null
  return <section className="menu-pairings mt-6 space-y-3">
    <h3 className="font-display text-xl font-semibold">{alternative ? t('Try these instead', 'ان کھانوں کو آزمائیں') : t('Make it a meal', 'کھانا مکمل کریں')}</h3>
    <div className="grid gap-2">{dishes.map(dish => <Suggestion key={dish.id} dish={dish} onAdd={onAdd} busy={busy} />)}</div>
  </section>
}
