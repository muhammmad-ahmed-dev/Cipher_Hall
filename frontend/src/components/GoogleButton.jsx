import { useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { errorMessage } from '../lib/api'
import { useTheme } from '../lib/theme'
import { landingPath } from './guards'

const CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID

let script
/** Loads Google Identity Services once. */
function loadGoogle() {
  script ??= new Promise((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://accounts.google.com/gsi/client'
    s.async = true
    s.onload = () => resolve(window.google)
    s.onerror = () => reject(new Error('Google sign-in could not load'))
    document.head.appendChild(s)
  })
  return script
}

/**
 * "Continue with Google". Google returns an ID token, which the API checks before signing the
 * user in (or creating the account with the chosen role). Hidden when no client ID is configured.
 */
export function GoogleButton({ role = 'STUDENT', text = 'continue_with' }) {
  const box = useRef(null)
  const roleRef = useRef(role)
  const { googleSignIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const theme = useTheme()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    roleRef.current = role
  }, [role])

  useEffect(() => {
    if (!CLIENT_ID) return
    let live = true
    loadGoogle()
      .then((google) => {
        if (!live || !box.current) return
        google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: async ({ credential }) => {
            try {
              const user = await googleSignIn(credential, roleRef.current)
              toast.success(`Welcome, ${user.fullName.split(' ')[0]}`)
              navigate(landingPath(user, params.get('next')), { replace: true })
            } catch (err) {
              toast.error(errorMessage(err, 'Google sign-in failed. Try again.'))
            }
          },
        })
        box.current.innerHTML = ''
        google.accounts.id.renderButton(box.current, {
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          size: 'large',
          shape: 'pill',
          text,
          width: Math.min(box.current.offsetWidth || 360, 400),
        })
      })
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [googleSignIn, navigate, params, theme, text])

  if (!CLIENT_ID || failed) return null
  return (
    <div className="mt-6">
      <div className="mb-5 flex items-center gap-3 text-sm text-faint">
        <span className="h-px flex-1 bg-line-soft" />or<span className="h-px flex-1 bg-line-soft" />
      </div>
      <div ref={box} className="flex min-h-11 w-full justify-center" />
    </div>
  )
}
