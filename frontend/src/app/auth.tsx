import { ApiClientError } from '@/api/client'
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi } from '@/api/endpoints'
import type { User } from '@/types/api'

type AuthContextValue = {
  user: User | null
  isLoading: boolean
  isAuthenticated: boolean
  hasRole: (...roles: string[]) => boolean
  hasPermission: (perm: string) => boolean
  refresh: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const qc = useQueryClient()
  const [forcedOut, setForcedOut] = useState(false)

  const meQuery = useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return await authApi.me()
      } catch (e: any) {
        if (e?.status === 401) return null
        throw e
      }
    },
    retry: false,
    staleTime: 30_000,
  })

  useEffect(() => {
    const onUnauthorized = () => {
      setForcedOut(true)
      qc.removeQueries({ predicate: query => query.queryKey[0] !== 'me' })
      qc.setQueryData(['me'], null)
    }
    window.addEventListener('happetite:unauthorized', onUnauthorized)
    return () => window.removeEventListener('happetite:unauthorized', onUnauthorized)
  }, [qc])

  useEffect(() => {
    if (meQuery.data) setForcedOut(false)
  }, [meQuery.data])

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } catch (error) {
      if (!(error instanceof ApiClientError && error.status === 401)) {
        window.alert('Could not sign out. Please try again.')
        return
      }
    }
    qc.setQueryData(['me'], null)
    qc.removeQueries({ predicate: query => query.queryKey[0] !== "me" })
    setForcedOut(true)
  }, [qc])

  const refresh = useCallback(async () => {
    await qc.invalidateQueries({ queryKey: ['me'] })
  }, [qc])

  const user = forcedOut ? null : (meQuery.data ?? null)

  const value = useMemo<AuthContextValue>(() => ({
    user,
    isLoading: meQuery.isLoading,
    isAuthenticated: !!user,
    hasRole: (...roles: string[]) => !!user && roles.includes(user.role),
    hasPermission: (perm: string) => {
      if (!user) return false
      if (user.role === 'ADMIN') return true
      if (user.role !== 'MANAGER') return false
      return Array.isArray(user.permissions) ? user.permissions.includes(perm) : false
    },
    refresh,
    logout,
  }), [user, meQuery.isLoading, refresh, logout])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
