import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { authApi } from '@/api/endpoints'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { useAuth } from '@/app/auth'
import { Spinner } from '@/components/ui/Spinner'
import { getErrorMessage } from '@/lib/utils'

export function VerifyEmailPage() {
  const [sp] = useSearchParams()
  const token = sp.get('token') || sp.get('key') || ''
  const uid = sp.get('uid') || ''
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>(token || uid ? 'loading' : 'idle')
  const [message, setMessage] = useState<string>('')
  const { user, refresh } = useAuth()
  const verification = useRef<{ key: string; result: Promise<unknown> } | null>(null)
  const [resendMsg, setResendMsg] = useState<string | null>(null)
  const [resendErr, setResendErr] = useState<string | null>(null)
  const [resending, setResending] = useState(false)

  useEffect(() => {
    if (!token && !uid) return
    let mounted = true
    ;(async () => {
      try {
        const key = `${uid}:${token}`
        if (verification.current?.key !== key) {
          verification.current = { key, result: authApi.verifyEmail({ token, uid }) }
        }
        await verification.current.result
        if (mounted && user && !user.is_email_verified) void refresh()
        if (mounted) { setStatus('success'); setMessage('Your email has been verified. You can sign in now.') }
      } catch (e) {
        if (mounted) { setStatus('error'); setMessage(getErrorMessage(e)) }
      }
    })()
    return () => { mounted = false }
  }, [token, uid, refresh, user])

  const resend = async (e: React.FormEvent) => {
    e.preventDefault()
    setResendErr(null); setResendMsg(null); setResending(true)
    try {
      await authApi.resendVerification({ email: user?.email ?? '' })
      setResendMsg('Verification email sent. Please check your inbox.')
    } catch (err) {
      setResendErr(getErrorMessage(err))
    } finally { setResending(false) }
  }

  return (
    <div className="container-app py-10 sm:py-16">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-display text-4xl font-semibold text-[var(--text)]">Verify your email</h1>
          <p className="mt-3 text-[var(--muted)]">Confirm your email address to secure your account.</p>
        </div>
        <div className="surface p-6 sm:p-7 space-y-4">
          {status === 'loading' && <Spinner label="Verifying your email..." />}
          {status === 'success' && <Alert tone="success">{message}</Alert>}
          {status === 'error' && <Alert tone="error">{message}</Alert>}
          {status === 'idle' && <Alert tone="info">Open the verification link from your email. Sign in to request a new link.</Alert>}

          {user && !user.is_email_verified && <div className="border-t border-[var(--border)] pt-4">
            <p className="text-sm font-medium text-[var(--text)] mb-3">Resend verification email</p>
            {resendMsg && <div className="mb-3"><Alert tone="success">{resendMsg}</Alert></div>}
            {resendErr && <div className="mb-3"><Alert tone="error">{resendErr}</Alert></div>}
            <form onSubmit={resend} className="space-y-3">
              <Button type="submit" variant="outline" loading={resending}>Resend email</Button>
            </form>
          </div>}

          <p className="text-center text-sm text-[var(--muted)]"><Link to="/login" className="font-medium text-[var(--primary)] no-underline hover:underline">Back to sign in</Link></p>
        </div>
      </div>
    </div>
  )
}
