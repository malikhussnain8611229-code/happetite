import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { authApi, customerApi } from '@/api/endpoints'
import { useAuth } from '@/app/auth'
import { PageHeader } from '@/components/common/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Alert } from '@/components/ui/Alert'
import { getErrorMessage } from '@/lib/utils'
import { Link } from "react-router-dom"
import { ApiClientError, getFieldError, getNonFieldErrors } from '@/api/client'

const profileSchema = z.object({
  first_name: z.string().min(1, 'First name is required'),
  last_name: z.string().min(1, 'Last name is required'),
  phone: z.string().optional(),
})
type ProfileForm = z.infer<typeof profileSchema>

const pwSchema = z.object({
  current_password: z.string().min(1, 'Current password is required'),
  new_password: z.string().min(8, 'Password must be at least 8 characters'),
  confirm_password: z.string().min(1, 'Please confirm your password'),
}).refine((d) => d.new_password === d.confirm_password, { message: 'Passwords do not match', path: ['confirm_password'] })
type PwForm = z.infer<typeof pwSchema>

export function ProfilePage() {
  const { user, refresh } = useAuth()
  const qc = useQueryClient()
  const [profileMsg, setProfileMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [pwMsg, setPwMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [otpPhone, setOtpPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpMsg, setOtpMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)

  const profileQ = useQuery({ queryKey: ['profile'], queryFn: customerApi.profile, retry: false, initialData: user || undefined })

  const pf = useForm<ProfileForm>({ resolver: zodResolver(profileSchema), values: { first_name: profileQ.data?.first_name || '', last_name: profileQ.data?.last_name || '', phone: profileQ.data?.phone || '' } })
  const pwf = useForm<PwForm>({ resolver: zodResolver(pwSchema) })

  useEffect(() => { if (user?.phone) setOtpPhone(user.phone) }, [user?.phone])

  const saveProfile = useMutation({
    mutationFn: (values: ProfileForm) => customerApi.updateProfile(values),
    onSuccess: async () => { setProfileMsg({ tone: 'success', text: 'Profile updated.' }); await refresh(); qc.invalidateQueries({ queryKey: ['profile'] }) },
    onError: (e) => {
      if (e instanceof ApiClientError) {
        const msg = getNonFieldErrors(e.data)[0] || getErrorMessage(e)
        setProfileMsg({ tone: 'error', text: msg })
      } else setProfileMsg({ tone: 'error', text: getErrorMessage(e) })
    },
  })

  const changePw = useMutation({
    mutationFn: (values: PwForm) => authApi.changePassword({ current_password: values.current_password, old_password: values.current_password, new_password: values.new_password, confirm_password: values.confirm_password, re_new_password: values.confirm_password }),
    onSuccess: () => { setPwMsg({ tone: 'success', text: 'Password changed.' }); pwf.reset() },
    onError: (e) => {
      if (e instanceof ApiClientError) {
        const c = getFieldError(e.data, 'current_password') || getFieldError(e.data, 'old_password'); if (c) pwf.setError('current_password', { message: c })
        const n = getFieldError(e.data, 'new_password'); if (n) pwf.setError('new_password', { message: n })
        setPwMsg({ tone: 'error', text: getNonFieldErrors(e.data)[0] || getErrorMessage(e) })
      } else setPwMsg({ tone: 'error', text: getErrorMessage(e) })
    },
  })

  const sendOtp = useMutation({
    mutationFn: () => authApi.sendPhoneOtp({ phone: otpPhone }),
    onSuccess: () => setOtpMsg({ tone: 'success', text: 'OTP sent to your phone.' }),
    onError: (e) => setOtpMsg({ tone: 'error', text: getErrorMessage(e) }),
  })
  const verifyOtp = useMutation({
    mutationFn: () => authApi.verifyPhoneOtp({ phone: otpPhone, otp: otpCode, code: otpCode }),
    onSuccess: async () => { setOtpMsg({ tone: 'success', text: 'Phone number verified.' }); setOtpCode(''); await refresh() },
    onError: (e) => setOtpMsg({ tone: 'error', text: getErrorMessage(e) }),
  })

  return (
    <div className="container-app py-8 sm:py-10">
      <Link className="mb-4 inline-block underline" to="/account/actions">More account actions</Link>
      <PageHeader title="Your profile" description="Manage your account details and security." />
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="surface p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold text-[var(--text)]">Personal details</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Update your name and phone number.</p>
          {profileMsg && <div className="mt-4"><Alert tone={profileMsg.tone}>{profileMsg.text}</Alert></div>}
          <form className="mt-5 space-y-4" onSubmit={pf.handleSubmit((v) => { setProfileMsg(null); saveProfile.mutate(v) })}>
            <Input label="Email" value={profileQ.data?.email || user?.email || ''} disabled hint="Email cannot be changed here." />
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="First name" {...pf.register('first_name')} error={pf.formState.errors.first_name?.message} />
              <Input label="Last name" {...pf.register('last_name')} error={pf.formState.errors.last_name?.message} />
            </div>
            <Input label="Phone" {...pf.register('phone')} error={pf.formState.errors.phone?.message} />
            <Button type="submit" loading={saveProfile.isPending}>Save changes</Button>
          </form>
        </section>

        <section className="surface p-5 sm:p-6">
          <h2 className="font-display text-xl font-semibold text-[var(--text)]">Change password</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Use a strong password you don’t use elsewhere.</p>
          {pwMsg && <div className="mt-4"><Alert tone={pwMsg.tone}>{pwMsg.text}</Alert></div>}
          <form className="mt-5 space-y-4" onSubmit={pwf.handleSubmit((v) => { setPwMsg(null); changePw.mutate(v) })}>
            <Input label="Current password" type="password" autoComplete="current-password" {...pwf.register('current_password')} error={pwf.formState.errors.current_password?.message} />
            <Input label="New password" type="password" autoComplete="new-password" {...pwf.register('new_password')} error={pwf.formState.errors.new_password?.message} />
            <Input label="Confirm new password" type="password" autoComplete="new-password" {...pwf.register('confirm_password')} error={pwf.formState.errors.confirm_password?.message} />
            <Button type="submit" loading={changePw.isPending}>Update password</Button>
          </form>
        </section>

        <section className="surface p-5 sm:p-6 lg:col-span-2">
          <h2 className="font-display text-xl font-semibold text-[var(--text)]">Phone verification</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">Verify your phone number with a one-time code.</p>
          {user?.is_phone_verified && <div className="mt-4"><Alert tone="success">Your phone number is verified.</Alert></div>}
          {otpMsg && <div className="mt-4"><Alert tone={otpMsg.tone}>{otpMsg.text}</Alert></div>}
          <div className="mt-5 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end max-w-2xl">
            <Input label="Saved phone number" value={otpPhone} readOnly placeholder="Phone number" />
            <Button variant="outline" onClick={() => { setOtpMsg(null); sendOtp.mutate() }} loading={sendOtp.isPending} disabled={!otpPhone.trim()}>Send code</Button>
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end max-w-2xl">
            <Input label="Verification code" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="Enter code" />
            <Button onClick={() => { setOtpMsg(null); verifyOtp.mutate() }} loading={verifyOtp.isPending} disabled={!otpPhone.trim() || !otpCode.trim()}>Verify</Button>
          </div>
        </section>
      </div>
    </div>
  )
}
