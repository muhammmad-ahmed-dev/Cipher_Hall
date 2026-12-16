/**
 * Tiny event bus for reward moments. Any page that gets a reward result from the API
 * ({ xpGained, leveledUp, level, newAchievements }) calls announceRewards(); the
 * <RewardLayer> mounted in the layout animates it (XP chip, level-up overlay, achievement cards).
 */
const listeners = new Set()

export function onReward(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** `label` says what earned the XP, for example "Lesson complete". */
export function announceRewards(result, label) {
  if (!result) return
  const event = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    xp: result.xpGained ?? 0,
    label,
    level: result.leveledUp ? result.level : null,
    achievements: result.newAchievements ?? [],
  }
  if (!event.xp && !event.level && !event.achievements.length) return
  listeners.forEach((fn) => fn(event))
}
