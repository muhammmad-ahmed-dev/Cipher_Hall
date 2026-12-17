import { useIsPresent } from 'framer-motion'
import { Navigate, Outlet, useLocation, useSearchParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { homeOf } from '../lib/roles'
import { Forbidden } from '../pages/Status'
import { Spinner } from './ui'

/**
 * Frontend route protection. The API enforces the same rules (JWT guard + roles guard);
 * this only keeps people from landing on screens they cannot use.
 *
 * Pages stay mounted for a moment while their exit animation plays. A page that is leaving
 * must never redirect (it would read the new location and redirect again, in a loop), so the
 * guards only navigate while their page is present.
 */
export function ProtectedRoute({ roles, sendHome, children }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  const isPresent = useIsPresent()
  if (!ready) return <Spinner label="Checking your session" />
  if (!user && !isPresent) return null
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(location.pathname + location.search)}`} replace />
  if (roles && !roles.includes(user.role)) {
    if (sendHome) return isPresent ? <Navigate to={landingPath(user)} replace /> : null
    return <Forbidden roles={roles} />
  }
  return children ?? <Outlet />
}

/** Where a signed-in user lands: a safe same-site `next` path, otherwise their role's home page. */
export function landingPath(user, next) {
  // Same-site paths only: "//host" and "/\host" would leave the site.
  if (next && next.startsWith('/') && next[1] !== '/' && next[1] !== '\\') return next
  return homeOf(user)
}

/** Sign-in and registration pages: a signed-in user is sent on, keeping the `next` the page was opened with. */
export function GuestOnly({ children }) {
  const { user, ready } = useAuth()
  const [params] = useSearchParams()
  const isPresent = useIsPresent()
  if (!ready) return <Spinner label="Checking your session" />
  if (user && !isPresent) return null
  if (user) return <Navigate to={landingPath(user, params.get('next'))} replace />
  return children
}
