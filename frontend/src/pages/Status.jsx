import { Lock, MapPinOff } from 'lucide-react'
import { Button } from '../components/ui'
import { roleLabel } from '../lib/format'
import { useDocumentTitle } from '../lib/hooks'

function StatusPage({ code, icon: Icon, title, children, actions }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-20 text-center">
      <Icon className="size-10 text-defend-hi" aria-hidden />
      <p className="mt-6 font-mono text-sm text-faint">HTTP {code}</p>
      <h1 className="mt-2 text-4xl">{title}</h1>
      <p className="mt-3 text-mute">{children}</p>
      <div className="mt-8 flex gap-3">{actions}</div>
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
  return (
    <StatusPage code={403} icon={Lock} title="You do not have access to this page" actions={<Button to="/dashboard">Go to your dashboard</Button>}>
      {roles.length ? `This area is for ${roles.map((r) => roleLabel[r].toLowerCase() + 's').join(' and ')} only.` : 'Your account role does not include this area.'}{' '}
      If you think this is wrong, ask an administrator to change your role.
    </StatusPage>
  )
}
