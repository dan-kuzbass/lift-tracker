import { calculateE1RM, roundToIncrement } from './math'

export type ProgressionScenario = 'progress' | 'hold' | 'deload'

export interface ProgressionSetInput {
  weight: number
  reps: number
  rpe?: number | null
  isCompleted?: boolean
}

export interface ProgressionConfig {
  weightStep?: number
  repsMin?: number | null
  repsMax?: number | null
  deloadPercent?: number | null
  rpeThreshold?: number | null
  neutralRpeHolds?: boolean
  previousTargetReps?: number | null
}

export interface ProgressionRecommendation {
  weight: number
  reps: number
  rpe: number
  scenario: ProgressionScenario
  previousWeight: number
  averageRpe: number | null
  targetReps: number
  targetRepsMin: number | null
  targetRepsMax: number | null
  previousTargetReps: number
  hadMissedReps: boolean
  hadFailure: boolean
  weightStep: number
  repsIncreased: boolean
}

const DEFAULT_WEIGHT_STEP = 2.5
const DEFAULT_DELOAD_PERCENT = 5
const DEFAULT_RPE_THRESHOLD = 8.5

function mostCommon(values: number[]): number | null {
  if (values.length === 0) return null
  const counts = new Map<number, number>()
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  let bestValue: number | null = null
  let bestCount = 0
  for (const [value, count] of counts) {
    if (count > bestCount || (count === bestCount && bestValue !== null && value > bestValue)) {
      bestValue = value
      bestCount = count
    }
  }
  return bestValue
}

function resolveRange(
  repsMin: number | null | undefined,
  repsMax: number | null | undefined,
): { min: number; max: number } | null {
  if (
    typeof repsMin !== 'number' ||
    typeof repsMax !== 'number' ||
    !Number.isFinite(repsMin) ||
    !Number.isFinite(repsMax) ||
    repsMin <= 0 ||
    repsMax <= 0
  ) {
    return null
  }
  const min = Math.max(1, Math.round(repsMin))
  const max = Math.max(min, Math.round(repsMax))
  return { min, max }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function computeRecommendation(
  sets: ProgressionSetInput[],
  config: ProgressionConfig = {},
): ProgressionRecommendation | null {
  const workingSets = sets.filter(
    (set) =>
      set.isCompleted !== false &&
      Number.isFinite(set.weight) &&
      Number.isFinite(set.reps) &&
      set.weight > 0 &&
      set.reps > 0,
  )

  if (workingSets.length === 0) return null

  const step =
    typeof config.weightStep === 'number' && config.weightStep > 0
      ? config.weightStep
      : DEFAULT_WEIGHT_STEP
  const deloadPercent =
    typeof config.deloadPercent === 'number' && Number.isFinite(config.deloadPercent)
      ? Math.min(50, Math.max(0, config.deloadPercent))
      : DEFAULT_DELOAD_PERCENT
  const rpeThreshold =
    typeof config.rpeThreshold === 'number' && config.rpeThreshold > 0
      ? config.rpeThreshold
      : DEFAULT_RPE_THRESHOLD
  const range = resolveRange(config.repsMin, config.repsMax)

  const previousWeight = Math.max(...workingSets.map((set) => set.weight))
  const fallbackReps = mostCommon(workingSets.map((set) => set.reps)) ?? workingSets[0].reps
  const rawTarget =
    typeof config.previousTargetReps === 'number' && config.previousTargetReps > 0
      ? Math.round(config.previousTargetReps)
      : fallbackReps
  const baseTarget = range ? clamp(rawTarget, range.min, range.max) : rawTarget

  const rpeValues = workingSets
    .map((set) => set.rpe)
    .filter((rpe): rpe is number => typeof rpe === 'number' && Number.isFinite(rpe))

  const averageRpe =
    rpeValues.length > 0
      ? Math.round((rpeValues.reduce((sum, rpe) => sum + rpe, 0) / rpeValues.length) * 10) / 10
      : null

  const hadMissedReps = workingSets.some((set) => set.reps < baseTarget)
  const hadFailure = rpeValues.some((rpe) => rpe >= 10)

  let scenario: ProgressionScenario
  let weight: number
  let targetReps = baseTarget
  let repsIncreased = false

  if (hadMissedReps || hadFailure) {
    scenario = 'deload'
    weight =
      deloadPercent > 0
        ? roundToIncrement(previousWeight * (1 - deloadPercent / 100), 2.5)
        : previousWeight
  } else if (averageRpe !== null && averageRpe > rpeThreshold) {
    scenario = 'hold'
    weight = previousWeight
  } else if (
    config.neutralRpeHolds === true &&
    averageRpe !== null &&
    averageRpe >= 8 &&
    averageRpe <= rpeThreshold
  ) {
    scenario = 'hold'
    weight = previousWeight
  } else if (range && range.max > range.min) {
    const hitMax = workingSets.every((set) => set.reps >= range.max)
    if (hitMax) {
      scenario = 'progress'
      weight = Number((previousWeight + step).toFixed(2))
      targetReps = range.min
    } else {
      scenario = 'progress'
      weight = previousWeight
      targetReps = Math.min(baseTarget + 1, range.max)
      repsIncreased = targetReps > baseTarget
    }
  } else {
    scenario = 'progress'
    weight = Number((previousWeight + step).toFixed(2))
  }

  return {
    weight,
    reps: targetReps,
    rpe: 8,
    scenario,
    previousWeight,
    averageRpe,
    targetReps,
    targetRepsMin: range?.min ?? null,
    targetRepsMax: range?.max ?? null,
    previousTargetReps: baseTarget,
    hadMissedReps,
    hadFailure,
    weightStep: step,
    repsIncreased,
  }
}

export function bestE1RM(
  sets: Array<{ weight: number; reps: number; isCompleted?: boolean }>,
): number {
  let best = 0
  for (const set of sets) {
    if (set.isCompleted === false) continue
    const value = calculateE1RM(set.weight, set.reps)
    if (value > best) best = value
  }
  return best
}
