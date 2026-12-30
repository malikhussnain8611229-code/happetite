import { config } from '@/lib/config'
import type { ApiError } from '@/types/api'

export class ApiClientError extends Error {
  status: number
  data: ApiError | null
  constructor(status: number, data: ApiError | null, message?: string) {
    super(data?.code === 'validation_error' && data
      ? Object.entries(data).filter(([key]) => !['code', 'message'].includes(key)).map(([key, value]) => `${key.replaceAll('_', ' ')}: ${value}`).join(' · ') || message
      : message || data?.detail || data?.message || `Request failed (${status})`)
    this.name = 'ApiClientError'
    this.status = status
    this.data = data
  }
}

function getCookie(name: string): string | null {
  const value = `; ${document.cookie}`
  const parts = value.split(`; ${name}=`)
  if (parts.length === 2) return parts.pop()!.split(';').shift() || null
  return null
}

function isFormData(body: unknown): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData
}

function buildUrl(path: string, params?: Record<string, string | number | boolean | null | undefined>): string {
  const base = path.startsWith('http') ? path : `${config.apiBaseUrl}${path.startsWith('/') ? '' : '/'}${path}`
  const url = new URL(base, window.location.origin)
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === '') continue
      url.searchParams.set(k, String(v))
    }
  }
  // When base is absolute (http) URL() uses it; when relative we built against origin then return pathname+search
  if (/^https?:/.test(base)) return url.toString()
  return `${url.pathname}${url.search}${url.hash}`
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  params?: Record<string, string | number | boolean | null | undefined>
  body?: unknown
  skipAuthRedirect?: boolean
  responseType?: 'blob'
}

async function parseResponse(res: Response): Promise<unknown> {
  const text = await res.text()
  if (!text) return null
  const ct = res.headers.get('content-type') || ''
  if (ct.includes('application/json')) {
    try { return JSON.parse(text) } catch { return text }
  }
  try { return JSON.parse(text) } catch { return text }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { params, body, headers, skipAuthRedirect, responseType, ...rest } = options
  const method = (rest.method || 'GET').toUpperCase()
  const url = buildUrl(path, params)

  const finalHeaders = new Headers(headers || {})
  const unsafe = !['GET', 'HEAD', 'OPTIONS', 'TRACE'].includes(method)
  if (unsafe) {
    const csrf = new URL(url, window.location.origin).origin === window.location.origin
      ? getCookie('happetite_csrftoken') || await fetchCsrf()
      : await fetchCsrf()
    finalHeaders.set('X-CSRFToken', csrf)
  }

  let payload: BodyInit | undefined
  if (body !== undefined && body !== null) {
    if (isFormData(body) || body instanceof URLSearchParams || typeof body === 'string') {
      payload = body as BodyInit
    } else {
      if (!finalHeaders.has('Content-Type')) finalHeaders.set('Content-Type', 'application/json')
      payload = JSON.stringify(body)
    }
  }
  if (!finalHeaders.has('Accept')) finalHeaders.set('Accept', 'application/json')

  const res = await fetch(url, {
    ...rest,
    method,
    headers: finalHeaders,
    body: payload,
    credentials: 'include',
  })

  if (res.ok && responseType === 'blob') return await res.blob() as T
  const payloadData = await parseResponse(res)
  const envelope = payloadData as { success?: boolean; data?: T; error?: { code?: string; message?: string; details?: ApiError } } | null
  const data = envelope?.success === true ? envelope.data : payloadData


  if (!res.ok) {
    const errData = envelope?.error?.message
      ? { ...envelope.error.details, message: envelope.error.message, code: envelope.error.code }
      : (data && typeof data === 'object' ? (data as ApiError) : null)
    const err = new ApiClientError(res.status, errData, errData?.detail || errData?.message)
    if (res.status === 401 && !skipAuthRedirect) {
      window.dispatchEvent(new CustomEvent('happetite:unauthorized'))
    }
    if (res.status === 403) {
      window.dispatchEvent(new CustomEvent('happetite:forbidden'))
    }
    throw err
  }

  if (res.status !== 204 && envelope?.success !== true && payloadData !== null) throw new ApiClientError(res.status, null, 'Unexpected response from the Happetite API.')
  return data as T
}

let csrfRequest: Promise<string> | undefined

function fetchCsrf() {
  csrfRequest ??= apiRequest<{ csrf_token: string }>('/auth/csrf/', { skipAuthRedirect: true })
    .then(data => data.csrf_token)
    .finally(() => { csrfRequest = undefined })
  return csrfRequest
}

export const api = {
  get: <T>(path: string, options?: RequestOptions) => apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) => apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => apiRequest<T>(path, { ...options, method: 'PUT', body }),
  del: <T>(path: string, options?: RequestOptions) => apiRequest<T>(path, { ...options, method: 'DELETE' }),
}

export function getFieldError(data: ApiError | null | undefined, field: string): string | undefined {
  if (!data) return undefined
  const v = data[field]
  if (Array.isArray(v)) return v.filter(Boolean).join(' ')
  if (typeof v === 'string') return v
  return undefined
}

export function getNonFieldErrors(data: ApiError | null | undefined): string[] {
  if (!data) return []
  const out: string[] = []
  for (const key of ['detail', 'message', 'non_field_errors', 'error']) {
    const v = data[key]
    if (typeof v === 'string' && v) out.push(v)
    if (Array.isArray(v)) out.push(...v.filter((x): x is string => typeof x === 'string'))
  }
  return [...new Set(out)]
}
