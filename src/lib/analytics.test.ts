import { describe, expect, it } from 'vitest'
import {
  aggregateMuscleVolume,
  buildWeeklyBuckets,
  markPrSessions,
  shiftWeek,
  startOfWeek,
} from './analytics'

describe('startOfWeek', () => {
  it('начинает неделю с понедельника', () => {
    const tuesday = new Date(2026, 11, 8, 15, 30).getTime()
    const monday = new Date(2026, 11, 7).getTime()
    expect(startOfWeek(tuesday)).toBe(monday)
  })

  it('возвращает тот же день для понедельника', () => {
    const monday = new Date(2026, 11, 7, 23, 59).getTime()
    expect(startOfWeek(monday)).toBe(new Date(2026, 11, 7).getTime())
  })
})

describe('buildWeeklyBuckets', () => {
  const now = new Date(2026, 11, 8, 12).getTime()
  const currentWeek = startOfWeek(now)
  const previousWeek = shiftWeek(currentWeek, -1)
  const oldWeek = shiftWeek(currentWeek, -2)

  it('заполняет пустые недели и считает агрегаты', () => {
    const buckets = buildWeeklyBuckets(
      [
        { timestamp: currentWeek + 1000, workoutId: 1, tonnage: 1000, sets: 10 },
        { timestamp: currentWeek + 2000, workoutId: 2, tonnage: 500, sets: 5 },
        { timestamp: previousWeek + 1000, workoutId: 3, tonnage: 800, sets: 8 },
      ],
      4,
      now,
    )

    expect(buckets).toHaveLength(4)
    expect(buckets[2]).toMatchObject({
      weekStart: previousWeek,
      tonnage: 800,
      sets: 8,
      workouts: 1,
    })
    expect(buckets[3]).toMatchObject({
      weekStart: currentWeek,
      tonnage: 1500,
      sets: 15,
      workouts: 2,
    })
    expect(buckets[0]).toMatchObject({ tonnage: 0, sets: 0, workouts: 0 })
  })

  it('не считает тренировку дважды в одной неделе', () => {
    const buckets = buildWeeklyBuckets(
      [
        { timestamp: currentWeek + 1000, workoutId: 7, tonnage: 300, sets: 3 },
        { timestamp: currentWeek + 2000, workoutId: 7, tonnage: 200, sets: 2 },
      ],
      2,
      now,
    )

    expect(buckets[1]).toMatchObject({ tonnage: 500, sets: 5, workouts: 1 })
  })

  it('пропускает записи вне запрошенного диапазона', () => {
    const buckets = buildWeeklyBuckets(
      [{ timestamp: oldWeek + 1000, workoutId: 9, tonnage: 900, sets: 9 }],
      2,
      now,
    )

    expect(buckets.every((bucket) => bucket.tonnage === 0)).toBe(true)
  })
})

describe('markPrSessions', () => {
  it('помечает только улучшение лучшего e1RM', () => {
    const sessions = markPrSessions([
      { bestE1RM: 100 },
      { bestE1RM: 95 },
      { bestE1RM: 100 },
      { bestE1RM: 102.5 },
    ])

    expect(sessions.map((session) => session.isPr)).toEqual([true, false, false, true])
  })

  it('не помечает пустую историю как рекорд', () => {
    expect(markPrSessions([{ bestE1RM: 0 }])[0].isPr).toBe(false)
  })
})

describe('aggregateMuscleVolume', () => {
  it('суммирует объём по группам и считает долю', () => {
    const result = aggregateMuscleVolume([
      { muscleGroup: 'legs', tonnage: 600, sets: 6 },
      { muscleGroup: 'chest', tonnage: 400, sets: 4 },
      { muscleGroup: 'legs', tonnage: 400, sets: 4 },
    ])

    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({ muscleGroup: 'legs', tonnage: 1000, sets: 10 })
    expect(result[0].share).toBeCloseTo(1000 / 1400, 6)
    expect(result[1]).toMatchObject({ muscleGroup: 'chest', tonnage: 400, sets: 4 })
    expect(result[1].share).toBeCloseTo(400 / 1400, 6)
  })

  it('возвращает пустой массив без данных', () => {
    expect(aggregateMuscleVolume([])).toEqual([])
  })
})
