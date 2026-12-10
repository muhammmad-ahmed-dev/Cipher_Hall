import { levelInfo, nextStreak, xpForLevel } from './levels.js';

describe('xpForLevel', () => {
  it('follows 50 * (level - 1)^2', () => {
    expect([1, 2, 3, 4, 5].map(xpForLevel)).toEqual([0, 50, 200, 450, 800]);
  });
});

describe('levelInfo', () => {
  it('starts a new learner at level 1, Recruit', () => {
    expect(levelInfo(0)).toMatchObject({ level: 1, rank: 'Recruit', progress: 0, nextLevelXp: 50 });
  });

  it('levels up exactly at the threshold', () => {
    expect(levelInfo(49).level).toBe(1);
    expect(levelInfo(50).level).toBe(2);
    expect(levelInfo(199).level).toBe(2);
    expect(levelInfo(200).level).toBe(3);
  });

  it('is the inverse of xpForLevel for every level', () => {
    for (let level = 1; level <= 40; level++) expect(levelInfo(xpForLevel(level)).level).toBe(level);
  });

  it('reports progress towards the next level as a fraction', () => {
    const info = levelInfo(125); // level 2: 50 -> 200
    expect(info.level).toBe(2);
    expect(info.progress).toBeCloseTo(0.5);
  });

  it('assigns a rank every two levels and caps at Legend', () => {
    expect(levelInfo(2860)).toMatchObject({ level: 8, rank: 'Operator' });
    expect(levelInfo(1_000_000).rank).toBe('Legend');
  });

  it('treats negative or fractional XP safely', () => {
    expect(levelInfo(-10)).toMatchObject({ level: 1, xp: 0 });
    expect(levelInfo(50.9).xp).toBe(50);
  });
});

describe('nextStreak', () => {
  it('starts at 1 for a first activity', () => expect(nextStreak(null, 0, '2026-12-09')).toBe(1));
  it('keeps the streak for a second activity on the same day', () => expect(nextStreak('2026-12-09', 4, '2026-12-09')).toBe(4));
  it('extends the streak on the next calendar day', () => expect(nextStreak('2026-12-08', 4, '2026-12-09')).toBe(5));
  it('extends across a month boundary', () => expect(nextStreak('2026-11-30', 2, '2026-12-01')).toBe(3));
  it('resets after a missed day', () => expect(nextStreak('2026-12-06', 9, '2026-12-09')).toBe(1));
});
