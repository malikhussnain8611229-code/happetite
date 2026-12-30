import { DesignHero } from '@/design/DesignHero'
import { useStorefrontDesign } from '@/design/DesignContext'
import heroPhoto from "@/assets/storefront-biryani.webp"
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useLanguage } from '@/app/language'
import { DeliveryAreaCheck } from '@/components/customer/DeliveryAreaCheck'
import { DishPhoto, useDishText } from '@/components/customer/DishContent'
import { ScrollReveal } from '@/components/motion/ScrollReveal'
import { ArrowDown, ArrowRight, Bike, CircleCheck, Clock, MapPin, PauseCircle, Phone, ShoppingBag, Wallet } from 'lucide-react'
import { catalogApi } from '@/api/endpoints'
import { Button } from '@/components/ui/Button'
import { PageSkeleton } from '@/components/ui/Spinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { Alert } from '@/components/ui/Alert'
import { formatMoney, pickImageUrl } from '@/lib/utils'
import type { Product } from '@/types/api'

function ProductCard({ product }: { product: Product }) {
  const { name, description } = useDishText(product)
  const { t } = useLanguage()
  const price = product.discounted_price ?? product.price
  const hasDiscount = product.discounted_price != null && String(product.discounted_price) !== String(product.price)
  return (
    <Link to={`/menu/${encodeURIComponent(String(product.slug || product.id))}`} className="surface home-feature group min-w-0 overflow-hidden no-underline">
      <DishPhoto product={product} decorative className="home-feature-image" />
      <div className="home-feature-content flex min-w-0 flex-col gap-2">
        <h3 className="font-display text-xl font-semibold text-[var(--text)]">{name}</h3>
        {description && <p className="line-clamp-2 text-sm leading-relaxed text-[var(--muted)]">{description}</p>}
        {(product.is_available === false || product.in_stock === false) && (
          <span className="text-sm font-semibold text-[var(--warning)]">{t('Unavailable', 'دستیاب نہیں')}</span>
        )}
        <div className="home-feature-price mt-auto flex items-center gap-2">
          <span className="text-base font-semibold text-[var(--primary)]">{formatMoney(price)}</span>
          {hasDiscount && <del className="text-sm text-[var(--muted)]">{formatMoney(product.price)}</del>}
          <ArrowRight className="motion-arrow ms-auto h-4 w-4 text-[var(--primary)]" aria-hidden="true" />
        </div>
      </div>
    </Link>
  )
}

