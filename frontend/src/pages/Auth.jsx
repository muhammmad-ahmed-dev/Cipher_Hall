import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, GraduationCap, PenSquare } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { landingPath } from '../components/guards'
import { Button, Field, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/api'
import { setDotScene } from '../lib/dotScene'
import { useDocumentTitle } from '../lib/hooks'

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
})

// Mirrors the server's RegisterDto rules so most mistakes are caught before the request.
const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(100, 'Use 100 characters or fewer'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters')
    .max(72, 'Use 72 characters or fewer')
    .regex(/[a-z]/, 'Add a lowercase letter')
    .regex(/[A-Z]/, 'Add an uppercase letter')
    .regex(/\d/, 'Add a number')
    .regex(/[^A-Za-z0-9]/, 'Add a symbol such as @ or !'),
  role: z.enum(['STUDENT', 'INSTRUCTOR']),
})

const DEMO = [
  { label: 'Student', email: 'student@cipherhall.dev', password: 'Student@123' },
  { label: 'Instructor', email: 'instructor@cipherhall.dev', password: 'Instructor@123' },
  { label: 'Admin', email: 'admin@cipherhall.dev', password: 'Admin@12345' },
]

function PasswordInput({ registration, id, autoComplete, invalid }) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} aria-invalid={invalid} className="field pr-11" {...registration} />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1.5 text-faint hover:text-paper" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  )
}

const SIDES = [
  { tone: 'attack', title: 'See how the attack works', text: 'Every lesson walks through the exploit: the payload, why it lands, and what the attacker gains.' },
  { tone: 'defend', title: 'Learn the fix that stops it', text: 'Then the defense, with code you can copy, a quiz graded on the server, and a tutor for questions.' },
]

/**
 * The form on the left; on wide screens the platform's two-sides promise on the right, where
 * pointing at either side lights the shield in its colour.
 */
function AuthFrame({ title, subtitle, children, footer }) {
  const [side, setSide] = useState('defend')
  const stage = useRef(null)
  // The 3D padlock sits above this column and takes the colour of the side being pointed at.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)').matches
    setDotScene(wide ? { shape: 'lock-closed', anchor: stage.current, scale: 1.05, tone: side } : { shape: 'lock-closed', x: 0, y: 0.5, scale: 0.6, opacity: 0.45, tone: side })
  }, [side])
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-x-20 gap-y-10 lg:grid-cols-[minmax(0,27rem)_minmax(0,1fr)] lg:py-4">
      <div className="panel mx-auto w-full max-w-[30rem] overflow-hidden">
        <div className="team-rule" aria-hidden />
        <div className="p-6 sm:p-9">
          <h1 className="silver text-[2.2rem] sm:text-[2.5rem]">{title}</h1>
          <p className="mt-2 text-mute">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-center text-[15px] text-mute">{footer}</p>
        </div>
      </div>
      <div className="relative hidden lg:block" aria-hidden>
        <div ref={stage} className="h-[17rem] xl:h-[20rem]" />
        <div className="relative">
          <p className="silver font-display text-[2.6rem] leading-[1.04] font-medium tracking-[-0.03em] xl:text-5xl">Two sides to every lesson.</p>
          <ul className="mt-8 grid grid-cols-2 gap-6">
            {SIDES.map((s) => (
              <li key={s.tone} data-side={s.tone} onMouseEnter={() => setSide(s.tone)} className="border-t border-accent/60 pt-4">
                <span className="block font-display text-lg font-medium text-accent-hi">{s.title}</span>
                <span className="mt-1.5 block text-[15px] text-mute">{s.text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

export function Login() {
  useDocumentTitle('Sign in')
  const { login } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = params.get('next')
  const { register, handleSubmit, setValue, formState } = useForm({ resolver: zodResolver(loginSchema) })
  const { errors, isSubmitting } = formState

  const onSubmit = async ({ email, password }) => {
    try {
      const user = await login(email, password)
      toast.success(`Welcome back, ${user.fullName.split(' ')[0]}`)
      navigate(landingPath(user, next), { replace: true })
    } catch (err) {
      toast.error(errorMessage(err, 'Sign-in failed. Try again.'))
    }
  }

  return (
    <AuthFrame
      title="Sign in"
      subtitle="Pick up where you left off."
      footer={<>New to CipherHall? <Link to="/register" className="text-accent-hi hover:text-paper">Create an account</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <input id="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} className="field" {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput id="password" autoComplete="current-password" registration={register('password')} invalid={Boolean(errors.password)} />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Sign in</Button>
      </form>
      <div className="mt-8 border-t border-line-soft pt-5">
        <p className="text-sm text-mute">Demo accounts for the project review. Choose one to fill in the form.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {DEMO.map((d) => (
            <Button
              key={d.label}
              size="sm"
              variant="secondary"
              onClick={() => {
                setValue('email', d.email, { shouldValidate: true })
                setValue('password', d.password, { shouldValidate: true })
              }}
            >
              {d.label}
            </Button>
          ))}
        </div>
      </div>
    </AuthFrame>
  )
}

export function Register() {
  useDocumentTitle('Create an account')
  const { register: signUp } = useAuth()
  const navigate = useNavigate()
  const { register, handleSubmit, control, setValue, formState } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'STUDENT' },
  })
  const { errors, isSubmitting } = formState
  const role = useWatch({ control, name: 'role' })

  const onSubmit = async (values) => {
    try {
      const user = await signUp(values)
      toast.success('Account created. Welcome to CipherHall!')
      navigate(user.role === 'INSTRUCTOR' ? '/studio' : '/dashboard', { replace: true })
    } catch (err) {
      toast.error(errorMessage(err, 'We could not create your account. Try again.'))
    }
  }

  const roles = [
    { value: 'STUDENT', label: 'I want to learn', icon: GraduationCap },
    { value: 'INSTRUCTOR', label: 'I want to teach', icon: PenSquare },
  ]

  return (
    <AuthFrame
      title="Create your account"
      subtitle="Free, and your progress is saved from the first lesson."
      footer={<>Already have an account? <Link to="/login" className="text-accent-hi hover:text-paper">Sign in</Link></>}
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <fieldset>
          <legend className="label">Account type</legend>
          <div className="grid grid-cols-2 gap-2">
            {roles.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                onClick={() => setValue('role', value)}
                aria-pressed={role === value}
                className={cx(
                  'flex items-center gap-2.5 rounded-[var(--radius-control)] border px-3 py-3 text-left text-[15px] transition-[color,background-color,border-color,box-shadow] duration-300',
                  role === value ? 'border-accent bg-accent/10 text-paper shadow-[0_0_28px_-12px_var(--accent)]' : 'border-line text-mute hover:border-mute',
                )}
              >
                <Icon className={cx('size-5', role === value ? 'text-accent-hi' : 'text-faint')} aria-hidden />
                {label}
              </button>
            ))}
          </div>
        </fieldset>
        <Field label="Full name" htmlFor="fullName" error={errors.fullName?.message}>
          <input id="fullName" autoComplete="name" aria-invalid={Boolean(errors.fullName)} className="field" {...register('fullName')} />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <input id="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} className="field" {...register('email')} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} hint="At least 8 characters with upper and lower case, a number and a symbol.">
          <PasswordInput id="password" autoComplete="new-password" registration={register('password')} invalid={Boolean(errors.password)} />
        </Field>
        {role === 'INSTRUCTOR' && <p className="text-sm text-mute">Instructor courses go live after an administrator reviews them.</p>}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
    </AuthFrame>
  )
}
