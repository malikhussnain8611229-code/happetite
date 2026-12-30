import { ApiClientError } from '@/api/client'
import { customerApi } from '@/api/endpoints'

type CheckoutBody = Parameters<typeof customerApi.checkout>[0]
export type CheckoutAttempt = { key: string; body: CheckoutBody }

export function loadCheckoutAttempt(storageKey: string): CheckoutAttempt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') as CheckoutAttempt | null
    return value?.key && value.body?.address_id ? value : null
  } catch {
    return null
  }
}

export function saveCheckoutAttempt(storageKey: string, attempt: CheckoutAttempt | null) {
  try {
    if (attempt) sessionStorage.setItem(storageKey, JSON.stringify(attempt))
    else sessionStorage.removeItem(storageKey)
  } catch {
    // Keep the in-memory attempt when storage is blocked.
  }
}

export function newCheckoutAttempt(body: CheckoutBody): CheckoutAttempt {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(16)), value => value.toString(16).padStart(2, '0')).join('')
  return { body, key }
}

export function hasUncertainOutcome(error: unknown) {
  return !(error instanceof ApiClientError) || error.status >= 500 ||
    [200, 201, 401, 408, 429].includes(error.status)
}
