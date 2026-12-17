import { Lock, MapPinOff } from 'lucide-react'
import { Button } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { roleLabel } from '../lib/format'
import { useDocumentTitle } from '../lib/hooks'
import { homeOf } from '../lib/roles'

function StatusPage({ code, icon: Icon, title, children, actions }) {
  return (
    <div className="status-scene">
      <span className="icon-disc size-16"><Icon className="size-7" strokeWidth={1.5} aria-hidden /></span>
      <p className="mt-6 font-mono text-sm text-faint">HTTP {code}</p>
      <h1 className="silver mt-3 text-[2.6rem] sm:text-6xl">{title}</h1>
      <p className="mt-5 max-w-lg text-lg text-mute">{children}</p>
      <div className="mt-9 flex flex-wrap justify-center gap-3">{actions}</div>
    </div>
  )
}

export function NotFound() {
  useDocumentTitle('Page not found')
  return (
    <StatusPage
      code={404}
      icon={MapPinOff}
      title="This page does not exist"
      actions={
        <>
          <Button to="/courses">Browse courses</Button>
          <Button variant="secondary" to="/">Go to the home page</Button>
        </>
      }
    >
      The link may be mistyped, or the course may have been unpublished.
    </StatusPage>
  )
}

export function Forbidden({ roles = [] }) {
  useDocumentTitle('No access')
  const { user } = useAuth()
  return (
    <StatusPage code={403} icon={Lock} title="You do not have access to this page" actions={<Button to={homeOf(user)}>Go to your home page</Button>}>
      {roles.length ? `This area is for ${roles.map((r) => roleLabel[r].toLowerCase() + 's').join(' and ')} only.` : 'Your account role does not include this area.'}{' '}
      If you think this is wrong, ask an administrator to change your role.
    </StatusPage>
  )
}
