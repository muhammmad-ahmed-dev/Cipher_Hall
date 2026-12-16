export const formatNumber = (n) => new Intl.NumberFormat('en').format(n ?? 0)

export function formatHours(minutes) {
  const total = minutes ?? 0
  const h = total / 60
  if (h < 1) return `${total} min`
  return `${h < 10 ? h.toFixed(1).replace(/\.0$/, '') : Math.round(h)} h`
}

export const formatDate = (iso) =>
  iso ? new Intl.DateTimeFormat('en', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)) : ''

export const formatShortDate = (iso) =>
  iso ? new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short' }).format(new Date(iso)) : ''

export function timeAgo(iso) {
  const s = Math.round((Date.now() - new Date(iso).getTime()) / 1000)
  if (s < 60) return 'just now'
  const units = [
    ['year', 31_536_000],
    ['month', 2_592_000],
    ['week', 604_800],
    ['day', 86_400],
    ['hour', 3_600],
    ['minute', 60],
  ]
  for (const [unit, secs] of units) {
    if (s >= secs) return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-Math.floor(s / secs), unit)
  }
  return 'just now'
}

export const initials = (name = '') =>
  name
    .replace(/^(dr|mr|ms|mrs|prof)\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('')

export const levelLabel = { BEGINNER: 'Beginner', INTERMEDIATE: 'Intermediate', ADVANCED: 'Advanced' }
export const levelRank = { BEGINNER: 1, INTERMEDIATE: 2, ADVANCED: 3 }

export const statusLabel = { DRAFT: 'Draft', PENDING_REVIEW: 'In review', PUBLISHED: 'Published', REJECTED: 'Changes requested' }
export const roleLabel = { STUDENT: 'Student', INSTRUCTOR: 'Instructor', ADMIN: 'Admin' }

/** Display form of a user id, e.g. OP-6B40-1F48 (shown on the clearance card). */
export const operatorId = (id = '') => `OP-${id.slice(0, 4)}-${id.slice(4, 8)}`.toUpperCase()
