import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  formatDate,
  formatHours,
  formatNumber,
  formatShortDate,
  initials,
  levelLabel,
  levelRank,
  operatorId,
  roleLabel,
  statusLabel,
  timeAgo,
} from './format'

describe('formatHours', () => {
  it('prints minutes below one hour', () => {
    expect(formatHours(45)).toBe('45 min')
  })

  it('prints a decimal for hours under ten and rounds above ten', () => {
    expect(formatHours(60)).toBe('1 h')
    expect(formatHours(90)).toBe('1.5 h')
    expect(formatHours(599)).toBe('10 h')
    expect(formatHours(600)).toBe('10 h')
  })

  it('falls back to zero minutes when a duration is missing', () => {
    expect(formatHours(undefined)).toBe('0 min')
    expect(formatHours(null)).toBe('0 min')
    expect(formatHours(0)).toBe('0 min')
  })
})

describe('number and date formatting', () => {
  it('formats numbers with grouping and defaults nullish values to zero', () => {
    expect(formatNumber(1234567)).toBe('1,234,567')
    expect(formatNumber(null)).toBe('0')
    expect(formatNumber(undefined)).toBe('0')
  })

  it('formats dates and returns an empty string for missing values', () => {
    expect(formatDate('2026-03-05T12:00:00')).toBe('March 5, 2026')
    expect(formatShortDate('2026-03-05T12:00:00')).toBe('Mar 5')
    expect(formatDate(null)).toBe('')
    expect(formatShortDate(undefined)).toBe('')
  })
})

describe('timeAgo', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-06-15T12:00:00Z'))
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('says "just now" for anything under a minute', () => {
    expect(timeAgo('2026-06-15T11:59:20Z')).toBe('just now')
  })

  it('uses relative units from minutes up to years', () => {
    expect(timeAgo('2026-06-15T11:55:00Z')).toBe('5 minutes ago')
    expect(timeAgo('2026-06-14T12:00:00Z')).toBe('yesterday')
    expect(timeAgo('2026-06-06T12:00:00Z')).toBe('last week')
    expect(timeAgo('2026-05-15T12:00:00Z')).toBe('last month')
    expect(timeAgo('2025-06-15T12:00:00Z')).toBe('last year')
  })
})

describe('initials and operator ids', () => {
  it('drops title prefixes and keeps the first two initials', () => {
    expect(initials('Dr. Ada Lovelace')).toBe('AL')
    expect(initials('  grace   hopper ')).toBe('GH')
    expect(initials('ahmed')).toBe('A')
    expect(initials('Dr. Ada Grace Lovelace')).toBe('AG')
  })

  it('handles empty names', () => {
    expect(initials()).toBe('')
    expect(initials('   ')).toBe('')
  })

  it('formats a compact uppercase operator id', () => {
    expect(operatorId('6b401f48-1234-4abc-9def-0123456789ab')).toBe('OP-6B40-1F48')
  })
})

describe('label maps', () => {
  it('exposes human labels for levels, statuses and roles', () => {
    expect(levelLabel.INTERMEDIATE).toBe('Intermediate')
    expect(levelRank.ADVANCED).toBe(3)
    expect(statusLabel.PENDING_REVIEW).toBe('In review')
    expect(roleLabel.INSTRUCTOR).toBe('Instructor')
  })
})
