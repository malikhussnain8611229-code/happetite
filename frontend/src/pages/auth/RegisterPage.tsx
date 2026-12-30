import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff } from 'lucide-react'
import { config } from '@/lib/config'
import { useQuery } from '@tanstack/react-query'
import { authApi, hiringApi } from '@/api/endpoints'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { getErrorMessage } from '@/lib/utils'
import { ApiClientError, getFieldError, getNonFieldErrors } from '@/api/client'

const schema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  email: z.string().min(1, 'Email is required').email('Enter a valid email'),
  phone: z.string().min(1, 'Phone is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirm_password: z.string().min(1, 'Please confirm your password'),
}).refine((d) => d.password === d.confirm_password, { message: 'Passwords do not match', path: ['confirm_password'] })

type FormData = z.infer<typeof schema>

export function RegisterPage({ rider = false }: { rider?: boolean }) {
  const openings = useQuery({ queryKey: ['rider-openings'], queryFn: hiringApi.openings, enabled: rider })
  const canRegister = !rider || (openings.data?.openings ?? 0) > 0
  const nav = useNavigate()
  const [show, setShow] = useState(false)
  const [serverError, setServerError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormData) => {
    setServerError(null)
    try {
      await authApi.csrf().catch(() => null)
      await authApi.register({
        role: rider ? 'RIDER' : 'CUSTOMER',
        first_name: values.first_name,
        last_name: values.last_name,
        email: values.email,
        phone: values.phone || undefined,
        password: values.password,
        confirm_password: values.confirm_password,
        re_password: values.confirm_password,
      })
      const message = config.demoMode && rider
        ? 'Demo only. Sign in with rider@demo.local to preview the rider account.'
        : 'Account created. You can sign in now. To verify your email, use the link sent to you. In local development, the link appears in the server terminal.'
      setSuccess(message)
      if (!rider) setTimeout(() => nav('/login'), 1200)
    } catch (e) {
      if (e instanceof ApiClientError) {
        for (const field of ['first_name', 'last_name', 'email', 'phone', 'password', 'confirm_password'] as const) {
          const fe = getFieldError(e.data, field) || (field === 'confirm_password' ? getFieldError(e.data, 're_password') : undefined)
          if (fe) setError(field, { message: fe })
        }
        const non = getNonFieldErrors(e.data)
        setServerError(non[0] || getErrorMessage(e))
      } else {
        setServerError(getErrorMessage(e))
      }
    }
  }

  return (
    <div className="container-app py-10 sm:py-16">
      <div className="mx-auto max-w-lg">
        <div className="mb-8 text-center">
          <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[var(--secondary)]">Get started</p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-[var(--text)]">{rider ? 'Create a rider account' : 'Create your account'}</h1>
          <p className="mt-3 text-[var(--muted)]">{rider ? 'Create your login before submitting your rider application.' : 'Create a customer account to place orders and save delivery addresses.'}</p>
        </div>
        <div className="surface p-6 sm:p-7">
          {serverError && <div className="mb-4"><Alert tone="error">{serverError}</Alert></div>}
          {success && <div className="mb-4"><Alert tone="success">{success}</Alert></div>}
          {rider && !canRegister && <div className="mb-4"><Alert tone="info">{openings.isPending ? 'Checking rider openings…' : openings.isError ? 'Could not check current openings. Try again from the Rider Apply page.' : 'Rider applications are currently closed.'}</Alert></div>}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="First name" required {...register('first_name')} error={errors.first_name?.message} autoComplete="given-name" />
              <Input label="Last name" required {...register('last_name')} error={errors.last_name?.message} autoComplete="family-name" />
            </div>
            <Input label="Email" type="email" required {...register('email')} error={errors.email?.message} autoComplete="email" />
            <Input label="Phone" required type="tel" {...register('phone')} error={errors.phone?.message} autoComplete="tel" />
            <Input
              label="Password"
              type={show ? 'text' : 'password'}
              required
              {...register('password')}
              error={errors.password?.message}
              autoComplete="new-password"
              hint="At least 8 characters."
              rightSlot={
                <button type="button" onClick={() => setShow((v) => !v)} className="p-1 text-[var(--muted)] hover:text-[var(--text)]" aria-label={show ? 'Hide password' : 'Show password'}>
                  {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
            />
            <Input label="Confirm password" type={show ? 'text' : 'password'} required {...register('confirm_password')} error={errors.confirm_password?.message} autoComplete="new-password" />
            <Button type="submit" block loading={isSubmitting} disabled={!canRegister || !!success}>Create account</Button>
          </form>
          <p className="mt-6 text-center text-sm text-[var(--muted)]">
            Already have an account? <Link to="/login" state={rider ? { from: { pathname: '/rider/apply' } } : undefined} className="font-medium text-[var(--primary)] no-underline hover:underline">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
