import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'
import { useLanguage } from '@/app/language'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/utils'

interface InstallPrompt extends Event {
  prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: minimal-ui)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true ||
    document.referrer.startsWith('android-app://')
}

export function InstallApp({ className }: { className?: string }) {
  const { t } = useLanguage()
  const label = t('Install Happetite', 'ہیپیٹائٹ انسٹال کریں')
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [installed, setInstalled] = useState(isStandalone)
  const [dialogOpen, setDialogOpen] = useState(false)

  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    const onInstalled = () => { setInstalled(true); setPrompt(null); setDialogOpen(false) }
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])

  async function install() {
    if (!prompt) { setDialogOpen(true); return }
    try {
      const result = await prompt.prompt()
      if (result.outcome === 'accepted') setInstalled(true)
    } catch {
      setDialogOpen(true)
    } finally {
      setPrompt(null)
    }
  }

  if (installed) return null
  return <>
    <button type="button" onClick={() => void install()} aria-label={label} title={label}
      className={cn('inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[var(--border)] px-2.5 text-sm font-semibold text-[var(--text)] hover:bg-[var(--surface-alt)]', className)}>
      <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </button>
    <Modal open={dialogOpen} onClose={() => setDialogOpen(false)} title={label}>
      <div className="space-y-4 text-sm leading-relaxed">
        {!window.isSecureContext && <p>{t('Open Happetite over HTTPS to install it from this device.', 'اس آلے پر انسٹال کرنے کے لیے ہیپیٹائٹ HTTPS پر کھولیں۔')}</p>}
        <p><strong>Android:</strong> {t('In Chrome, open the browser menu and choose Install or Add to Home screen.', 'کروم مینو میں Install یا Add to Home screen منتخب کریں۔')}</p>
        <p><strong>iPhone / iPad:</strong> {t('In Safari, tap Share, then Add to Home Screen. Turn on Open as Web App if offered.', 'سفاری میں Share پھر Add to Home Screen منتخب کریں۔ اگر Open as Web App نظر آئے تو اسے آن کریں۔')}</p>
        <p><strong>{t('Laptop', 'لیپ ٹاپ')}:</strong> {t('Use the install icon in Chrome or Edge. In Safari on macOS, choose File → Add to Dock.', 'کروم یا ایج میں انسٹال آئیکن استعمال کریں۔ میک کی سفاری میں File → Add to Dock منتخب کریں۔')}</p>
        <p className="text-[var(--muted)]">{t('Menu availability, checkout, and live tracking need an internet connection.', 'مینو، چیک آؤٹ اور لائیو ٹریکنگ کے لیے انٹرنیٹ ضروری ہے۔')}</p>
      </div>
    </Modal>
  </>
}
