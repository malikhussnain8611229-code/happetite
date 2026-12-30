export const config = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, ''),
  wsBaseUrl: (import.meta.env.VITE_WS_BASE_URL || `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`).replace(/\/$/, ''),
  appName: 'Happetite',
  demoMode: String(import.meta.env.VITE_DEMO_MODE || '').toLowerCase() === 'true',
} as const
