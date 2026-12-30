import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '@/app/auth'
import { Button } from '@/components/ui/Button'
import { Alert } from '@/components/ui/Alert'
import { config } from '@/lib/config'
import { getErrorMessage } from '@/lib/utils'
import { areaLabels, appearanceKey, presets, publishAppearance, usePublishedAppearance, type Area } from '@/design/appearance'

export function AppearancePage() {
  const { hasRole } = useAuth()
  const admin = hasRole('ADMIN')
  const [area, setArea] = useState<Area>(admin ? 'admin' : 'manager')
  const areas: Area[] = admin ? ['storefront', 'admin', 'manager'] : ['storefront', 'manager']
  return <section className="mx-auto max-w-6xl space-y-5">
    <header>
      <h1 className="font-display text-3xl font-semibold">Appearance</h1>
      <p className="mt-2 text-[var(--muted)]">Choose a design for each area. Publishing applies it to everyone who uses that area.</p>
    </header>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Area to design">
      {areas.map(value => <Button key={value} onClick={() => setArea(value)} variant={area === value ? 'primary' : 'outline'} aria-pressed={area === value}>{areaLabels[value]}</Button>)}
    </div>
    <DesignPicker key={area} area={area} admin={admin} />
  </section>
}

function DesignPicker({ area, admin }: { area: Area; admin: boolean }) {
  const query = usePublishedAppearance(area)
  const client = useQueryClient()
  const [draft, setDraft] = useState<string>()
  const current = query.data?.design ?? 'classic'
  const chosen = draft || current
  const selected = presets.find(item => item.id === chosen) ?? presets[0]
  const save = useMutation({
    mutationFn: (id: string) => publishAppearance(area, id),
    onSuccess: async data => {
      await client.cancelQueries({ queryKey: appearanceKey(area) })
      client.setQueryData(appearanceKey(area), data)
    },
  })
  const suffix = `?design-preview=${encodeURIComponent(selected.id)}`
  const dashboardArea = admin ? '/admin' : '/manager'
  const dashboardPreview = dashboardArea === '/admin' && area === 'manager' ? `${suffix}&preview-area=manager` : suffix

  return <div className="space-y-5">
    {query.isError && <Alert tone="error">Could not load the published design. <button type="button" className="underline" onClick={() => void query.refetch()}>Retry</button></Alert>}
    <div className="surface flex flex-wrap items-center justify-between gap-3 p-4">
      <div>
        <p className="text-sm text-[var(--muted)]">{areaLabels[area]}</p>
        <p className="font-semibold">{selected.name}</p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {area === 'storefront' ? <>
          <Link className="underline" to={`/${suffix}`} target="_blank" rel="noopener">Preview home</Link>
          <Link className="underline" to={`/menu${suffix}`} target="_blank" rel="noopener">Preview menu</Link>
        </> : <Link className="underline" to={dashboardArea + dashboardPreview} target="_blank" rel="noopener">Preview dashboard</Link>}
        <Button disabled={config.demoMode || !query.isSuccess || selected.id === current} loading={save.isPending}
          onClick={() => save.mutate(selected.id)}>Publish design</Button>
      </div>
    </div>
    {config.demoMode && <Alert tone="info">Connect to the Happetite backend to publish a design.</Alert>}
    {save.isError && <Alert tone="error">{getErrorMessage(save.error)}</Alert>}
    <div role="status">{save.isSuccess && <Alert tone="success">Design published for the {areaLabels[area].toLowerCase()}.</Alert>}</div>
    <fieldset className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3" disabled={save.isPending}>
      <legend className="sr-only">Available designs</legend>
      {presets.map(item => <label key={item.id} className="surface design-choice block cursor-pointer p-3">
        <span className="flex items-start gap-2">
          <input type="radio" name="appearance-design" value={item.id} checked={item.id === selected.id}
            onChange={() => { save.reset(); setDraft(item.id) }} />
          <span className="min-w-0">
            <span className="block font-semibold">{item.name}</span>
            <span className="block text-sm text-[var(--muted)]">{item.navigation === 'classic' ? 'Original layout' : item.navigation === 'top' ? 'Top navigation' : 'Collapsible side panel'}</span>
          </span>
          {query.isSuccess && item.id === current && <span className="ms-auto text-xs font-semibold text-[var(--success)]">Live</span>}
        </span>
        <span className="design-choice-swatch" aria-hidden="true">
          {[item.brand, item.accent, item.paper].map(color => <span key={color} style={{ background: color }} />)}
        </span>
      </label>)}
    </fieldset>
  </div>
}
