import type { CycleInput } from '../lib/cycle'
import { buildPowerliftingCycle, CYCLE_WORKOUTS_COUNT } from '../lib/cycle'
import { computeRecommendation, type ProgressionConfig } from '../lib/progression'
import type { Exercise, MuscleGroup, Workout, WorkoutSet } from '../types'
import { db } from './db'
import { getLastExerciseSession } from './queries'
import { defaultWeightStep, SEED_EXERCISES } from './seedExercises'
import { getSettings, type AppSettings } from './settings'

const DEFAULT_SET_COUNT = 3
const DEFAULT_TARGET_REPS = 5
const DEFAULT_RPE = 8

function nowIso(): string {
  return new Date().toISOString()
}

function workoutTimestamp(workout: Workout): number {
  if (typeof workout.completedAt === 'number') return workout.completedAt
  const parsed = Date.parse(workout.date)
  return Number.isFinite(parsed) ? parsed : 0
}

function makeId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return `cycle-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
  }
}

function requireId(id: number | undefined, label: string): number {
  if (typeof id !== 'number') throw new Error(`Не удалось сохранить ${label}`)
  return id
}

function progressionConfig(
  exercise: Exercise,
  settings: AppSettings,
  previousTargetReps: number | null | undefined,
  overrides?: { repsMin?: number | null; repsMax?: number | null },
): ProgressionConfig {
  return {
    weightStep: exercise.weightStep,
    repsMin: overrides?.repsMin ?? exercise.repsMin,
    repsMax: overrides?.repsMax ?? exercise.repsMax,
    deloadPercent: exercise.deloadPercent,
    rpeThreshold: exercise.rpeThreshold,
    neutralRpeHolds: settings.neutralRpeHolds,
    previousTargetReps,
  }
}

async function getActiveWorkout(): Promise<Workout | undefined> {
  return db.workouts.where('status').equals('active').first()
}

async function ensureExerciseByName(
  name: string,
  muscleGroup: MuscleGroup,
  isCompound: boolean,
): Promise<Exercise> {
  const existing = await db.exercises.where('name').equals(name).first()
  if (existing) return existing

  const data: Exercise = {
    name,
    muscleGroup,
    isCompound,
    weightStep: defaultWeightStep(muscleGroup),
  }
  const id = await db.exercises.add(data)
  return { ...data, id }
}

export async function addExerciseToWorkout(
  workoutId: number,
  exercise: Exercise,
  order?: number,
): Promise<number> {
  if (exercise.id === undefined) throw new Error('Упражнение не найдено')

  const workout = await db.workouts.get(workoutId)
  if (!workout) throw new Error('Тренировка не найдена')
  if (workout.status !== 'active') throw new Error('Тренировка уже завершена')

  const session = await getLastExerciseSession(exercise.id, workoutId)
  const settings = await getSettings()
  const recommendation = session
    ? computeRecommendation(
        session.sets,
        progressionConfig(exercise, settings, session.workoutExercise.targetReps),
      )
    : null

  const targetWeight = recommendation?.weight ?? null
  const targetReps = recommendation?.reps ?? DEFAULT_TARGET_REPS

  const existing = await db.workoutExercises
    .where('workoutId')
    .equals(workoutId)
    .toArray()
  const nextOrder =
    order ??
    existing.reduce((maximum, item) => Math.max(maximum, item.order), -1) + 1

  const workoutExerciseId = requireId(
    await db.workoutExercises.add({
      workoutId,
      exerciseId: exercise.id,
      order: nextOrder,
      targetWeight,
      targetReps,
      targetRepsMin: recommendation?.targetRepsMin ?? exercise.repsMin ?? null,
      targetRepsMax: recommendation?.targetRepsMax ?? exercise.repsMax ?? null,
      targetRpe: DEFAULT_RPE,
      planLabel: null,
    }),
    'упражнение',
  )

  const weight = targetWeight ?? 0
  for (let index = 1; index <= DEFAULT_SET_COUNT; index += 1) {
    await db.sets.add({
      workoutExerciseId,
      setNumber: index,
      weight,
      reps: targetReps,
      rpe: DEFAULT_RPE,
      isCompleted: false,
    })
  }

  return workoutExerciseId
}

export async function startEmptyWorkout(): Promise<number> {
  const active = await getActiveWorkout()
  if (active?.id !== undefined) return active.id

  const id = await db.workouts.add({
    name: 'Свободная тренировка',
    date: nowIso(),
    durationSeconds: 0,
    status: 'active',
    startedAt: Date.now(),
  })
  return requireId(id, 'тренировку')
}

export async function startBaseTemplateWorkout(): Promise<number> {
  const active = await getActiveWorkout()
  if (active?.id !== undefined) return active.id

  return db.transaction(
    'rw',
    [db.exercises, db.workouts, db.workoutExercises, db.sets, db.settings],
    async () => {
      const id = requireId(
        await db.workouts.add({
          name: 'База: Присед + Жим',
          date: nowIso(),
          durationSeconds: 0,
          status: 'active',
          startedAt: Date.now(),
        }),
        'тренировку',
      )

      const squat = await ensureExerciseByName('Присед со штангой', 'legs', true)
      const bench = await ensureExerciseByName('Жим штанги лёжа', 'chest', true)

      await addExerciseToWorkout(id, squat, 0)
      await addExerciseToWorkout(id, bench, 1)

      return id
    },
  )
}

export interface WorkoutTemplateDraftExercise {
  exerciseId: number
  sets: number
  reps: number
  repsMin?: number
  repsMax?: number
}

export interface CreateWorkoutTemplateInput {
  name: string
  exercises: WorkoutTemplateDraftExercise[]
}

function validateTemplateInput(input: CreateWorkoutTemplateInput): string {
  const name = input.name.trim()
  if (name.length < 2) throw new Error('Введите название шаблона')
  if (input.exercises.length === 0) throw new Error('Добавьте хотя бы одно упражнение')
  return name
}

async function addTemplateExercises(
  templateId: number,
  exercises: WorkoutTemplateDraftExercise[],
): Promise<void> {
  for (let index = 0; index < exercises.length; index += 1) {
    const item = exercises[index]
    const repsMin = Math.max(1, Math.round(item.repsMin ?? item.reps))
    const repsMax = Math.max(repsMin, Math.round(item.repsMax ?? repsMin))
    await db.workoutTemplateExercises.add({
      templateId,
      exerciseId: item.exerciseId,
      order: index,
      sets: Math.max(1, Math.round(item.sets)),
      reps: repsMin,
      repsMin,
      repsMax,
    })
  }
}

export async function createWorkoutTemplate(
  input: CreateWorkoutTemplateInput,
): Promise<number> {
  const name = validateTemplateInput(input)

  return db.transaction(
    'rw',
    db.workoutTemplates,
    db.workoutTemplateExercises,
    async () => {
      const templateId = requireId(
        await db.workoutTemplates.add({ name, createdAt: nowIso() }),
        'шаблон',
      )

      await addTemplateExercises(templateId, input.exercises)

      return templateId
    },
  )
}

export async function updateWorkoutTemplate(
  templateId: number,
  input: CreateWorkoutTemplateInput,
): Promise<void> {
  const name = validateTemplateInput(input)

  await db.transaction(
    'rw',
    db.workoutTemplates,
    db.workoutTemplateExercises,
    async () => {
      const template = await db.workoutTemplates.get(templateId)
      if (!template) throw new Error('Шаблон не найден')

      await db.workoutTemplates.update(templateId, { name })
      await db.workoutTemplateExercises.where('templateId').equals(templateId).delete()
      await addTemplateExercises(templateId, input.exercises)
    },
  )
}

export async function deleteWorkoutTemplate(templateId: number): Promise<void> {
  await db.transaction(
    'rw',
    db.workoutTemplates,
    db.workoutTemplateExercises,
    async () => {
      await db.workoutTemplateExercises.where('templateId').equals(templateId).delete()
      await db.workoutTemplates.delete(templateId)
    },
  )
}

export async function startWorkoutFromTemplate(templateId: number): Promise<number> {
  const active = await getActiveWorkout()
  if (active?.id !== undefined) return active.id

  return db.transaction(
    'rw',
    [
      db.exercises,
      db.workouts,
      db.workoutExercises,
      db.sets,
      db.workoutTemplates,
      db.workoutTemplateExercises,
      db.settings,
    ],
    async () => {
      const template = await db.workoutTemplates.get(templateId)
      if (!template) throw new Error('Шаблон не найден')
      const settings = await getSettings()

      const templateExercises = await db.workoutTemplateExercises
        .where('templateId')
        .equals(templateId)
        .sortBy('order')
      if (templateExercises.length === 0) throw new Error('В шаблоне нет упражнений')

      const previousWorkout = (
        await db.workouts.where('templateId').equals(templateId).toArray()
      )
        .filter((workout) => workout.status === 'completed')
        .sort((a, b) => workoutTimestamp(b) - workoutTimestamp(a))[0]

      const previousLinks =
        previousWorkout?.id !== undefined
          ? await db.workoutExercises
              .where('workoutId')
              .equals(previousWorkout.id)
              .toArray()
          : []
      const previousLinkIds = previousLinks
        .map((link) => link.id)
        .filter((id): id is number => typeof id === 'number')
      const previousSets =
        previousLinkIds.length > 0
          ? await db.sets.where('workoutExerciseId').anyOf(previousLinkIds).toArray()
          : []

      const exerciseIds = [...new Set(templateExercises.map((item) => item.exerciseId))]
      const exerciseRows = await db.exercises.bulkGet(exerciseIds)
      const exerciseMap = new Map<number, Exercise>()
      for (const exercise of exerciseRows) {
        if (exercise?.id !== undefined) exerciseMap.set(exercise.id, exercise)
      }

      const workoutId = requireId(
        await db.workouts.add({
          name: template.name,
          date: nowIso(),
          durationSeconds: 0,
          status: 'active',
          startedAt: Date.now(),
          templateId,
        }),
        'тренировку',
      )

      for (let index = 0; index < templateExercises.length; index += 1) {
        const templateExercise = templateExercises[index]
        const exercise = exerciseMap.get(templateExercise.exerciseId)
        if (!exercise) continue

        const session = await getLastExerciseSession(templateExercise.exerciseId, workoutId)
        const recommendation = session
          ? computeRecommendation(
              session.sets,
              progressionConfig(exercise, settings, session.workoutExercise.targetReps, {
                repsMin: templateExercise.repsMin,
                repsMax: templateExercise.repsMax,
              }),
            )
          : null

        const previousLink = previousLinks
          .filter((link) => link.exerciseId === templateExercise.exerciseId)
          .sort((a, b) => a.order - b.order)[0]
        const previousLinkSets =
          previousLink?.id !== undefined
            ? previousSets
                .filter((set) => set.workoutExerciseId === previousLink.id)
                .sort((a, b) => a.setNumber - b.setNumber)
            : []

        const fallbackWeight =
          previousLinkSets.find((set) => set.weight > 0)?.weight ?? 0
        const previousTargetWeight =
          typeof previousLink?.targetWeight === 'number' && previousLink.targetWeight > 0
            ? previousLink.targetWeight
            : fallbackWeight
        const targetWeight = recommendation?.weight ?? previousTargetWeight
        const targetReps =
          recommendation?.reps ??
          previousLink?.targetReps ??
          templateExercise.repsMin ??
          templateExercise.reps
        const targetRpe = recommendation?.rpe ?? previousLink?.targetRpe ?? DEFAULT_RPE

        const workoutExerciseId = requireId(
          await db.workoutExercises.add({
            workoutId,
            exerciseId: templateExercise.exerciseId,
            order: index,
            targetWeight,
            targetReps,
            targetRepsMin: recommendation?.targetRepsMin ?? templateExercise.repsMin ?? null,
            targetRepsMax: recommendation?.targetRepsMax ?? templateExercise.repsMax ?? null,
            targetRpe,
            planLabel: null,
          }),
          'упражнение',
        )

        const sourceSets =
          previousLinkSets.length > 0
            ? previousLinkSets
            : Array.from({ length: templateExercise.sets }, (_, setIndex) => ({
                setNumber: setIndex + 1,
                weight: targetWeight ?? 0,
                reps: targetReps ?? DEFAULT_TARGET_REPS,
                rpe: targetRpe ?? DEFAULT_RPE,
              }))

        for (const source of sourceSets) {
          await db.sets.add({
            workoutExerciseId,
            setNumber: source.setNumber,
            weight: source.weight,
            reps: source.reps,
            rpe: source.rpe ?? DEFAULT_RPE,
            isCompleted: false,
          })
        }
      }

      return workoutId
    },
  )
}

export async function startPlannedWorkout(workoutId: number): Promise<number> {
  const active = await getActiveWorkout()
  if (active?.id !== undefined) return active.id

  const workout = await db.workouts.get(workoutId)
  if (!workout) throw new Error('Тренировка не найдена')
  if (workout.status !== 'planned') throw new Error('Тренировка уже начата или завершена')

  await db.workouts.update(workoutId, {
    status: 'active',
    startedAt: Date.now(),
    date: nowIso(),
  })

  return workoutId
}

export async function updateSet(
  setId: number,
  patch: Partial<Pick<WorkoutSet, 'weight' | 'reps' | 'rpe' | 'isCompleted'>>,
): Promise<void> {
  await db.sets.update(setId, patch)
}

export async function addSet(workoutExerciseId: number): Promise<void> {
  const workoutExercise = await db.workoutExercises.get(workoutExerciseId)
  if (!workoutExercise) throw new Error('Упражнение не найдено')

  const sets = await db.sets
    .where('workoutExerciseId')
    .equals(workoutExerciseId)
    .sortBy('setNumber')
  const lastSet = sets[sets.length - 1]

  const weight =
    lastSet && lastSet.weight > 0 ? lastSet.weight : (workoutExercise.targetWeight ?? 0)
  const reps =
    lastSet && lastSet.reps > 0 ? lastSet.reps : (workoutExercise.targetReps ?? DEFAULT_TARGET_REPS)
  const rpe = lastSet?.rpe ?? workoutExercise.targetRpe ?? DEFAULT_RPE

  await db.sets.add({
    workoutExerciseId,
    setNumber: (lastSet?.setNumber ?? 0) + 1,
    weight,
    reps,
    rpe,
    isCompleted: false,
  })
}

export async function deleteSet(setId: number): Promise<void> {
  const target = await db.sets.get(setId)
  if (!target) return

  await db.transaction('rw', db.sets, async () => {
    await db.sets.delete(setId)
    const remaining = await db.sets
      .where('workoutExerciseId')
      .equals(target.workoutExerciseId)
      .sortBy('setNumber')

    for (let index = 0; index < remaining.length; index += 1) {
      const set = remaining[index]
      if (set.id === undefined) continue
      const setNumber = index + 1
      if (set.setNumber !== setNumber) {
        await db.sets.update(set.id, { setNumber })
      }
    }
  })
}

export async function deleteWorkout(workoutId: number): Promise<void> {
  await db.transaction(
    'rw',
    db.workouts,
    db.workoutExercises,
    db.sets,
    async () => {
      const links = await db.workoutExercises.where('workoutId').equals(workoutId).toArray()
      const linkIds = links
        .map((link) => link.id)
        .filter((id): id is number => typeof id === 'number')

      if (linkIds.length > 0) {
        await db.sets.where('workoutExerciseId').anyOf(linkIds).delete()
      }
      await db.workoutExercises.where('workoutId').equals(workoutId).delete()
      await db.workouts.delete(workoutId)
    },
  )
}

export async function deleteWorkoutExercise(workoutExerciseId: number): Promise<void> {
  await db.transaction('rw', db.workoutExercises, db.sets, async () => {
    await db.sets.where('workoutExerciseId').equals(workoutExerciseId).delete()
    await db.workoutExercises.delete(workoutExerciseId)
  })
}

export async function replaceWorkoutExercise(
  workoutExerciseId: number,
  exercise: Exercise,
): Promise<void> {
  if (exercise.id === undefined) throw new Error('Упражнение не найдено')

  const workoutExercise = await db.workoutExercises.get(workoutExerciseId)
  if (!workoutExercise) throw new Error('Упражнение не найдено')

  const session = await getLastExerciseSession(exercise.id, workoutExercise.workoutId)
  const settings = await getSettings()
  const recommendation = session
    ? computeRecommendation(
        session.sets,
        progressionConfig(exercise, settings, session.workoutExercise.targetReps),
      )
    : null

  const targetWeight = recommendation?.weight ?? null
  const targetReps = recommendation?.reps ?? DEFAULT_TARGET_REPS

  await db.transaction('rw', db.workoutExercises, db.sets, async () => {
    await db.sets.where('workoutExerciseId').equals(workoutExerciseId).delete()
    await db.workoutExercises.update(workoutExerciseId, {
      exerciseId: exercise.id,
      targetWeight,
      targetReps,
      targetRepsMin: recommendation?.targetRepsMin ?? exercise.repsMin ?? null,
      targetRepsMax: recommendation?.targetRepsMax ?? exercise.repsMax ?? null,
      targetRpe: DEFAULT_RPE,
      planLabel: null,
    })

    for (let index = 1; index <= DEFAULT_SET_COUNT; index += 1) {
      await db.sets.add({
        workoutExerciseId,
        setNumber: index,
        weight: targetWeight ?? 0,
        reps: targetReps,
        rpe: DEFAULT_RPE,
        isCompleted: false,
      })
    }
  })
}

export async function finishWorkout(workoutId: number): Promise<number> {
  const workout = await db.workouts.get(workoutId)
  if (!workout) throw new Error('Тренировка не найдена')

  if (workout.status === 'completed') return workout.durationSeconds

  const finishedAt = Date.now()
  const parsedDate = Date.parse(workout.date)
  const startedAt =
    workout.startedAt ?? (Number.isFinite(parsedDate) ? parsedDate : finishedAt)
  const durationSeconds = Math.max(0, Math.round((finishedAt - startedAt) / 1000))

  await db.workouts.update(workoutId, {
    status: 'completed',
    completedAt: finishedAt,
    durationSeconds,
    date: new Date(finishedAt).toISOString(),
  })

  return durationSeconds
}

export async function createPowerliftingCycle(input: CycleInput): Promise<string> {
  const values = [input.squat1RM, input.bench1RM, input.deadlift1RM]
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new Error('Укажите корректные значения 1ПМ')
  }

  const planned = await db.workouts.where('status').equals('planned').toArray()
  if (planned.some((workout) => workout.cycleId)) {
    throw new Error('У вас уже есть активный цикл')
  }

  const cyclePlans = buildPowerliftingCycle(input)
  if (cyclePlans.length !== CYCLE_WORKOUTS_COUNT) {
    throw new Error('Не удалось построить цикл')
  }

  const cycleId = makeId()
  const createdAt = nowIso()

  await db.transaction(
    'rw',
    db.exercises,
    db.workouts,
    db.workoutExercises,
    db.sets,
    async () => {
      for (const plan of cyclePlans) {
        const muscleGroup: MuscleGroup =
          plan.lift === 'squat' ? 'legs' : plan.lift === 'bench' ? 'chest' : 'back'
        const exercise = await ensureExerciseByName(plan.exerciseName, muscleGroup, true)

        const workoutId = requireId(
          await db.workouts.add({
            name: plan.name,
            date: createdAt,
            durationSeconds: 0,
            status: 'planned',
            cycleId,
            cycleOrder: plan.cycleOrder,
            week: plan.week,
            day: plan.day,
          }),
          'тренировку цикла',
        )

        const workoutExerciseId = requireId(
          await db.workoutExercises.add({
            workoutId,
            exerciseId: requireId(exercise.id, 'упражнение'),
            order: 0,
            targetWeight: plan.weight,
            targetReps: plan.reps,
            targetRpe: DEFAULT_RPE,
            planLabel: plan.planLabel,
          }),
          'упражнение цикла',
        )

        for (let index = 1; index <= plan.sets; index += 1) {
          await db.sets.add({
            workoutExerciseId,
            setNumber: index,
            weight: plan.weight,
            reps: plan.reps,
            rpe: DEFAULT_RPE,
            isCompleted: false,
          })
        }
      }
    },
  )

  return cycleId
}

export async function deleteCycle(cycleId: string): Promise<void> {
  await db.transaction(
    'rw',
    db.workouts,
    db.workoutExercises,
    db.sets,
    async () => {
      const workouts = await db.workouts.where('cycleId').equals(cycleId).toArray()
      const plannedWorkouts = workouts.filter((workout) => workout.status === 'planned')
      const workoutIds = plannedWorkouts
        .map((workout) => workout.id)
        .filter((id): id is number => typeof id === 'number')
      if (workoutIds.length === 0) return

      const links = await db.workoutExercises
        .where('workoutId')
        .anyOf(workoutIds)
        .toArray()
      const linkIds = links
        .map((link) => link.id)
        .filter((id): id is number => typeof id === 'number')

      if (linkIds.length > 0) {
        await db.sets.where('workoutExerciseId').anyOf(linkIds).delete()
      }
      await db.workoutExercises.where('workoutId').anyOf(workoutIds).delete()
      await db.workouts.where('id').anyOf(workoutIds).delete()
    },
  )
}

export interface ExerciseProgressionPatch {
  repsMin?: number | null
  repsMax?: number | null
  weightStep?: number
  deloadPercent?: number | null
  rpeThreshold?: number | null
}

function normalizeReps(value: number | null | undefined): number | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (!Number.isFinite(value)) throw new Error('Некорректное число повторов')
  const rounded = Math.round(value)
  if (rounded < 1 || rounded > 100) throw new Error('Повторы должны быть от 1 до 100')
  return rounded
}

function normalizeOptionalSetting(
  value: number | null | undefined,
  min: number,
  max: number,
  message: string,
): number | null | undefined {
  if (value === undefined) return undefined
  if (value === null) return null
  if (!Number.isFinite(value) || value < min || value > max) throw new Error(message)
  return value
}

export async function updateExerciseSettings(
  exerciseId: number,
  patch: ExerciseProgressionPatch,
): Promise<void> {
  const exercise = await db.exercises.get(exerciseId)
  if (!exercise) throw new Error('Упражнение не найдено')

  const weightStep = normalizeOptionalSetting(
    patch.weightStep,
    0.5,
    100,
    'Шаг веса должен быть от 0.5 до 100 кг',
  )
  const deloadPercent = normalizeOptionalSetting(
    patch.deloadPercent,
    0,
    50,
    'Откат должен быть от 0 до 50%',
  )
  const rpeThreshold = normalizeOptionalSetting(
    patch.rpeThreshold,
    5,
    10,
    'Порог RPE должен быть от 5 до 10',
  )

  let repsMin = normalizeReps(patch.repsMin)
  let repsMax = normalizeReps(patch.repsMax)
  if (repsMin === undefined) repsMin = exercise.repsMin ?? null
  if (repsMax === undefined) repsMax = exercise.repsMax ?? null

  if (typeof repsMin === 'number' && typeof repsMax === 'number' && repsMin > repsMax) {
    if (patch.repsMin !== undefined && patch.repsMax !== undefined) {
      throw new Error('Нижняя граница повторов больше верхней')
    }
    if (patch.repsMin !== undefined) repsMax = repsMin
    else repsMin = repsMax
  }

  await db.exercises.update(exerciseId, {
    ...(repsMin !== undefined ? { repsMin } : {}),
    ...(repsMax !== undefined ? { repsMax } : {}),
    ...(typeof weightStep === 'number' ? { weightStep } : {}),
    ...(deloadPercent !== undefined ? { deloadPercent } : {}),
    ...(rpeThreshold !== undefined ? { rpeThreshold } : {}),
  })
}

export async function resetAllData(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.exercises,
      db.workouts,
      db.workoutExercises,
      db.sets,
      db.workoutTemplates,
      db.workoutTemplateExercises,
    ],
    async () => {
      await Promise.all([
        db.sets.clear(),
        db.workoutExercises.clear(),
        db.workouts.clear(),
        db.exercises.clear(),
        db.workoutTemplateExercises.clear(),
        db.workoutTemplates.clear(),
      ])
      await db.exercises.bulkAdd(SEED_EXERCISES)
    },
  )
}
