import { Award } from 'lucide-react'
import { Link } from 'react-router-dom'
import { LogoMark } from '../components/brand'
import { Button, EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui'
import { formatDate, formatHours, levelLabel } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'

export default function Certificates() {
  useDocumentTitle('My certificates')
  const certs = useApi('/certificates/me')

  return (
    <div>
      <PageHeader title="My certificates">Each certificate has a public verification page. Share its link or code with anyone who needs to confirm it.</PageHeader>
      {certs.error && <ErrorState error={certs.error} onRetry={certs.reload} />}
      {!certs.data && !certs.error && <div className="grid gap-5 md:grid-cols-2"><Skeleton className="h-48" /><Skeleton className="h-48" /></div>}
      {certs.data?.length === 0 && (
        <EmptyState icon={Award} title="No certificates yet" action={<Button to="/dashboard">Continue learning</Button>}>
          Complete every lesson of a course to earn its certificate.
        </EmptyState>
      )}
      <div className="grid gap-5 md:grid-cols-2">
        {certs.data?.map((c) => (
          <Link key={c.id} to={`/verify/${c.code}`} className="panel group relative flex overflow-hidden transition-[translate,box-shadow] duration-500 ease-[var(--ease-out-quint)] hover:-translate-y-1 hover:shadow-[0_24px_60px_-30px_var(--accent)]">
            <span className="cover-fallback flex w-24 shrink-0 items-center justify-center border-r border-line-soft sm:w-36"><LogoMark className="size-12 sm:size-16" /></span>
            <div className="min-w-0 p-5 sm:p-6">
              <p className="text-sm text-mute">{c.categoryName}, {levelLabel[c.level]}</p>
              <h2 className="mt-1 text-xl leading-snug group-hover:text-accent-hi">{c.courseTitle}</h2>
              <p className="mt-2 text-sm text-mute">Issued {formatDate(c.issuedAt)}, {formatHours(c.totalMinutes)} of content</p>
              <p className="mt-3 font-mono text-sm tracking-wider text-accent-hi">{c.code}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}
