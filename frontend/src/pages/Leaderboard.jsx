import { Award, Flame, Trophy } from 'lucide-react'
import { Avatar, ErrorState, PageHeader, Skeleton, cx } from '../components/ui'
import { useAuth } from '../context/AuthContext'
import { formatNumber } from '../lib/format'
import { useApi, useDocumentTitle } from '../lib/hooks'

const PODIUM = [
  { place: 2, height: 'h-28', ring: 'ring-mute' },
  { place: 1, height: 'h-36', ring: 'ring-defend' },
  { place: 3, height: 'h-20', ring: 'ring-defend-deep/60' },
]

export default function Leaderboard() {
  useDocumentTitle('Leaderboard')
  const { user } = useAuth()
  const board = useApi('/leaderboard', { params: { limit: 50 } })
  const rows = board.data ?? []
  const top = new Map(rows.slice(0, 3).map((r) => [r.rank, r]))

  return (
    <div>
      <PageHeader title="Leaderboard">XP comes from completing lessons, passing quizzes, finishing courses and keeping a daily streak.</PageHeader>
      {board.error && <ErrorState error={board.error} onRetry={board.reload} />}

      {!board.data && !board.error && <Skeleton className="h-64" />}
      {rows.length >= 3 && (
        <div className="mx-auto mb-12 grid max-w-2xl grid-cols-3 items-end gap-3 sm:gap-6" aria-label="Top three learners">
          {PODIUM.map(({ place, height, ring }) => {
            const r = top.get(place)
            return (
              <div key={place} className="flex flex-col items-center text-center">
                {place === 1 && <Trophy className="mb-2 size-7 text-defend-hi" aria-hidden />}
                <Avatar user={r} size={place === 1 ? 'size-20' : 'size-14'} className={cx('ring-2', ring)} />
                <p className="mt-3 line-clamp-1 font-medium">{r.fullName}</p>
                <p className="text-sm text-mute">Level {r.level}, {r.title}</p>
                <div className={cx('mt-3 flex w-full flex-col items-center justify-start rounded-t-[var(--radius-panel)] border border-b-0 border-line-soft bg-panel pt-3', height)}>
                  <span className="font-display text-3xl font-semibold text-defend-hi">{place}</span>
                  <span className="text-sm tabular-nums text-mute">{formatNumber(r.xp)} XP</span>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {rows.length > 0 && (
        <div className="panel overflow-x-auto">
          <table className="w-full min-w-[36rem] text-[15px]">
            <thead>
              <tr className="border-b border-line text-left text-sm text-mute">
                <th className="w-16 px-4 py-3 font-medium">Rank</th>
                <th className="px-4 py-3 font-medium">Learner</th>
                <th className="px-4 py-3 font-medium">Level</th>
                <th className="px-4 py-3 text-right font-medium">Streak</th>
                <th className="px-4 py-3 text-right font-medium">Certificates</th>
                <th className="px-4 py-3 text-right font-medium">XP</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const me = r.id === user?.id
                return (
                  <tr key={r.id} className={cx('border-b border-line-soft last:border-0', me && 'bg-defend/[0.07]')} aria-current={me ? 'true' : undefined}>
                    <td className="px-4 py-3 font-display text-lg text-faint">{r.rank}</td>
                    <td className="px-4 py-3">
                      <span className="flex items-center gap-3">
                        <Avatar user={r} size="size-8" />
                        <span className="font-medium">{r.fullName}{me && <span className="ml-2 text-sm text-defend-hi">(you)</span>}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-mute">{r.level}, {r.title}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {r.streak > 0 ? <span className="inline-flex items-center gap-1 text-defend-hi"><Flame className="size-4" aria-hidden />{r.streak}</span> : <span className="text-faint">0</span>}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums"><span className="inline-flex items-center gap-1"><Award className="size-4 text-faint" aria-hidden />{r.certificates}</span></td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{formatNumber(r.xp)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
