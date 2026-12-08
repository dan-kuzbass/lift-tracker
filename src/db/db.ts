import Dexie, { type EntityTable } from 'dexie'
import type {
  Exercise,
  Workout,
  WorkoutExercise,
  WorkoutSet,
  WorkoutTemplate,
  WorkoutTemplateExercise,
} from '../types'
import { SEED_EXERCISES } from './seedExercises'

export interface SettingRecord {
  key: string
  value: unknown
}

export type LiftDatabase = Dexie & {
  exercises: EntityTable<Exercise, 'id'>
  workouts: EntityTable<Workout, 'id'>
  workoutExercises: EntityTable<WorkoutExercise, 'id'>
  sets: EntityTable<WorkoutSet, 'id'>
  workoutTemplates: EntityTable<WorkoutTemplate, 'id'>
  workoutTemplateExercises: EntityTable<WorkoutTemplateExercise, 'id'>
  settings: EntityTable<SettingRecord, 'key'>
}

export const db = new Dexie('podhod') as LiftDatabase

db.version(1).stores({
  exercises: '++id, name, muscleGroup',
  workouts: '++id, status, date, cycleId',
  workoutExercises: '++id, workoutId, exerciseId',
  sets: '++id, workoutExerciseId',
})

db.version(2).stores({
  exercises: '++id, name, muscleGroup',
  workouts: '++id, status, date, cycleId, templateId',
  workoutExercises: '++id, workoutId, exerciseId',
  sets: '++id, workoutExerciseId',
  workoutTemplates: '++id, name',
  workoutTemplateExercises: '++id, templateId, exerciseId',
})

db.version(3).stores({
  exercises: '++id, name, muscleGroup',
  workouts: '++id, status, date, cycleId, templateId',
  workoutExercises: '++id, workoutId, exerciseId',
  sets: '++id, workoutExerciseId',
  workoutTemplates: '++id, name',
  workoutTemplateExercises: '++id, templateId, exerciseId',
  settings: 'key',
})

db.version(4)
  .stores({
    exercises: '++id, name, muscleGroup',
    workouts: '++id, status, date, cycleId, templateId',
    workoutExercises: '++id, workoutId, exerciseId',
    sets: '++id, workoutExerciseId',
    workoutTemplates: '++id, name',
    workoutTemplateExercises: '++id, templateId, exerciseId',
    settings: 'key',
  })
  .upgrade(async (transaction) => {
    await transaction
      .table('workoutTemplateExercises')
      .toCollection()
      .modify((item: Record<string, unknown>) => {
        const reps = item.reps
        if (typeof reps !== 'number') return
        if (typeof item.repsMin !== 'number') item.repsMin = reps
        if (typeof item.repsMax !== 'number') item.repsMax = reps
      })
  })

db.on('populate', () => {
  void db.exercises.bulkAdd(SEED_EXERCISES)
})

export async function ensureSeedData(): Promise<void> {
  await db.open()
  const count = await db.exercises.count()
  if (count === 0) {
    await db.exercises.bulkAdd(SEED_EXERCISES)
  }
}