export function HomePage() {
  const design = useStorefrontDesign()
  const { t, language } = useLanguage()
  const restaurantQ = useQuery({ queryKey: ['restaurant'], queryFn: catalogApi.restaurant, retry: false })
  const categoriesQ = useQuery({ queryKey: ['categories', { page: 1 }], queryFn: () => catalogApi.categories({ page: 1 }), retry: false })
  const favoritesQ = useQuery({
    queryKey: ['products', 'house-favorites'],
    queryFn: () => catalogApi.products({ page: 1, page_size: 8, is_featured: true, available: true }),
    retry: false,
  })
  const favorites = favoritesQ.data?.results || []
  const productsQ = useQuery({
    queryKey: ['products', 'house-menu'],
    queryFn: () => catalogApi.products({ page: 1, page_size: 30, available: true }),
    enabled: (favoritesQ.isSuccess || favoritesQ.isError) && favorites.length < 4,
    retry: false,
  })
  const restaurant = restaurantQ.data
  const categories = (categoriesQ.data?.results || []).filter(c => c.is_active !== false)
  const menuProducts = productsQ.data?.results || []
  const withPhoto = (product: Product) => pickImageUrl(product.image) || pickImageUrl(product.images?.[0])
  const products = [...favorites, ...menuProducts.filter(dish => !favorites.some(item => item.id === dish.id))
    .sort((first, second) => Number(!!withPhoto(second)) - Number(!!withPhoto(first)))].slice(0, 4)
  const heroDish = favorites.find(dish => /biryani|karahi/i.test(dish.name) && withPhoto(dish)) || favorites.find(withPhoto)
  const cover = restaurant?.cover_image || (heroDish && withPhoto(heroDish)) || heroPhoto
  const hours = restaurant?.opening_time && restaurant?.closing_time
    ? `${restaurant.opening_time.slice(0, 5)} – ${restaurant.closing_time.slice(0, 5)}`
    : null

  return (
    <div>
      <section className="container-app home-cover-section" aria-labelledby="home-headline">
        {design.id === 'classic' ? <div className="home-cover">
          <img src={cover} fetchPriority="high" alt=""
            onError={event => {
              if (event.currentTarget.src !== new URL(heroPhoto, window.location.href).href) event.currentTarget.src = heroPhoto
            }} />
          <div className="home-cover-copy">
            <p className="home-cover-location"><MapPin className="h-4 w-4" aria-hidden="true" /> {restaurant?.name || 'Happetite'} · {t('Lahore', 'لاہور')}</p>
            <h1 id="home-headline">{t('Dinner starts here.', 'کھانے کی شروعات یہاں سے۔')}</h1>
            <p className="home-cover-description">{restaurant?.description || t('Find biryani, something from the grill, and a sweet finish. Order from the kitchen to your door.', 'بریانی، گرل اور میٹھا۔ کچن سے سیدھا اپنے دروازے تک آرڈر کریں۔')}</p>
            <Link className="home-cover-action" to="/menu">{t('Explore the menu', 'مینو دیکھیں')} <ArrowRight className="h-5 w-5" aria-hidden="true" /></Link>
          </div>
          {heroDish && !restaurant?.cover_image && (
            <Link className="home-cover-dish" to={`/menu/${encodeURIComponent(String(heroDish.slug || heroDish.id))}`}>
              {language === 'ur' ? heroDish.name_ur || heroDish.name : heroDish.name}<ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div> : <DesignHero design={design} restaurant={restaurant} />}
        <div className="home-delivery-strip">
          {restaurant?.is_open != null && <p className="home-delivery-status">
            {restaurant.is_open ? <CircleCheck className="h-5 w-5 text-[var(--success)]" aria-hidden="true" /> : <PauseCircle className="h-5 w-5 text-[var(--warning)]" aria-hidden="true" />}
            {restaurant.is_open ? t('Accepting orders', 'آرڈر جاری ہیں') : t('Orders paused', 'آرڈر فی الحال بند ہیں')}
          </p>}
          <DeliveryAreaCheck restaurant={restaurant} />
          <Link to="/orders" className="home-track-link">{t('Track an order', 'آرڈر کی صورتحال')} <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        </div>
      </section>

      <section className="container-app home-catalog" aria-label={t('Explore the kitchen', 'کچن کا مینو دیکھیں')}>
        <div className="home-category-directory">
          <div className="home-section-heading">
            <h2>{t('Browse by category', 'کیٹیگری کے مطابق دیکھیں')}</h2>
            <ArrowDown className="h-5 w-5 shrink-0" aria-hidden="true" />
          </div>
          {categoriesQ.isLoading && <PageSkeleton lines={4} />}
          {categoriesQ.isError && <Alert tone="error">Could not load categories.</Alert>}
          <ScrollReveal className="home-category-links">
            {categories.map(category => (
              <Link key={String(category.id)} to={`/menu?category=${encodeURIComponent(String(category.id))}`} className="home-category-link group">
                <span>{(language === 'ur' ? category.name_ur || category.name : category.name).replace(/^Sample /, '')}</span>
                <ArrowRight className="motion-arrow h-4 w-4 shrink-0" aria-hidden="true" />
              </Link>
            ))}
          </ScrollReveal>
        </div>
        <div className="home-feature-list">
          <div className="home-section-heading">
            <h2>{t('House favorites', 'ہمارے مقبول کھانے')}</h2>
            <Link to="/menu" className="text-sm font-semibold underline underline-offset-4">{t('Full menu', 'پورا مینو')}</Link>
          </div>
          {(favoritesQ.isLoading || productsQ.isLoading) && <PageSkeleton lines={5} />}
          {(favoritesQ.isError || productsQ.isError) && <Alert tone="error">Could not load products.</Alert>}
          {favoritesQ.isSuccess && productsQ.isSuccess && products.length === 0 && (
            <EmptyState title="Menu coming soon" description="Products will appear here once the restaurant adds them." action={<Link to="/menu" className="no-underline"><Button variant="outline">Open menu</Button></Link>} />
          )}
          <ScrollReveal className="home-feature-grid">
            {products.map(product => <ProductCard key={String(product.id)} product={product} />)}
          </ScrollReveal>
        </div>
      </section>

      <section className="container-app home-how-to grid gap-8 py-12 sm:py-16 lg:grid-cols-[1.25fr_0.75fr]">
        <div>
          <h2 className="font-display text-3xl font-semibold sm:text-4xl">{t('How to order', 'آرڈر کیسے کریں')}</h2>
          <ScrollReveal as="ol" className="mt-5 grid gap-3 sm:grid-cols-3">
            {[
              { icon: ShoppingBag, title: 'Choose your dishes', description: 'Browse the menu and add your favorites to your cart.' },
              { icon: Bike, title: 'Follow your delivery', description: 'Enter an address, place your order and follow the live updates.' },
              { icon: Wallet, title: 'Pay at your door', description: 'Pay cash when the rider delivers your order.' },
            ].map(({ icon: Icon, title, description }) => (
              <li className="order-step surface motion-card p-4 sm:p-5" key={title}>
                <span className="order-step-icon" aria-hidden="true"><Icon className="h-5 w-5" /></span>
                <h3 className="mt-4 font-display text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">{description}</p>
              </li>
            ))}
          </ScrollReveal>
          <Link to="/help" className="mt-5 inline-flex items-center gap-2 font-semibold text-[var(--primary)] underline underline-offset-4">
            Delivery and payment FAQs <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <aside className="kitchen-note rounded-[20px] p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold">{t('The kitchen', 'ہمارا کچن')}</h2>
          <div className="mt-4 space-y-3 text-sm">
            {hours && <p className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0 text-[var(--secondary)]" aria-hidden="true" /> {hours}</p>}
            {restaurant?.address && <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0 text-[var(--secondary)]" aria-hidden="true" /> {restaurant.address}</p>}
            {restaurant?.phone && <a href={`tel:${restaurant.phone}`} className="flex items-center gap-2 underline underline-offset-4"><Phone className="h-4 w-4 text-[var(--secondary)]" aria-hidden="true" /> {restaurant.phone}</a>}
          </div>
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2">
            <Link to="/about" className="text-sm font-semibold underline underline-offset-4">About the restaurant</Link>
            <Link to="/contact" className="text-sm font-semibold underline underline-offset-4">Contact us</Link>
          </div>
        </aside>
      </section>
    </div>
  )
}
