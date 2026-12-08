import {
  aggregateMuscleVolume,
  buildWeeklyBuckets,
  DAY_MS,
  markPrSessions,
  shiftWeek,
  startOfWeek,
  type MuscleVolumeBucket,
  type MuscleVolumeRecord,
  type WeeklyBucket,
} from '../lib/analytics'
import { calculateE1RM } from '../lib/math'
import { bestE1RM } from '../lib/progression'
import type { Exercise, MuscleGroup, Workout, WorkoutSet } from '../types'
import { MUSCLE_GROUP_OPTIONS } from '../types'
import { db } from './db'

function workoutTimestamp(workout: Workout): number {
  if (typeof workout.completedAt === 'number') return workout.completedAt
  const parsed = Date.parse(workout.date)
  return Number.isFinite(parsed) ? parsed : 0
}

function isWorkingSet(set: WorkoutSet): boolean {
  return set.isCompleted && set.weight > 0 && set.reps > 0
}

function pickTopSet(sets: WorkoutSet[]): WorkoutSet {
  return sets.reduce((best, current) =>
    calculateE1RM(current.weight, current.reps) > calculateE1RM(best.weight, best.reps)
      ? current
      : best,
  )
}

async function loadSetsByLink(linkIds: number[]): Promise<Map<number, WorkoutSet[]>> {
  const setsByLink = new Map<number, WorkoutSet[]>()
  if (linkIds.length === 0) return setsByLink

  const sets = await db.sets.where('workoutExerciseId').anyOf(linkIds).toArray()
  for (const set of sets) {
    const list = setsByLink.get(set.workoutExerciseId) ?? []
    list.push(set)
    setsByLink.set(set.workoutExerciseId, list)
  }
  return setsByLink
}

async function loadWorkoutVolumes(workoutIds: number[]): Promise<Map<number, { tonnage: number; sets: number }>> {
  const volumes = new Map<number, { tonnage: number; sets: number }>()
  for (const workoutId of workoutIds) volumes.set(workoutId, { tonnage: 0, sets: 0 })
  if (workoutIds.length === 0) return volumes

  const links = await db.workoutExercises.where('workoutId').anyOf(workoutIds).toArray()
  const linkToWorkout = new Map<number, number>()
  for (const link of links) {
    if (link.id !== undefined) linkToWorkout.set(link.id, link.workoutId)
  }

  const setsByLink = await loadSetsByLink([...linkToWorkout.keys()])
  for (const [linkId, sets] of setsByLink) {
    const workoutId = linkToWorkout.get(linkId)
    if (workoutId === undefined) continue
    const volume = volumes.get(workoutId)
    if (!volume) continue
    for (const set of sets) {
      if (!isWorkingSet(set)) continue
      volume.tonnage += set.weight * set.reps
      volume.sets += 1
    }
  }

  return volumes
}

export async function getWeeklyTonnage(
  weekCount = 8,
  now = Date.now(),
): Promise<WeeklyBucket[]> {
  const count = Math.max(1, Math.floor(weekCount))
  const earliest = shiftWeek(startOfWeek(now), -(count - 1))

  const workouts = (
    await db.workouts.where('status').equals('completed').toArray()
  ).filter(
    (workout): workout is Workout & { id: number } =>
      workout.id !== undefined && workoutTimestamp(workout) >= earliest,
  )

  const volumes = await loadWorkoutVolumes(workouts.map((workout) => workout.id))
  const records = workouts.map((workout) => {
    const volume = volumes.get(workout.id) ?? { tonnage: 0, sets: 0 }
    return {
      timestamp: workoutTimestamp(workout),
      workoutId: workout.id,
      tonnage: volume.tonnage,
      sets: volume.sets,
    }
  })

  return buildWeeklyBuckets(records, count, now)
}

export interface ExerciseHistoryPoint {
  workoutId: number
  workoutName: string
  date: string
  timestamp: number
  bestE1RM: number
  topWeight: number
  topReps: number
  tonnage: number
  sets: number
  averageRpe: number | null
  isPr: boolean
}

export interface ExerciseAnalytics {
  exercise: Exercise
  history: ExerciseHistoryPoint[]
  bestE1RM: number
  bestWeight: number
  totalTonnage: number
}

