import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLanguage } from '@/app/language'
import { DeliveryAreaCheck } from '@/components/customer/DeliveryAreaCheck'
import type { Restaurant } from '@/types/api'
import type { Design } from './appearance'

const companion = { gallery: ['karahi'], bento: ['grill', 'chai'], mosaic: ['biryani', 'grill'], collage: ['karahi', 'chai'], triptych: ['grill'], strip: ['grill', 'karahi'] } as Record<string, string[]>

export function DesignHero({ design, restaurant }: { design: Design; restaurant?: Restaurant }) {
  const { t } = useLanguage()
  const photos = [design.photo, ...(companion[design.home] ?? [])]
    .map((photo, index, items) => items.indexOf(photo) === index ? photo : ['feast', 'grill', 'biryani', 'karahi'].find(item => !items.includes(item)) || 'feast')
  return <div className="design-hero">
    <div className="design-hero-photos" aria-hidden="true">
      {photos.map((photo, index) => <div key={index} className="design-photograph" data-photo={photo} />)}
    </div>
    <div className="design-hero-copy">
      <p className="design-hero-brand">{restaurant?.name || 'Happetite'}</p>
      <h1 id="home-headline">{t(design.headline, 'کھانے کی شروعات یہاں سے۔')}</h1>
      <p className="design-hero-description">{restaurant?.description || t('Pakistani favourites, fresh from our kitchen.', 'تازہ پاکستانی پکوان، ہمارے کچن سے۔')}</p>
      {design.home === 'delivery' && <DeliveryAreaCheck restaurant={restaurant} />}
      <Link className="design-order" to="/menu">{t('Order now', 'اب آرڈر کریں')}<ArrowRight size={19} aria-hidden="true" /></Link>
    </div>
  </div>
}
