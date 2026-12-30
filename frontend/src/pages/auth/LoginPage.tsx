import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from 'lucide-react'
import { authApi } from '@/api/endpoints'
import { useAuth } from '@/app/auth'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { getErrorMessage } from '@/lib/utils'
import { config } from '@/lib/config'
import { redirectAfterLogin } from '@/app/guards'
import { ApiClientError, getFieldError, getNonFieldErrors } from '@/api/client'
import type { User } from '@/types/api'

const schema = z.object({
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
  password: z.string().min(1, 'Password is required'),
})
type FormData = z.infer<typeof schema>

export function LoginPage() {
  const nav = useNavigate()
  const loc = useLocation()
  const { refresh } = useAuth()
  const [show, setShow] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormData) => {
    setServerError(null)
    try {
      await authApi.csrf().catch(() => null)
      const res = await authApi.login({ email: values.email, password: values.password })
      await refresh()
      const user: User = res.user
      nav(redirectAfterLogin(loc.state, user.role), { replace: true })
    } catch (e) {
      if (e instanceof ApiClientError) {
        const fe = getFieldError(e.data, 'email') || getFieldError(e.data, 'username')
        const fp = getFieldError(e.data, 'password')
        if (fe) setError('email', { message: fe })
        if (fp) setError('password', { message: fp })
        const non = getNonFieldErrors(e.data)
        setServerError(non[0] || getErrorMessage(e))
      } else {
        setServerError(getErrorMessage(e))
      }
    }
  }

  return (
    <div className="container-app py-10 sm:py-16">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--secondary)]">Welcome back</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[var(--text)]">Sign in to Happetite</h1>
          <p className="mt-3 text-[var(--muted)]">Use your Happetite email and password to open your account.</p>
        </div>
        <div className="surface p-6 sm:p-7">
          {serverError && <div className="mb-4"><Alert tone="error">{serverError}</Alert></div>}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <Input label="Email" type="email" autoComplete="email" required {...register('email')} error={errors.email?.message} />
            <Input
              label="Password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              required
              {...register('password')}
              error={errors.password?.message}
              rightSlot={
                <button type="button" onClick={() => setShow((v) => !v)} className="p-1 text-[var(--muted)] hover:text-[var(--text)]" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
            <div className="flex items-center justify-end">
              <Link to="/forgot-password" className="text-sm font-medium text-[var(--primary)] no-underline hover:underline">Forgot password?</Link>
            </div>
            <Button type="submit" block loading={isSubmitting}>Sign in</Button>
          </form>
          {config.demoMode && <p className="mt-4 text-sm text-[var(--muted)]">
            Demo staff emails are admin@demo.local, manager@demo.local, and rider@demo.local. Use any nonempty password.
          </p>}
          <p className="mt-6 text-center text-sm text-[var(--muted)]">
            New to Happetite? <Link to="/register" className="font-medium text-[var(--primary)] no-underline hover:underline">Create an account</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
