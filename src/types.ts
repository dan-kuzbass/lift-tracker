export type MuscleGroup = 'legs' | 'chest' | 'back' | 'shoulders' | 'arms'

export const MUSCLE_GROUP_LABELS: Record<MuscleGroup, string> = {
  legs: 'Ноги',
  chest: 'Грудь',
  back: 'Спина',
  shoulders: 'Плечи',
  arms: 'Руки',
}

export const MUSCLE_GROUP_OPTIONS: Array<{ value: MuscleGroup; label: string }> = [
  { value: 'legs', label: 'Ноги' },
  { value: 'chest', label: 'Грудь' },
  { value: 'back', label: 'Спина' },
  { value: 'shoulders', label: 'Плечи' },
  { value: 'arms', label: 'Руки' },
]

export const RPE_CHOICES = [
  { value: 7, label: 'Легко', reserve: 'ещё ~3 повтора' },
  { value: 8, label: 'Средне', reserve: 'ещё ~2 повтора' },
  { value: 9, label: 'Тяжело', reserve: 'ещё ~1 повтор' },
  { value: 10, label: 'На пределе', reserve: 'отказ' },
] as const

export interface Exercise {
  id?: number
  name: string
  muscleGroup: MuscleGroup
  isCompound: boolean
  weightStep: number
  repsMin?: number | null
  repsMax?: number | null
  deloadPercent?: number | null
  rpeThreshold?: number | null
}

export type WorkoutStatus = 'planned' | 'active' | 'completed'

export interface Workout {
  id?: number
  name: string
  date: string
  durationSeconds: number
  status: WorkoutStatus
  startedAt?: number
  completedAt?: number
  cycleId?: string
  cycleOrder?: number
  week?: number
  day?: number
  templateId?: number
}

export interface WorkoutTemplate {
  id?: number
  name: string
  createdAt: string
}

export interface WorkoutTemplateExercise {
  id?: number
  templateId: number
  exerciseId: number
  order: number
  sets: number
  reps: number
  repsMin?: number | null
  repsMax?: number | null
}

export interface WorkoutExercise {
  id?: number
  workoutId: number
  exerciseId: number
  order: number
  targetWeight?: number | null
  targetReps?: number | null
  targetRepsMin?: number | null
  targetRepsMax?: number | null
  targetRpe?: number | null
  planLabel?: string | null
}

export type SetType = 'warmup' | 'working' | 'amrap'

export interface WorkoutSet {
  id?: number
  workoutExerciseId: number
  setNumber: number
  weight: number
  reps: number
  rpe?: number | null
  type?: SetType
  isCompleted: boolean
}
