import type { MuscleGroup } from '../types'

export const DAY_MS = 24 * 60 * 60 * 1000

export interface WeeklyBucket {
  weekStart: number
  weekEnd: number
  tonnage: number
  sets: number
  workouts: number
}

export interface WeeklyRecord {
  timestamp: number
  workoutId: number
  tonnage: number
  sets: number
}

export interface MuscleVolumeRecord {
  muscleGroup: MuscleGroup
  tonnage: number
  sets: number
}

export interface MuscleVolumeBucket extends MuscleVolumeRecord {
  share: number
}

export function startOfWeek(timestamp: number): number {
  const date = new Date(timestamp)
  date.setHours(0, 0, 0, 0)
  const offset = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - offset)
  return date.getTime()
}

export function shiftWeek(weekStart: number, weeks: number): number {
  const date = new Date(weekStart)
  date.setDate(date.getDate() + weeks * 7)
  return date.getTime()
}

export function buildWeeklyBuckets(
  records: WeeklyRecord[],
  weekCount: number,
  now: number,
): WeeklyBucket[] {
  const count = Math.max(1, Math.floor(weekCount))
  const currentWeekStart = startOfWeek(now)

  const weekStarts: number[] = []
  for (let index = count - 1; index >= 0; index -= 1) {
    weekStarts.push(shiftWeek(currentWeekStart, -index))
  }

  const buckets: WeeklyBucket[] = weekStarts.map((weekStart) => ({
    weekStart,
    weekEnd: shiftWeek(weekStart, 1),
    tonnage: 0,
    sets: 0,
    workouts: 0,
  }))
  const bucketIndex = new Map(weekStarts.map((start, index) => [start, index]))
  const workoutIds = buckets.map(() => new Set<number>())

  for (const record of records) {
    const index = bucketIndex.get(startOfWeek(record.timestamp))
    if (index === undefined) continue
    buckets[index].tonnage += record.tonnage
    buckets[index].sets += record.sets
    workoutIds[index].add(record.workoutId)
  }

  for (let index = 0; index < buckets.length; index += 1) {
    buckets[index].workouts = workoutIds[index].size
  }

  return buckets
}

export function markPrSessions<T extends { bestE1RM: number }>(
  sessions: T[],
): Array<T & { isPr: boolean }> {
  let best = 0
  return sessions.map((session) => {
    const isPr = session.bestE1RM > best
    if (session.bestE1RM > best) best = session.bestE1RM
    return { ...session, isPr }
  })
}

export function aggregateMuscleVolume(
  records: MuscleVolumeRecord[],
): MuscleVolumeBucket[] {
  const totals = new Map<MuscleGroup, { tonnage: number; sets: number }>()
  let totalTonnage = 0

  for (const record of records) {
    const current = totals.get(record.muscleGroup) ?? { tonnage: 0, sets: 0 }
    current.tonnage += record.tonnage
    current.sets += record.sets
    totals.set(record.muscleGroup, current)
    totalTonnage += record.tonnage
  }

  return [...totals.entries()]
    .map(([muscleGroup, value]) => ({
      muscleGroup,
      tonnage: value.tonnage,
      sets: value.sets,
      share: totalTonnage > 0 ? value.tonnage / totalTonnage : 0,
    }))
    .sort((a, b) => b.tonnage - a.tonnage)
}