export async function getExerciseAnalytics(
  exerciseId: number,
): Promise<ExerciseAnalytics | null> {
  const exercise = await db.exercises.get(exerciseId)
  if (!exercise) return null

  const links = await db.workoutExercises.where('exerciseId').equals(exerciseId).toArray()
  const workoutIds = [...new Set(links.map((link) => link.workoutId))]
  const workoutRows = await db.workouts.bulkGet(workoutIds)
  const workouts = new Map<number, Workout>()
  for (const workout of workoutRows) {
    if (workout?.id !== undefined && workout.status === 'completed') {
      workouts.set(workout.id, workout)
    }
  }

  const linkIds = links
    .map((link) => link.id)
    .filter((id): id is number => typeof id === 'number')
  const setsByLink = await loadSetsByLink(linkIds)

  const sessionSets = new Map<number, WorkoutSet[]>()
  for (const link of links) {
    if (link.id === undefined || !workouts.has(link.workoutId)) continue
    const completedSets = (setsByLink.get(link.id) ?? []).filter(isWorkingSet)
    if (completedSets.length === 0) continue
    const list = sessionSets.get(link.workoutId) ?? []
    list.push(...completedSets)
    sessionSets.set(link.workoutId, list)
  }

  const points: Array<Omit<ExerciseHistoryPoint, 'isPr'>> = []
  for (const [workoutId, sets] of sessionSets) {
    const workout = workouts.get(workoutId)
    if (!workout) continue
    const topSet = pickTopSet(sets)
    const rpeValues = sets
      .map((set) => set.rpe)
      .filter((rpe): rpe is number => typeof rpe === 'number' && Number.isFinite(rpe))
    const averageRpe =
      rpeValues.length > 0
        ? Math.round((rpeValues.reduce((sum, rpe) => sum + rpe, 0) / rpeValues.length) * 10) / 10
        : null

    points.push({
      workoutId,
      workoutName: workout.name,
      date: workout.date,
      timestamp: workoutTimestamp(workout),
      bestE1RM: bestE1RM(sets),
      topWeight: topSet.weight,
      topReps: topSet.reps,
      tonnage: sets.reduce((sum, set) => sum + set.weight * set.reps, 0),
      sets: sets.length,
      averageRpe,
    })
  }

  points.sort((a, b) => a.timestamp - b.timestamp)
  const history = markPrSessions(points)

  return {
    exercise,
    history,
    bestE1RM: history.reduce((best, point) => Math.max(best, point.bestE1RM), 0),
    bestWeight: history.reduce((best, point) => Math.max(best, point.topWeight), 0),
    totalTonnage: history.reduce((sum, point) => sum + point.tonnage, 0),
  }
}

export interface RecentPr {
  exerciseId: number
  exerciseName: string
  muscleGroup: MuscleGroup
  workoutId: number
  workoutName: string
  date: string
  timestamp: number
  e1rm: number
  weight: number
  reps: number
}

export async function getRecentPrs(days = 7, now = Date.now()): Promise<RecentPr[]> {
  const since = now - days * DAY_MS
  const completed = (
    await db.workouts.where('status').equals('completed').toArray()
  ).filter((workout) => workoutTimestamp(workout) >= since && workout.id !== undefined)
  if (completed.length === 0) return []

  const recentWorkoutIds = new Set(
    completed.map((workout) => workout.id).filter((id): id is number => id !== undefined),
  )
  const recentLinks = await db.workoutExercises
    .where('workoutId')
    .anyOf([...recentWorkoutIds])
    .toArray()
  const exerciseIds = [...new Set(recentLinks.map((link) => link.exerciseId))]
  if (exerciseIds.length === 0) return []

  const allLinks = await db.workoutExercises.where('exerciseId').anyOf(exerciseIds).toArray()
  const workoutIds = [...new Set(allLinks.map((link) => link.workoutId))]
  const workoutRows = await db.workouts.bulkGet(workoutIds)
  const workouts = new Map<number, Workout>()
  for (const workout of workoutRows) {
    if (workout?.id !== undefined && workout.status === 'completed') {
      workouts.set(workout.id, workout)
    }
  }

  const linkIds = allLinks
    .map((link) => link.id)
    .filter((id): id is number => typeof id === 'number')
  const setsByLink = await loadSetsByLink(linkIds)

  const sessionsByExercise = new Map<number, Map<number, WorkoutSet[]>>()
  for (const link of allLinks) {
    if (link.id === undefined || !workouts.has(link.workoutId)) continue
    const completedSets = (setsByLink.get(link.id) ?? []).filter(isWorkingSet)
    if (completedSets.length === 0) continue
    let byWorkout = sessionsByExercise.get(link.exerciseId)
    if (!byWorkout) {
      byWorkout = new Map()
      sessionsByExercise.set(link.exerciseId, byWorkout)
    }
    const list = byWorkout.get(link.workoutId) ?? []
    list.push(...completedSets)
    byWorkout.set(link.workoutId, list)
  }

  const exerciseRows = await db.exercises.bulkGet(exerciseIds)
  const exercises = new Map<number, Exercise>()
  for (const exercise of exerciseRows) {
    if (exercise?.id !== undefined) exercises.set(exercise.id, exercise)
  }

  const latestByExercise = new Map<number, RecentPr>()
  for (const [exerciseId, byWorkout] of sessionsByExercise) {
    const exercise = exercises.get(exerciseId)
    if (!exercise) continue

    const sessions = [...byWorkout.entries()]
      .map(([workoutId, sets]) => ({ workout: workouts.get(workoutId), sets }))
      .filter(
        (session): session is { workout: Workout; sets: WorkoutSet[] } =>
          session.workout !== undefined,
      )
      .map((session) => ({
        workout: session.workout,
        e1rm: bestE1RM(session.sets),
        topSet: session.sets.reduce((best, current) =>
          current.weight > best.weight ||
          (current.weight === best.weight && current.reps > best.reps)
            ? current
            : best,
        ),
      }))
      .sort((a, b) => workoutTimestamp(a.workout) - workoutTimestamp(b.workout))

    let bestWeightSoFar = 0
    for (const session of sessions) {
      const isPr = session.topSet.weight > bestWeightSoFar
      if (session.topSet.weight > bestWeightSoFar) bestWeightSoFar = session.topSet.weight
      const workoutId = session.workout.id
      if (!isPr || workoutId === undefined || !recentWorkoutIds.has(workoutId)) continue

      latestByExercise.set(exerciseId, {
        exerciseId,
        exerciseName: exercise.name,
        muscleGroup: exercise.muscleGroup,
        workoutId,
        workoutName: session.workout.name,
        date: session.workout.date,
        timestamp: workoutTimestamp(session.workout),
        e1rm: session.e1rm,
        weight: session.topSet.weight,
        reps: session.topSet.reps,
      })
    }
  }

  return [...latestByExercise.values()].sort((a, b) => b.timestamp - a.timestamp)
}

