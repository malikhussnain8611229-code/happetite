import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import type { CSSProperties } from 'react'
import { api } from '@/api/client'
import { useAuth } from '@/app/auth'
import { config } from '@/lib/config'
import registry from './presets.json'

export type Area = 'storefront' | 'admin' | 'manager'
export const areaLabels = { storefront: 'Customer storefront', admin: 'Admin dashboard', manager: 'Manager dashboard' }

function preset([id, name, home, menu, navigation, headline, brand, accent, paper, type, motif, photo]: string[]) {
  return { id, name, home, menu, navigation, headline, brand, accent, paper, type, motif, photo }
}

export const classic = preset(['classic', 'Current blue design', 'classic', 'classic', 'classic', '', '#161F40', '#D1EF7A', '#F1F4FF', 'bold', 'line', 'biryani'])
export const presets = [classic, ...registry.map(preset)]
const designs = new Map(presets.map(item => [item.id, item]))
export type Design = typeof classic
type Setting = { design: string }

const path = (area: Area) => `/restaurant/appearance/${area}/`
export const appearanceKey = (area: Area) => ['appearance', area] as const
export const publishAppearance = (area: Area, design: string) => api.put<Setting>(path(area), { design })

export function usePublishedAppearance(area: Area, enabled = true) {
  return useQuery({
    queryKey: appearanceKey(area),
    enabled,
    queryFn: ({ signal }) => config.demoMode ? Promise.resolve({ design: 'classic' }) : api.get<Setting>(path(area), { signal }),
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
    staleTime: 25_000,
  })
}

export function useAppearance(area: Area, enabled = true) {
  const { hasRole } = useAuth()
  const [search] = useSearchParams()
  const { data } = usePublishedAppearance(area, enabled)
  const allowed = hasRole('ADMIN') || (area !== 'admin' && hasRole('MANAGER'))
  const requested = allowed ? designs.get(search.get('design-preview') || '') : undefined
  const design = enabled ? requested ?? designs.get(data?.design ?? '') ?? classic : classic
  return { design, preview: enabled && !!requested }
}

function readableOn(hex: string) {
  const rgb = [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16) / 255)
  const luminance = rgb.reduce((total, value, i) =>
    total + [0.2126, 0.7152, 0.0722][i] * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4), 0)
  return luminance > 0.179 ? '#111111' : '#FFFFFF'
}

export function designAttributes(design: Design, scope: Area) {
  if (design.id === 'classic') return {}
  return {
    'data-design': design.id,
    'data-design-scope': scope,
    'data-design-home': design.home,
    'data-design-menu': design.menu,
    'data-design-nav': design.navigation,
    'data-design-type': design.type,
    'data-design-motif': design.motif,
    'data-design-dark': readableOn(design.paper) === '#FFFFFF' ? 'true' : undefined,
    style: {
      '--design-brand': design.brand,
      '--design-ink': readableOn(design.brand),
      '--design-accent': design.accent,
      '--design-accent-ink': readableOn(design.accent),
      '--design-paper': design.paper,
    } as CSSProperties,
  }
}
