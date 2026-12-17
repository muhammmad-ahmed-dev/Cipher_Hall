import { CircleX, Link2, Printer, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate, useParams } from 'react-router-dom'
import { LogoMark } from '../components/brand'
import { Button, Spinner } from '../components/ui'
import { formatDate, formatHours, levelLabel } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'

function Corner({ className }) {
  return <span className={`absolute size-7 border-accent ${className}`} aria-hidden />
}

/** The certificate itself. Prints on white A4 landscape with the app chrome hidden. */
function Certificate({ cert }) {
  return (
    <article className="print-sheet panel mx-auto max-w-4xl overflow-hidden px-6 py-14 text-center shadow-[0_40px_120px_-60px_var(--accent)] sm:px-14 sm:py-20">
      <div className="team-rule absolute inset-x-0 top-0" aria-hidden />
      <Corner className="top-4 left-4 border-t-2 border-l-2" />
      <Corner className="top-4 right-4 border-t-2 border-r-2" />
      <Corner className="bottom-4 left-4 border-b-2 border-l-2" />
      <Corner className="right-4 bottom-4 border-r-2 border-b-2" />
      <div className="sheet-art" aria-hidden />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.04]" aria-hidden>
        <LogoMark className="size-[28rem]" />
      </div>

      <div className="relative">
        <div className="flex items-center justify-center gap-2.5">
          <LogoMark className="size-9" />
          <span className="font-display text-xl font-semibold tracking-tight">CipherHall</span>
        </div>
        <p className="mt-8 text-[15px] text-mute">Certificate of completion</p>
        <p className="mt-6 text-mute">This certifies that</p>
        <h1 className="silver mt-2 text-4xl sm:text-[3.6rem]">{cert.studentName}</h1>
        <p className="mt-5 text-mute">has completed every lesson of</p>
        <h2 className="mx-auto mt-2 max-w-2xl text-2xl leading-snug text-accent-hi sm:text-3xl">{cert.courseTitle}</h2>

        <dl className="mx-auto mt-10 grid max-w-2xl grid-cols-2 gap-6 text-left sm:grid-cols-4">
          {[
            ['Level', levelLabel[cert.level]],
            ['Content', formatHours(cert.totalMinutes)],
            ['Instructor', cert.instructorName],
            ['Issued', formatDate(cert.issuedAt)],
          ].map(([k, v]) => (
            <div key={k} className="border-t border-line pt-2">
              <dt className="text-sm text-faint">{k}</dt>
              <dd className="mt-0.5 text-[15px]">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-10 flex flex-col items-center gap-1">
          <p className="font-mono text-lg tracking-[0.2em]">{cert.code}</p>
          <p className="text-sm text-faint">Verify at {window.location.origin}/verify/{cert.code}</p>
        </div>
      </div>
    </article>
  )
}

export default function Verify() {
  const { code } = useParams()
  const navigate = useNavigate()
  const [input, setInput] = useState(code ?? '')
  const result = useApi(code ? `/certificates/verify/${encodeURIComponent(code)}` : null)
  useDocumentTitle(result.data ? `Certificate: ${result.data.studentName}` : 'Verify a certificate')
  const notFound = result.error?.response?.status === 404 || result.error?.response?.status === 400

  return (
    <div>
      <div className="no-print mx-auto max-w-2xl text-center">
        <ShieldCheck className="mx-auto size-9 text-accent-hi" strokeWidth={1.4} aria-hidden />
        <h1 className="silver mt-4 text-[2.4rem] sm:text-[3.4rem]">Verify a certificate</h1>
        <p className="mt-4 text-[17px] text-mute">Enter the code printed on the certificate, for example CH-1A2B-3C4D.</p>
        <form
          className="mx-auto mt-8 flex max-w-lg gap-1.5 rounded-full bg-deep/80 p-1.5 ring-1 ring-line transition-shadow focus-within:shadow-[0_0_50px_-12px_var(--accent)] focus-within:ring-accent"
          onSubmit={(e) => {
            e.preventDefault()
            if (input.trim()) navigate(`/verify/${encodeURIComponent(input.trim().toUpperCase())}`)
          }}
        >
          <label htmlFor="verify-code" className="sr-only">Certificate code</label>
          <input id="verify-code" value={input} onChange={(e) => setInput(e.target.value)} placeholder="CH-1A2B-3C4D" className="min-w-0 flex-1 rounded-full bg-transparent px-5 font-mono uppercase outline-none placeholder:text-faint" />
          <Button type="submit">Verify</Button>
        </form>
      </div>

      <div className="mt-14">
        {code && result.loading && !result.data && <Spinner label="Checking the code" />}
        {notFound && (
          <div className="no-print panel mx-auto max-w-lg p-8 text-center [--accent:var(--color-fail)]" role="alert">
            <CircleX className="mx-auto size-8 text-fail" aria-hidden />
            <h2 className="mt-3 text-xl">No certificate matches {code}</h2>
            <p className="mt-1 text-mute">Check the code for typos. Codes look like CH-1A2B-3C4D.</p>
          </div>
        )}
        {result.data && (
          <>
            <div className="no-print mx-auto mb-5 flex max-w-4xl flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-2 text-pass"><ShieldCheck className="size-5" aria-hidden />Valid certificate issued by CipherHall</p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  icon={Link2}
                  onClick={async () => {
                    await navigator.clipboard.writeText(window.location.href)
                    toast.success('Link copied')
                  }}
                >
                  Copy link
                </Button>
                <Button variant="secondary" icon={Printer} onClick={() => window.print()}>Print or save as PDF</Button>
              </div>
            </div>
            <Certificate cert={result.data} />
          </>
        )}
      </div>
    </div>
  )
}
