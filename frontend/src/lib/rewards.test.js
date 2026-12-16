import { afterEach, describe, expect, it, vi } from 'vitest'
import { announceRewards, onReward } from './rewards'

describe('reward event bus', () => {
  const unsubscribe = []

  afterEach(() => {
    unsubscribe.splice(0).forEach((off) => off())
  })

  it('delivers a normalized event to subscribers', () => {
    const listener = vi.fn()
    unsubscribe.push(onReward(listener))

    announceRewards(
      { xpGained: 40, leveledUp: true, level: 3, newAchievements: [{ code: 'first-blood', title: 'First blood' }] },
      'Lesson complete',
    )

    expect(listener).toHaveBeenCalledTimes(1)
    const event = listener.mock.calls[0][0]
    expect(event).toMatchObject({
      xp: 40,
      label: 'Lesson complete',
      level: 3,
      achievements: [{ code: 'first-blood', title: 'First blood' }],
    })
    expect(event.id).toEqual(expect.any(String))
  })

  it('leaves the level empty when the user did not level up', () => {
    const listener = vi.fn()
    unsubscribe.push(onReward(listener))

    announceRewards({ xpGained: 10, leveledUp: false, level: 4 }, 'Quiz passed')

    expect(listener.mock.calls[0][0]).toMatchObject({ xp: 10, level: null, achievements: [] })
  })

  it('ignores null results and events without rewards', () => {
    const listener = vi.fn()
    unsubscribe.push(onReward(listener))

    announceRewards(null, 'Nothing')
    announceRewards({ xpGained: 0, leveledUp: false, newAchievements: [] }, 'Nothing')
    announceRewards({}, 'Nothing')

    expect(listener).not.toHaveBeenCalled()
  })

  it('stops delivering after unsubscribing and supports several listeners', () => {
    const first = vi.fn()
    const second = vi.fn()
    const offFirst = onReward(first)
    unsubscribe.push(onReward(second))

    offFirst()
    announceRewards({ xpGained: 5 }, 'Step done')

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })
})