export async function getMuscleGroupVolume(
  days = 30,
  now = Date.now(),
): Promise<MuscleVolumeBucket[]> {
  const since = now - days * DAY_MS
  const workouts = (
    await db.workouts.where('status').equals('completed').toArray()
  ).filter(
    (workout): workout is Workout & { id: number } =>
      workout.id !== undefined && workoutTimestamp(workout) >= since,
  )
  if (workouts.length === 0) return []

  const links = await db.workoutExercises
    .where('workoutId')
    .anyOf(workouts.map((workout) => workout.id))
    .toArray()
  const exerciseIds = [...new Set(links.map((link) => link.exerciseId))]
  const exerciseRows = await db.exercises.bulkGet(exerciseIds)
  const muscleByExercise = new Map<number, MuscleGroup>()
  for (const exercise of exerciseRows) {
    if (exercise?.id !== undefined) muscleByExercise.set(exercise.id, exercise.muscleGroup)
  }

  const linkById = new Map<number, number>()
  for (const link of links) {
    if (link.id !== undefined) linkById.set(link.id, link.exerciseId)
  }
  const setsByLink = await loadSetsByLink([...linkById.keys()])

  const records: MuscleVolumeRecord[] = []
  for (const [linkId, sets] of setsByLink) {
    const exerciseId = linkById.get(linkId)
    if (exerciseId === undefined) continue
    const muscleGroup = muscleByExercise.get(exerciseId)
    if (!muscleGroup) continue
    for (const set of sets) {
      if (!isWorkingSet(set)) continue
      records.push({ muscleGroup, tonnage: set.weight * set.reps, sets: 1 })
    }
  }

  const aggregated = new Map(
    aggregateMuscleVolume(records).map((bucket) => [bucket.muscleGroup, bucket]),
  )

  return MUSCLE_GROUP_OPTIONS.map(
    (option) =>
      aggregated.get(option.value) ?? {
        muscleGroup: option.value,
        tonnage: 0,
        sets: 0,
        share: 0,
      },
  ).sort((a, b) => b.tonnage - a.tonnage)
}

export interface WeeklySummary {
  current: WeeklyBucket
  previous: WeeklyBucket
  recentPrs: RecentPr[]
}

export async function getWeeklySummary(now = Date.now()): Promise<WeeklySummary> {
  const [buckets, recentPrs] = await Promise.all([
    getWeeklyTonnage(2, now),
    getRecentPrs(7, now),
  ])

  const currentWeekStart = startOfWeek(now)
  return {
    current: buckets[1] ?? {
      weekStart: currentWeekStart,
      weekEnd: shiftWeek(currentWeekStart, 1),
      tonnage: 0,
      sets: 0,
      workouts: 0,
    },
    previous: buckets[0] ?? {
      weekStart: shiftWeek(currentWeekStart, -1),
      weekEnd: currentWeekStart,
      tonnage: 0,
      sets: 0,
      workouts: 0,
    },
    recentPrs,
  }
}
