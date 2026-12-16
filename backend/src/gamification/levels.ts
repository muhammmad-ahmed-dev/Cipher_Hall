/** XP needed to *reach* a level: 50 * (level-1)^2  ->  L1:0, L2:50, L3:200, L4:450, L5:800 ... */
export const xpForLevel = (level: number) => 50 * (level - 1) ** 2;

const RANKS = ['Recruit', 'Analyst', 'Defender', 'Operator', 'Specialist', 'Threat Hunter', 'Architect', 'Elite', 'Legend'];

export interface LevelInfo {
  level: number;
  rank: string;
  xp: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number; // 0..1 towards next level
}

export function levelInfo(xp: number): LevelInfo {
  const safe = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safe / 50)) + 1;
  const currentLevelXp = xpForLevel(level);
  const nextLevelXp = xpForLevel(level + 1);
  return {
    level,
    rank: RANKS[Math.min(RANKS.length - 1, Math.floor((level - 1) / 2))],
    xp: safe,
    currentLevelXp,
    nextLevelXp,
    progress: (safe - currentLevelXp) / (nextLevelXp - currentLevelXp),
  };
}

/**
 * Streak rule: activity on consecutive calendar days (UTC) extends the streak,
 * same-day activity keeps it, a gap of 2+ days resets it to 1.
 */
export function nextStreak(lastActive: string | null, current: number, today: string): number {
  if (!lastActive) return 1;
  if (lastActive === today) return Math.max(1, current);
  const diffDays = Math.round((Date.parse(today) - Date.parse(lastActive)) / 86_400_000);
  return diffDays === 1 ? current + 1 : 1;
}
