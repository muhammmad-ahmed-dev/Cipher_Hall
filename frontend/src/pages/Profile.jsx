import { zodResolver } from '@hookform/resolvers/zod'
import { Camera } from 'lucide-react'
import { useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'
import { Avatar, Badge, Button, Field, PageHeader } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { api, errorMessage } from '../lib/api'
import { formatDate, roleLabel } from '../lib/format'
import { useDocumentTitle } from '../lib/hooks'

const profileSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100, 'Use 100 characters or fewer'),
  bio: z.string().trim().max(500, 'Use 500 characters or fewer'),
})

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'Use at least 8 characters')
      .max(72, 'Use 72 characters or fewer')
      .regex(/[a-z]/, 'Add a lowercase letter')
      .regex(/[A-Z]/, 'Add an uppercase letter')
      .regex(/\d/, 'Add a number')
      .regex(/[^A-Za-z0-9]/, 'Add a symbol such as @ or !'),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'The two new passwords do not match' })

const MAX_AVATAR = 2 * 1024 * 1024

export default function Profile() {
  useDocumentTitle('Profile')
  const { user, refresh } = useAuth()
  const fileRef = useRef(null)
  const [uploading, setUploading] = useState(false)

  const profile = useForm({ resolver: zodResolver(profileSchema), defaultValues: { fullName: user.fullName, bio: user.bio ?? '' } })
  const password = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { currentPassword: '', newPassword: '', confirm: '' } })

  const saveProfile = async (values) => {
    try {
      await api.patch('/users/me', values)
      await refresh()
      profile.reset(values)
      toast.success('Profile saved')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const changePassword = async ({ currentPassword, newPassword }) => {
    try {
      await api.post('/auth/change-password', { currentPassword, newPassword })
      password.reset()
      toast.success('Password changed')
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const upload = async (file) => {
    if (!file) return
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) return toast.error('Choose a PNG, JPEG or WebP image')
    if (file.size > MAX_AVATAR) return toast.error('Choose an image smaller than 2 MB')
    const form = new FormData()
    form.append('file', file)
    setUploading(true)
    try {
      await api.post('/users/me/avatar', form)
      await refresh()
      toast.success('Profile photo updated')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setUploading(false)
      fileRef.current.value = ''
    }
  }

  const pe = profile.formState.errors
  const pw = password.formState.errors

  return (
    <div className="max-w-3xl">
      <PageHeader title="Profile" />

      <section className="panel p-6" aria-labelledby="account">
        <h2 id="account" className="sr-only">Account</h2>
        <div className="flex flex-wrap items-center gap-5">
          <div className="relative">
            <Avatar user={user} size="size-20" />
            <button
              onClick={() => fileRef.current.click()}
              disabled={uploading}
              className="absolute -right-1 -bottom-1 flex size-8 items-center justify-center rounded-full border border-line bg-raised text-paper hover:border-defend"
              aria-label="Change profile photo"
            >
              <Camera className="size-4" />
            </button>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
          </div>
          <div>
            <p className="text-xl font-medium">{user.fullName}</p>
            <p className="text-mute">{user.email}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-mute">
              <Badge tone="ice">{roleLabel[user.role]}</Badge>
              <span>Member since {formatDate(user.createdAt)}</span>
            </div>
          </div>
        </div>
        <p className="mt-4 text-sm text-faint">Photos: PNG, JPEG or WebP, up to 2 MB.{uploading && ' Uploading…'}</p>
      </section>

      <form onSubmit={profile.handleSubmit(saveProfile)} className="panel mt-6 space-y-5 p-6" noValidate>
        <h2 className="text-xl">Public profile</h2>
        <Field label="Full name" htmlFor="fullName" error={pe.fullName?.message}>
          <input id="fullName" className="field" {...profile.register('fullName')} />
        </Field>
        <Field label="Bio" htmlFor="bio" error={pe.bio?.message} hint="A sentence or two about you and what you are learning.">
          <textarea id="bio" rows={3} className="field" {...profile.register('bio')} />
        </Field>
        <Button type="submit" loading={profile.formState.isSubmitting} disabled={!profile.formState.isDirty}>Save profile</Button>
      </form>

      <form onSubmit={password.handleSubmit(changePassword)} className="panel mt-6 space-y-5 p-6" noValidate>
        <h2 className="text-xl">Change password</h2>
        <Field label="Current password" htmlFor="currentPassword" error={pw.currentPassword?.message}>
          <input id="currentPassword" type="password" autoComplete="current-password" className="field" {...password.register('currentPassword')} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="New password" htmlFor="newPassword" error={pw.newPassword?.message}>
            <input id="newPassword" type="password" autoComplete="new-password" className="field" {...password.register('newPassword')} />
          </Field>
          <Field label="Repeat new password" htmlFor="confirm" error={pw.confirm?.message}>
            <input id="confirm" type="password" autoComplete="new-password" className="field" {...password.register('confirm')} />
          </Field>
        </div>
        <Button type="submit" loading={password.formState.isSubmitting}>Change password</Button>
      </form>
    </div>
  )
}
