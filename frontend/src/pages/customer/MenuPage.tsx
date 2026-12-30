import { useStorefrontDesign } from '@/design/DesignContext'
import { ScrollReveal } from '@/components/motion/ScrollReveal'
import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { Search, SlidersHorizontal, X, ShoppingBag, Minus, Plus } from 'lucide-react'
import { catalogApi, customerApi } from '@/api/endpoints'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { PageSkeleton } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { Pagination } from '@/components/common/Pagination'
import { formatMoney, getErrorMessage } from '@/lib/utils'
import { useAuth } from '@/app/auth'
import { useLanguage } from '@/app/language'
import { DeliveryAreaCheck } from '@/components/customer/DeliveryAreaCheck'
import { DishFacts, DishPhoto, useDishText } from '@/components/customer/DishContent'
import { DishSuggestions } from '@/components/customer/DishSuggestions'
import type { CartItem, Product } from '@/types/api'

function ProductCard({ product, onChange, onPreview, line, busy, inspect, selected }: {
  product: Product; line?: CartItem; onChange: (product: Product, delta: 1 | -1) => void
  onPreview: () => void; busy: boolean; inspect?: () => void; selected?: boolean
}) {
  const { t } = useLanguage()
  const { name, description } = useDishText(product)
  const url = `/menu/${encodeURIComponent(String(product.slug || product.id))}`
  const price = product.discounted_price ?? product.price
  const availability = product.in_stock === false ? t('Sold out', 'ختم ہو گیا') : product.is_available === false ? t('Unavailable', 'دستیاب نہیں') : null

  return (
    <article data-selected={selected || undefined} className="surface menu-dish group flex h-full min-w-0 flex-col overflow-hidden transition-shadow hover:shadow-md">
      <div className="relative">
        <button type="button" className="block w-full text-start sm:hidden" aria-label={`${t('Quick view', 'تفصیلات')} ${name}`} onClick={onPreview}>
          <DishPhoto product={product} decorative className="dish-card-photo" />
        </button>
        <Link to={url} aria-hidden="true" tabIndex={-1} className="hidden sm:block">
          <DishPhoto product={product} decorative className="dish-card-photo" />
        </Link>
        {availability && <span className="menu-availability">{availability}</span>}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2 p-3 sm:p-4">
        <h2 className="font-display text-xl leading-tight font-semibold">
          <button type="button" className="text-start leading-tight hover:underline sm:hidden" onClick={onPreview}>{name}</button>
          {inspect ? <button type="button" className="hidden text-start hover:underline sm:inline" aria-pressed={selected} onClick={inspect}>{name}</button>
            : <Link to={url} className="hidden hover:underline sm:inline">{name}</Link>}
        </h2>
        {description && <p className="line-clamp-2 break-words text-sm leading-relaxed text-[var(--muted)]">{description}</p>}
        <DishFacts product={product} />
        <div className="dish-card-actions mt-auto flex flex-wrap items-center justify-between gap-2 pt-3">
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span dir="auto" className="font-semibold text-[var(--primary)]">{formatMoney(price)}</span>
            {Number(price) !== Number(product.price) && <del className="text-[var(--muted)]">{formatMoney(product.price)}</del>}
          </div>
          {line ? <div className="dish-quantity" aria-label={`${name} ${t('quantity', 'کی مقدار')}`}>
            <button type="button" disabled={busy} onClick={() => onChange(product, -1)} aria-label={`${t('Decrease', 'کم کریں')} ${name}`}><Minus className="h-4 w-4" aria-hidden="true" /></button>
            <span aria-live="polite">{line.quantity}</span>
            <button type="button" disabled={busy || !!availability || line.quantity >= 50} onClick={() => onChange(product, 1)} aria-label={`${t('Increase', 'زیادہ کریں')} ${name}`}><Plus className="h-4 w-4" aria-hidden="true" /></button>
          </div> : availability ? (
            <button type="button" className="min-h-11 text-sm font-semibold text-[var(--primary)] underline" onClick={onPreview}>{t('See alternatives', 'متبادل دیکھیں')}</button>
          ) : <Button className="menu-add min-h-11 px-3" onClick={() => onChange(product, 1)} disabled={busy}
            aria-label={`${t('Add', 'شامل کریں')} ${name} ${t('to cart', 'کارٹ میں')}`}>
            <Plus className="h-4 w-4" aria-hidden="true" /> {t('Add', 'شامل کریں')}
          </Button>}
        </div>
      </div>
    </article>
  )
}

