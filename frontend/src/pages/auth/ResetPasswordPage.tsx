import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { authApi } from '@/api/endpoints'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { getErrorMessage } from '@/lib/utils'
import { ApiClientError, getFieldError, getNonFieldErrors } from '@/api/client'

const schema = z.object({
  new_password: z.string().min(8, 'Password must be at least 8 characters'),
  confirm_password: z.string().min(1, 'Please confirm your password'),
}).refine((d) => d.new_password === d.confirm_password, { message: 'Passwords do not match', path: ['confirm_password'] })
type FormData = z.infer<typeof schema>

export function ResetPasswordPage() {
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const token = sp.get('token') || sp.get('key') || ''
  const uid = sp.get('uid') || ''
  const [serverError, setServerError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormData) => {
    setServerError(null)
    try {
      await authApi.resetPassword({ token: token || undefined, uid: uid || undefined, new_password: values.new_password, confirm_password: values.confirm_password, re_new_password: values.confirm_password })
      setDone(true)
      setTimeout(() => nav('/login'), 1200)
    } catch (e) {
      if (e instanceof ApiClientError) {
        const fe = getFieldError(e.data, 'new_password'); if (fe) setError('new_password', { message: fe })
        const fc = getFieldError(e.data, 'confirm_password') || getFieldError(e.data, 're_new_password'); if (fc) setError('confirm_password', { message: fc })
        setServerError(getNonFieldErrors(e.data)[0] || getErrorMessage(e))
      } else setServerError(getErrorMessage(e))
    }
  }

  return (
    <div className="container-app py-10 sm:py-16">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-display text-4xl font-semibold text-[var(--text)]">Choose a new password</h1>
          <p className="mt-3 text-[var(--muted)]">Set a new password for your account.</p>
        </div>
        <div className="surface p-6 sm:p-7">
          {!token && !uid && <div className="mb-4"><Alert tone="warning">This reset link looks incomplete. Please use the full link from your email.</Alert></div>}
          {serverError && <div className="mb-4"><Alert tone="error">{serverError}</Alert></div>}
          {done ? <Alert tone="success">Password updated. You can sign in now.</Alert> : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input label="New password" type="password" required autoComplete="new-password" {...register('new_password')} error={errors.new_password?.message} />
              <Input label="Confirm new password" type="password" required autoComplete="new-password" {...register('confirm_password')} error={errors.confirm_password?.message} />
              <Button type="submit" block loading={isSubmitting}>Update password</Button>
            </form>
          )}
          <p className="mt-6 text-center text-sm text-[var(--muted)]"><Link to="/login" className="font-medium text-[var(--primary)] no-underline hover:underline">Back to sign in</Link></p>
        </div>
      </div>
    </div>
  )
}
