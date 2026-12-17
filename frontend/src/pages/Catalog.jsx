import { AnimatePresence, motion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Search, SearchX } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { CourseCard } from '../components/CourseCard'
import { Button, EASE, EmptyState, ErrorState, PageHeader, Skeleton, cx } from '../components/ui'
import { useApi, useDocumentTitle } from '../lib/hooks'
import { sideOf, useSide } from '../lib/side'

const LEVELS = [
  { value: '', label: 'All levels' },
  { value: 'BEGINNER', label: 'Beginner' },
  { value: 'INTERMEDIATE', label: 'Intermediate' },
  { value: 'ADVANCED', label: 'Advanced' },
]
const SORTS = [
  { value: 'popular', label: 'Most popular' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'newest', label: 'Newest' },
  { value: 'title', label: 'Title A to Z' },
]
const PAGE_SIZE = 12

export default function Catalog() {
  useDocumentTitle('Courses')
  const [params, setParams] = useSearchParams()
  const search = params.get('search') ?? ''
  const category = params.get('category') ?? ''
  const level = params.get('level') ?? ''
  const sort = params.get('sort') ?? 'popular'
  const page = Number(params.get('page') ?? 1)
  useSide(sideOf(category))
  const [query, setQuery] = useState(search)
  const [prevSearch, setPrevSearch] = useState(search)
  if (search !== prevSearch) {
    setPrevSearch(search)
    setQuery(search)
  }

  const categories = useApi('/categories')
  const courses = useApi('/courses', {
    params: { search: search || undefined, category: category || undefined, level: level || undefined, sort, page, limit: PAGE_SIZE },
    keepPrevious: true,
  })

  const update = (changes) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next)
    if ('page' in changes) window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const filtered = Boolean(search || category || level)
  const data = courses.data

  return (
    <div>
      <PageHeader title="Courses">Every course is free. Enroll to track your progress, take the quizzes and earn a certificate.</PageHeader>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <form
          role="search"
          className="relative flex-1"
          onSubmit={(e) => {
            e.preventDefault()
            update({ search: query.trim() })
          }}
        >
          <Search className="pointer-events-none absolute top-1/2 left-4 size-[1.1rem] -translate-y-1/2 text-accent-hi" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by title, topic or tag" aria-label="Search courses" className="field h-12 rounded-full pl-11" />
        </form>
        <div className="flex gap-3">
          <label className="sr-only" htmlFor="level">Level</label>
          <select id="level" value={level} onChange={(e) => update({ level: e.target.value })} className="field h-12 w-auto flex-1 rounded-full pl-5 sm:flex-none">
            {LEVELS.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
          </select>
          <label className="sr-only" htmlFor="sort">Sort by</label>
          <select id="sort" value={sort} onChange={(e) => update({ sort: e.target.value })} className="field h-12 w-auto flex-1 rounded-full pl-5 sm:flex-none">
            {SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
      </div>

      <div className="-mx-4 mt-5 flex gap-1.5 overflow-x-auto px-4 pb-2 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filter by track">
        {[{ slug: '', name: 'All tracks' }, ...(categories.data ?? [])].map((c) => (
          <button
            key={c.slug || 'all'}
            onClick={() => update({ category: c.slug })}
            aria-pressed={category === c.slug}
            className={cx(
              'relative shrink-0 rounded-full px-4 py-2 text-sm whitespace-nowrap ring-1 ring-inset transition-[color,box-shadow]',
              category === c.slug ? 'text-on-accent ring-transparent' : 'text-mute ring-line-soft hover:text-paper hover:ring-accent/50',
            )}
          >
            {category === c.slug && <motion.span layoutId="track-pill" className="absolute inset-0 rounded-full bg-accent shadow-[0_0_26px_-6px_var(--accent)]" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
            <span className="relative font-medium">{c.name}</span>
            {c.courseCount != null && <span className={cx('relative ml-1.5', category === c.slug ? 'text-on-accent/60' : 'text-faint')}>{c.courseCount}</span>}
          </button>
        ))}
      </div>

      {courses.error ? (
        <ErrorState error={courses.error} onRetry={courses.reload} title="Courses did not load" />
      ) : (
        <>
          <p className="mt-6 mb-4 text-sm text-mute" aria-live="polite">
            {data ? `${data.total} ${data.total === 1 ? 'course' : 'courses'}${search ? ` matching "${search}"` : ''}` : 'Loading courses'}
          </p>
          {data && data.items.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="No courses match these filters"
              action={filtered && <Button variant="secondary" onClick={() => setParams({})}>Clear all filters</Button>}
            >
              Try a broader search term, or remove the track and level filters.
            </EmptyState>
          ) : (
            <div className={cx('grid gap-x-5 gap-y-6 transition-opacity sm:grid-cols-2 xl:grid-cols-3', courses.loading && data && 'opacity-50')}>
              {data ? (
                <AnimatePresence mode="popLayout" initial={false}>
                  {data.items.map((c, i) => (
                    <motion.div
                      key={c.id}
                      layout
                      initial={{ opacity: 0, y: 16, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.35, ease: EASE, delay: Math.min(i, 8) * 0.03 } }}
                      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
                      transition={{ layout: { duration: 0.35, ease: EASE } }}
                      className="flex"
                    >
                      <div className="flex w-full flex-col [&>article]:flex-1"><CourseCard course={c} /></div>
                    </motion.div>
                  ))}
                </AnimatePresence>
              ) : (
                Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-80" />)
              )}
            </div>
          )}
          {data && data.totalPages > 1 && (
            <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pagination">
              <Button variant="secondary" icon={ChevronLeft} disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>Previous</Button>
              <span className="px-2 text-sm text-mute">Page {page} of {data.totalPages}</span>
              <Button variant="secondary" disabled={page >= data.totalPages} onClick={() => update({ page: String(page + 1) })}>
                Next <ChevronRight className="size-4" aria-hidden />
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  )
}