function QuickDish({ dish, onClose, onAdd, busy, message }: {
  dish: Product; onClose: () => void; onAdd: (dish: Product, delta: 1) => void; busy: boolean
  message: { tone: 'success' | 'error'; text: string } | null
}) {
  const { name, description } = useDishText(dish)
  const { t } = useLanguage()
  return <Modal open onClose={onClose} title={name} wide sheet>
    <DishPhoto className="aspect-[16/9] rounded-xl" product={dish} />
    {description && <p className="my-3 text-sm leading-relaxed">{description}</p>}
    <DishFacts product={dish} full />
    {message && <div className="mt-3" role="status"><Alert tone={message.tone}>{message.text}</Alert></div>}
    <div className="mt-4 flex flex-wrap items-center gap-3">
      {dish.is_available !== false && dish.in_stock !== false && <Button loading={busy} onClick={() => onAdd(dish, 1)}>
        <Plus className="h-4 w-4" aria-hidden="true" /> {t('Add to cart', 'کارٹ میں شامل کریں')} · {formatMoney(dish.discounted_price ?? dish.price)}
      </Button>}
      <Link className="inline-flex min-h-11 items-center font-semibold underline" to={`/menu/${encodeURIComponent(String(dish.slug || dish.id))}`}>{t('Full dish details', 'کھانے کی مکمل تفصیل')}</Link>
    </div>
    <DishSuggestions product={dish} onAdd={item => onAdd(item, 1)} busy={busy} />
  </Modal>
}

