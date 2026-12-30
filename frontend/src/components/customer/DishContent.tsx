import { useState } from 'react'
import { Flame, UtensilsCrossed } from 'lucide-react'
import { useLanguage } from '@/app/language'
import { cn, pickImageUrl } from '@/lib/utils'
import type { Product } from '@/types/api'

export function useDishText(product: Product) {
  const { language } = useLanguage()
  const name = language === 'ur' && product.name_ur ? product.name_ur : product.name
  const description = language === 'ur' && product.description_ur ? product.description_ur : product.description
  return { name, description }
}

export function DishPhoto({ product, className, priority = false, decorative = false }: {
  product: Product; className?: string; priority?: boolean; decorative?: boolean
}) {
  const src = pickImageUrl(product.image) || pickImageUrl(product.images?.[0])
  const [failed, setFailed] = useState<string | null>(null)
  const { name } = useDishText(product)
  const credit = !decorative && src?.includes('chicken-karahi-kskhh') && src !== failed
  return (
    <div className={cn('relative overflow-hidden bg-[var(--surface-alt)]', className)}>
      {src && src !== failed ? <img src={src} alt={decorative ? '' : name} onError={() => setFailed(src)}
        className="absolute inset-0 h-full w-full object-cover" loading={priority ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'} decoding="async" />
        : <div className="absolute inset-0 grid place-items-center text-[var(--secondary)]" aria-hidden="true"><UtensilsCrossed className="h-8 w-8" /></div>}
      {credit && <div className="absolute bottom-2 end-2 rounded bg-[#21180bdd] px-2 py-1 text-[11px] text-white">
        <a href="https://commons.wikimedia.org/wiki/File:Chicken_Karahi_in_Pakistan.jpg" className="underline">Kskhh</a>
        {' · '}<a href="https://creativecommons.org/licenses/by-sa/4.0/" className="underline">CC BY-SA 4.0</a>
      </div>}
    </div>
  )
}

export function DishFacts({ product, full = false }: { product: Product; full?: boolean }) {
  const { t } = useLanguage()
  const levels = { MILD: t('Mild', 'ہلکا مصالحہ'), MEDIUM: t('Medium spice', 'درمیانہ مصالحہ'), HOT: t('Hot', 'تیز مصالحہ') }
  if (!full && !product.spice_level && !product.serving_size) return null
  return <div className="space-y-3">
    {(product.spice_level || product.serving_size) && <div className="flex flex-wrap gap-2">
      {product.spice_level && <span className="dish-fact"><Flame className="h-3.5 w-3.5" aria-hidden="true" /> {levels[product.spice_level]}</span>}
      {product.serving_size && <span className="dish-fact">{product.serving_size}</span>}
    </div>}
    {full && <dl className="space-y-3 border-t border-[var(--border)] pt-3 text-sm">
      {product.ingredients && <div><dt className="font-semibold">{t('Ingredients', 'اجزا')}</dt><dd className="mt-1 whitespace-pre-line">{product.ingredients}</dd></div>}
      <div>
        <dt className="font-semibold">{t('Allergens', 'الرجی پیدا کرنے والے اجزا')}</dt>
        <dd className="mt-1 whitespace-pre-line">{product.allergens ||
          t('Allergen information is not listed for this dish. Contact the kitchen before ordering if you have a food allergy.',
            'اس کھانے کی الرجی سے متعلق معلومات درج نہیں ہیں۔ اگر آپ کو الرجی ہے تو آرڈر سے پہلے ریسٹورنٹ سے رابطہ کریں۔')}</dd>
      </div>
    </dl>}
  </div>
}
