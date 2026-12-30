import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { applyTheme, getInitialTheme, setStoredTheme, type Theme } from '@/lib/storage'

type ThemeContextValue = {
  theme: Theme
  toggle: () => void
  setTheme: (t: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(() => getInitialTheme())

  useEffect(() => {
    applyTheme(theme)
    setStoredTheme(theme)
  }, [theme])

  const value = useMemo(
    () => ({
      theme,
      toggle: () => setThemeState((t) => (t === 'light' ? 'dark' : 'light')),
      setTheme: (t: Theme) => setThemeState(t),
    }),
    [theme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider')
  return ctx
}