export function MenuPage() {
  const design = useStorefrontDesign()
  const [selected, setSelected] = useState<string>()
  const { t, language } = useLanguage()
  const [sp, setSp] = useSearchParams()
  const qc = useQueryClient()
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, hasRole } = useAuth()
  const [searchInput, setSearchInput] = useState(sp.get('search') || '')
  const [showFilters, setShowFilters] = useState(false)
  const [filterError, setFilterError] = useState('')
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [preview, setPreview] = useState<Product | null>(null)
  const busyLock = useRef(false)
  const restaurant = useQuery({ queryKey: ['restaurant'], queryFn: catalogApi.restaurant })
  const cartQ = useQuery({ queryKey: ['cart'], queryFn: customerApi.cart, enabled: isAuthenticated && hasRole('CUSTOMER') })
  const cartLines = isAuthenticated && hasRole('CUSTOMER') ? cartQ.data?.items ?? [] : []
  const lineFor = (product: Product) => cartLines.find(line =>
    String(typeof line.product === 'object' ? line.product.id : line.product) === String(product.id))


  const page = Number(sp.get('page') || '1')
  const category = sp.get('category') || ''
  const search = sp.get('search') || ''
  const ordering = sp.get('ordering') || ''
  const available = sp.get('available') || ''
  const minPrice = sp.get('min_price') || ''
  const maxPrice = sp.get('max_price') || ''
  const spice = sp.get('spice_level') || ''
  const filterCount = Number(!!spice) + Number(!!ordering) + Number(!!available) + Number(!!(minPrice || maxPrice))
  useEffect(() => setSearchInput(search), [search])

  const categoriesQ = useQuery({ queryKey: ['categories', 'all'], queryFn: () => catalogApi.categories({ page: 1 }), retry: false })
  const productsQ = useQuery({
    queryKey: ['products', { page, category, search, ordering, available, minPrice, maxPrice, spice }],
    queryFn: () => catalogApi.products({
      page,
      page_size: 30,
      category: category || undefined,
      search: search || undefined,
      ordering: ordering || undefined,
      spice_level: spice || undefined,
      is_available: available === 'true' ? true : available === 'false' ? false : undefined,
      min_price: minPrice || undefined,
      max_price: maxPrice || undefined,
    }),
  })

  const cartMutation = useMutation({
    mutationFn: async ({ product, delta }: { product: Product; delta: 1 | -1 }) => {
      const line = lineFor(product)
      if (delta === 1) return customerApi.addCartItem({ product: product.id, quantity: 1 })
      if (!line) return
      if (line.quantity === 1) return customerApi.removeCartItem(line.id)
      return customerApi.updateCartItem(line.id, { quantity: line.quantity - 1 })
    },
    onSuccess: (_result, { product, delta }) => {
      const name = language === 'ur' ? product.name_ur || product.name : product.name
      setMsg({ tone: 'success', text: delta === 1 ? t(`${name} added to cart.`, `${name} کارٹ میں شامل ہو گیا۔`) : t('Cart updated.', 'کارٹ اپ ڈیٹ ہو گیا۔') })
      return qc.invalidateQueries({ queryKey: ['cart'] })
    },
    onError: (error) => { setMsg({ tone: 'error', text: getErrorMessage(error) }); void qc.invalidateQueries({ queryKey: ['cart'] }) },
    onSettled: () => { busyLock.current = false },
  })

  const categories = categoriesQ.data?.results || []
  const products = productsQ.data?.results || []

  const detailed = design.menu === 'detail'
  const grouped = ['bands', 'chapters', 'sections'].includes(design.menu)
  const selectedDish = products.find(product => String(product.id) === selected) ?? products[0]
  const groups = new Map<string, Product[]>()
  if (grouped) for (const product of products) {
    const name = categories.find(item => String(item.id) === String(typeof product.category === 'object' ? product.category?.id : product.category))
    const label = language === 'ur' && name?.name_ur ? name.name_ur : product.category_name || name?.name || t('Other dishes', 'دیگر کھانے')
    groups.set(label, [...(groups.get(label) ?? []), product])
  }

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(sp)
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === '') next.delete(k)
      else next.set(k, v)
    }
    if (!('page' in patch)) next.set('page', '1')
    setSp(next, { preventScrollReset: true })
  }

  const changeQuantity = (product: Product, delta: 1 | -1) => {
    if (!isAuthenticated) { navigate('/login', { state: { from: location } }); return }
    if (!hasRole('CUSTOMER')) { setMsg({ tone: 'error', text: t('Only customer accounts can place orders.', 'صرف گاہک آرڈر کر سکتے ہیں۔') }); return }
    if (busyLock.current) return
    busyLock.current = true
    setMsg(null)
    cartMutation.mutate({ product, delta })
  }

  const applySearch = (e: React.FormEvent) => { e.preventDefault(); update({ search: searchInput.trim() || null }) }
  const clearFilters = () => {
    setSearchInput('')
    const previewId = sp.get('design-preview')
    setSp(previewId ? { 'design-preview': previewId } : {}, { preventScrollReset: true })
  }
  const hasFilters = !!(category || search || ordering || available || minPrice || maxPrice || spice)

  function applyFilters(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const values = new FormData(event.currentTarget)
    const min = String(values.get('min_price') || '')
    const max = String(values.get('max_price') || '')
    if (min && max && Number(min) > Number(max)) {
      setFilterError('Maximum price must be at least the minimum price.')
      return
    }
    update({
      ordering: String(values.get('ordering') || ''),
      spice_level: String(values.get('spice_level') || ''),
      available: String(values.get('available') || ''),
      min_price: min,
      max_price: max,
    })
    setShowFilters(false)
  }

  return (
    <div className="container-app pb-8 sm:pb-10">
      <div className="menu-title-panel flex items-end justify-between gap-3">
        <div className="motion-stagger">
          <h1 className="font-display text-4xl font-semibold text-[var(--text)] sm:text-5xl">{t('The Happetite menu', 'ہیپیٹائٹ مینو')}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--muted)] sm:text-base">{t('Start with biryani or something from the grill, add a side, and save room for dessert.', 'بریانی یا گرل سے شروع کریں، ساتھ کوئی سائیڈ لیں، اور میٹھے کے لیے جگہ رکھیں۔')}</p>
        </div>
        {(!isAuthenticated || hasRole('CUSTOMER')) && (
          <Link to="/cart" className="hidden min-h-11 shrink-0 items-center gap-2 rounded-lg border border-[var(--border)] px-4 text-sm font-semibold hover:bg-[var(--surface-alt)] focus-visible:outline-2 focus-visible:outline-[var(--ring)] lg:inline-flex">
            <ShoppingBag className="h-4 w-4" aria-hidden="true" /> {t('View cart', 'کارٹ دیکھیں')}
          </Link>
        )}
      </div>

      <DeliveryAreaCheck restaurant={restaurant.data} />

      <Modal open={showFilters} onClose={() => setShowFilters(false)} title={t('Filter the menu', 'مینو فلٹر کریں')}>
        <form className="space-y-4" onSubmit={applyFilters}>
          <Select name="ordering" label="Sort by" defaultValue={ordering}>
            <option value="">Default</option>
            <option value="price">Price: low to high</option>
            <option value="-price">Price: high to low</option>
            <option value="name">Name</option>
            <option value="-created_at">Newest</option>
          </Select>
          <Select name="available" label="Availability" defaultValue={available}>
            <option value="">All items</option>
            <option value="true">Available only</option>
            <option value="false">Unavailable only</option>
          </Select>
          <Select name="spice_level" label={t('Spice level', 'مصالحے کی شدت')} defaultValue={spice}>
            <option value="">{t('Any spice level', 'کوئی بھی سطح')}</option>
            <option value="MILD">{t('Mild', 'ہلکا')}</option>
            <option value="MEDIUM">{t('Medium', 'درمیانہ')}</option>
            <option value="HOT">{t('Hot', 'تیز')}</option>
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input name="min_price" label="Min price" type="number" min="0" step="0.01" defaultValue={minPrice} />
            <Input name="max_price" label="Max price" type="number" min="0" step="0.01" defaultValue={maxPrice} />
          </div>
          {filterError && <Alert tone="error">{filterError}</Alert>}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button variant="ghost" onClick={() => { update({ ordering: null, available: null, spice_level: null, min_price: null, max_price: null }); setShowFilters(false) }}>Reset filters</Button>
            <Button type="submit">Apply filters</Button>
          </div>
        </form>
      </Modal>

      <div className="menu-browser">
      <aside className="menu-controls" aria-label={t('Menu controls', 'مینو کے اختیارات')}>
        <div className="menu-tools">
          <form onSubmit={applySearch} className="flex min-w-0 flex-1 items-end gap-2">
            <div className="min-w-0 flex-1">
              <Input aria-label={t('Search the menu', 'مینو میں تلاش کریں')} placeholder={t('Search the menu', 'مینو میں تلاش کریں')} value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            </div>
            <Button aria-label={t('Search', 'تلاش کریں')} type="submit" variant="secondary" className="min-h-[46px] px-3 sm:px-5">
              <Search className="h-4 w-4" aria-hidden="true" /><span className="hidden sm:inline">{t('Search', 'تلاش کریں')}</span>
            </Button>
          </form>
          <Button aria-haspopup="dialog" variant="outline" className="min-h-[46px] px-3 sm:px-5" onClick={() => { setFilterError(''); setShowFilters(true) }}>
            <SlidersHorizontal className="h-4 w-4" aria-hidden="true" /> {t('Filters', 'فلٹر')}{filterCount > 0 && ` (${filterCount})`}
          </Button>
        </div>
        {categories.length > 0 && (
          <div className="menu-category-options" role="group" aria-label="Menu categories">
            <button type="button" aria-pressed={!category} onClick={() => update({ category: null })} className={cnChip(!category)}>{t('All items', 'تمام کھانے')}</button>
            {categories.filter(c => c.is_active !== false).map(c => (
              <button type="button" key={String(c.id)} aria-pressed={category === String(c.id)} onClick={() => update({ category: String(c.id) })} className={cnChip(category === String(c.id))}>{language === 'ur' ? c.name_ur || c.name : c.name}</button>
            ))}
          </div>
        )}
        {categoriesQ.isError && <Button className="mt-1" variant="ghost" size="sm" onClick={() => void categoriesQ.refetch()}>Retry loading categories</Button>}
        <div role="status" className="sr-only">{msg?.tone === 'success' ? msg.text : ''}</div>
        {msg && <div className={msg.tone === 'success' ? 'mt-2 hidden lg:block' : 'mt-2'}><Alert tone={msg.tone}>{msg.text}</Alert></div>}
      </aside>
        <div className="menu-results">
      {search && (
        <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="break-all">Search results for “{search}”</span>
          <Button variant="ghost" size="sm" onClick={() => update({ search: null })}><X className="h-4 w-4" aria-hidden="true" /> Clear search</Button>
        </div>
      )}
      {productsQ.isLoading && <PageSkeleton lines={8} />}
      {productsQ.isError && (
        <Alert tone="error" title="Could not load the menu">
          <Button variant="outline" size="sm" onClick={() => void productsQ.refetch()}>Try again</Button>
        </Alert>
      )}
      {!productsQ.isLoading && !productsQ.isError && products.length === 0 && (
        <EmptyState title="No items found" description={hasFilters ? 'Try adjusting your filters or search.' : 'The menu will appear here once items are available.'} action={hasFilters ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : undefined} />
      )}
      {products.length > 0 && (
        <>
          <p className="menu-results-count" aria-live="polite">{productsQ.data?.count ?? products.length} {t('matching dishes', 'مطابق کھانے')}</p>
          <div className="designed-menu-results">
            <div className="min-w-0">
              {(grouped ? [...groups.entries()] : [['', products] as const]).map(([label, dishes]) => <section key={label} className={grouped ? 'design-menu-group' : undefined}>
                {label && <h2>{label}</h2>}
                <ScrollReveal className="menu-dishes grid gap-3 sm:gap-5">
                  {dishes.map(product => <ProductCard key={String(product.id)} product={product} line={lineFor(product)} onChange={changeQuantity}
                    inspect={detailed ? () => setSelected(String(product.id)) : undefined} selected={detailed && product.id === selectedDish?.id}
                    onPreview={() => { setMsg(null); setPreview(product) }} busy={cartMutation.isPending} />)}
                </ScrollReveal>
              </section>)}
            </div>
            {detailed && selectedDish && <aside className="surface design-menu-extra design-dish-detail" aria-label={t('Selected dish', 'منتخب کھانا')}>
              <DishPhoto product={selectedDish} />
              <div>
                <h2 className="font-display text-2xl">{language === 'ur' ? selectedDish.name_ur || selectedDish.name : selectedDish.name}</h2>
                <p className="my-2">{language === 'ur' ? selectedDish.description_ur || selectedDish.description : selectedDish.description}</p>
                <DishFacts product={selectedDish} full />
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {selectedDish.is_available !== false && selectedDish.in_stock !== false &&
                    <Button loading={cartMutation.isPending} onClick={() => changeQuantity(selectedDish, 1)}>{t('Add to cart', 'کارٹ میں شامل کریں')} · {formatMoney(selectedDish.discounted_price ?? selectedDish.price)}</Button>}
                  <Link className="underline" to={`/menu/${encodeURIComponent(String(selectedDish.slug || selectedDish.id))}`}>{t('Full dish details', 'کھانے کی مکمل تفصیل')}</Link>
                </div>
              </div>
            </aside>}
            {design.menu === 'order' && (!isAuthenticated || hasRole('CUSTOMER')) &&
              <aside className="surface design-menu-extra design-cart-preview" aria-label={t('Your order', 'آپ کا آرڈر')}>
                <h2 className="font-display text-xl">{t('Your cart', 'آپ کا کارٹ')}</h2>
                {!cartLines.length && <p>{t('Add a dish to start your order.', 'آرڈر شروع کرنے کے لیے کھانا شامل کریں۔')}</p>}
                {cartLines.map(line => <p className="design-cart-line" key={line.id}><span>{line.quantity} × {typeof line.product === 'object' ? line.product.name : line.product_name}</span></p>)}
                {!!cartLines.length && <p className="font-semibold">{t('Subtotal', 'اشیا کی قیمت')} · {formatMoney(cartQ.data?.subtotal, cartQ.data?.currency)}</p>}
                <Link className="design-order" to={cartLines.length ? '/checkout' : '/cart'}>{cartLines.length ? t('Checkout', 'چیک آؤٹ') : t('View cart', 'کارٹ دیکھیں')}</Link>
              </aside>}
          </div>
          <Pagination
            page={page}
            hasPrev={!!productsQ.data?.previous || page > 1}
            hasNext={!!productsQ.data?.next}
            onPageChange={(p) => update({ page: String(p) })}
          />
        </>
      )}
        </div>
      </div>

      {preview && <QuickDish dish={preview} busy={cartMutation.isPending} message={msg}
        onClose={() => setPreview(null)} onAdd={changeQuantity} />}
    </div>
  )
}

function cnChip(active: boolean) {
  return `inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[var(--ring)] ${active ? 'bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary)]/20' : 'bg-[var(--surface)] text-[var(--muted)] border-[var(--border)] hover:text-[var(--text)] hover:bg-[var(--surface-alt)]'}`
}
