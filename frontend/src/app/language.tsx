import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react'

type Language = 'en' | 'ur'
const LanguageContext = createContext<{ language: Language; toggleLanguage: () => void }>({
  language: 'en', toggleLanguage: () => {},
})

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try { return localStorage.getItem('happetite-language') === 'ur' ? 'ur' : 'en' }
    catch { return 'en' }
  })
  useLayoutEffect(() => {
    document.documentElement.lang = language
    document.documentElement.dir = language === 'ur' ? 'rtl' : 'ltr'
    try { localStorage.setItem('happetite-language', language) } catch { /* Storage is optional. */ }
  }, [language])
  return <LanguageContext.Provider value={{
    language, toggleLanguage: () => setLanguage(value => value === 'ur' ? 'en' : 'ur'),
  }}>{children}</LanguageContext.Provider>
}

export function useLanguage() {
  const context = useContext(LanguageContext)
  return { ...context, t: (english: string, urdu: string) => context.language === 'ur' ? urdu : english }
}
