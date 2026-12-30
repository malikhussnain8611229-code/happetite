import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { authApi } from '@/api/endpoints'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { getErrorMessage } from '@/lib/utils'
import { ApiClientError, getFieldError, getNonFieldErrors } from '@/api/client'

const schema = z.object({ email: z.string().min(1, 'Email is required').email('Enter a valid email') })
type FormData = z.infer<typeof schema>

export function ForgotPasswordPage() {
  const [serverError, setServerError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting }, setError } = useForm<FormData>({ resolver: zodResolver(schema) })

  const onSubmit = async (values: FormData) => {
    setServerError(null)
    try {
      await authApi.forgotPassword(values)
      setDone(true)
    } catch (e) {
      if (e instanceof ApiClientError) {
        const fe = getFieldError(e.data, 'email'); if (fe) setError('email', { message: fe })
        setServerError(getNonFieldErrors(e.data)[0] || getErrorMessage(e))
      } else setServerError(getErrorMessage(e))
    }
  }

  return (
    <div className="container-app py-10 sm:py-16">
      <div className="mx-auto max-w-md">
        <div className="mb-8 text-center">
          <h1 className="font-display text-4xl font-semibold text-[var(--text)]">Reset your password</h1>
          <p className="mt-3 text-[var(--muted)]">Enter your email and we’ll send a reset link.</p>
        </div>
        <div className="surface p-6 sm:p-7">
          {serverError && <div className="mb-4"><Alert tone="error">{serverError}</Alert></div>}
          {done ? (
            <Alert tone="success" title="Check your email">If an account exists for that email, a password reset link has been sent.</Alert>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              <Input label="Email" type="email" required autoComplete="email" {...register('email')} error={errors.email?.message} />
              <Button type="submit" block loading={isSubmitting}>Send reset link</Button>
            </form>
          )}
          <p className="mt-6 text-center text-sm text-[var(--muted)]"><Link to="/login" className="font-medium text-[var(--primary)] no-underline hover:underline">Back to sign in</Link></p>
        </div>
      </div>
    </div>
  )
}
