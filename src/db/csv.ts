import { toCsv } from '../lib/csv'
import type { Workout, WorkoutExercise, WorkoutSet } from '../types'
import { db } from './db'

const HEADERS = [
  'Дата',
  'Тренировка',
  'Упражнение',
  'Подход',
  'Вес (кг)',
  'Повторы',
  'RPE',
  'Статус',
]

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function formatCsvDate(workout: Workout): string {
  const timestamp =
    typeof workout.completedAt === 'number' ? workout.completedAt : Date.parse(workout.date)
  if (!Number.isFinite(timestamp)) return workout.date
  const date = new Date(timestamp)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

function formatNumber(value: number | null | undefined): string {
  if (typeof value !== 'number' || !Number.isFinite(value)) return ''
  return String(Math.round(value * 100) / 100)
}

function workoutTimestamp(workout: Workout): number {
  if (typeof workout.completedAt === 'number') return workout.completedAt
  const parsed = Date.parse(workout.date)
  return Number.isFinite(parsed) ? parsed : 0
}

export async function buildWorkoutHistoryCsv(): Promise<string> {
  const workouts = (await db.workouts.where('status').equals('completed').toArray()).sort(
    (a, b) => workoutTimestamp(b) - workoutTimestamp(a),
  )

  const rows: string[][] = [HEADERS]
  if (workouts.length === 0) return toCsv(rows)

  const workoutIds = workouts
    .map((workout) => workout.id)
    .filter((id): id is number => typeof id === 'number')
  const links = await db.workoutExercises.where('workoutId').anyOf(workoutIds).toArray()
  const linkIds = links
    .map((link) => link.id)
    .filter((id): id is number => typeof id === 'number')
  const sets =
    linkIds.length > 0
      ? await db.sets.where('workoutExerciseId').anyOf(linkIds).toArray()
      : []

  const exerciseIds = [...new Set(links.map((link) => link.exerciseId))]
  const exerciseRows = await db.exercises.bulkGet(exerciseIds)
  const exerciseNames = new Map<number, string>()
  for (const exercise of exerciseRows) {
    if (exercise?.id !== undefined) exerciseNames.set(exercise.id, exercise.name)
  }

  const linksByWorkout = new Map<number, WorkoutExercise[]>()
  for (const link of links) {
    const list = linksByWorkout.get(link.workoutId) ?? []
    list.push(link)
    linksByWorkout.set(link.workoutId, list)
  }

  const setsByLink = new Map<number, WorkoutSet[]>()
  for (const set of sets) {
    const list = setsByLink.get(set.workoutExerciseId) ?? []
    list.push(set)
    setsByLink.set(set.workoutExerciseId, list)
  }

  for (const workout of workouts) {
    if (workout.id === undefined) continue
    const date = formatCsvDate(workout)
    const workoutLinks = (linksByWorkout.get(workout.id) ?? []).sort(
      (a, b) => a.order - b.order,
    )

    for (const link of workoutLinks) {
      const exerciseName = exerciseNames.get(link.exerciseId) ?? ''
      const linkSets = (link.id !== undefined ? (setsByLink.get(link.id) ?? []) : []).sort(
        (a, b) => a.setNumber - b.setNumber,
      )
      for (const set of linkSets) {
        rows.push([
          date,
          workout.name,
          exerciseName,
          String(set.setNumber),
          formatNumber(set.weight),
          String(set.reps),
          formatNumber(set.rpe),
          set.isCompleted ? 'выполнен' : 'не выполнен',
        ])
      }
    }
  }

  return toCsv(rows)
}

export async function downloadWorkoutHistoryCsv(): Promise<void> {
  const csv = await buildWorkoutHistoryCsv()
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const date = new Date().toISOString().slice(0, 10)
  const link = document.createElement('a')
  link.href = url
  link.download = `podhod-history-${date}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
