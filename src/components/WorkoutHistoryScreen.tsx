import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, Dumbbell, History, TrendingUp } from 'lucide-react'
import { getMuscleGroupVolume, getWeeklyTonnage } from '../db/analytics'
import { getRecentWorkoutSummaries } from '../db/queries'
import { formatDateShort, formatTonnage, pluralRu } from '../lib/format'
import { MUSCLE_GROUP_LABELS, type MuscleGroup } from '../types'
import { BarChart } from './ui/Charts'
import { WorkoutDetailsModal } from './WorkoutDetailsModal'
import { WorkoutSummaryItem } from './WorkoutSummaryItem'

interface WorkoutHistoryScreenProps {
  onBack: () => void
}

const muscleBarStyles: Record<MuscleGroup, string> = {
  legs: 'bg-accent',
  chest: 'bg-sky-400',
  back: 'bg-violet-400',
  shoulders: 'bg-amber-400',
  arms: 'bg-rose-400',
}

export function WorkoutHistoryScreen({ onBack }: WorkoutHistoryScreenProps) {
  const [detailsWorkoutId, setDetailsWorkoutId] = useState<number | null>(null)
  const workouts = useLiveQuery(() => getRecentWorkoutSummaries(), [])
  const weekly = useLiveQuery(() => getWeeklyTonnage(8), [])
  const muscleVolume = useLiveQuery(() => getMuscleGroupVolume(30), [])

  const hasWeekly = weekly?.some((bucket) => bucket.workouts > 0) ?? false
  const weeklyPoints = (weekly ?? []).map((bucket) => ({
    label: formatDateShort(new Date(bucket.weekStart).toISOString()),
    value: bucket.tonnage,
  }))
  const muscleTotal = muscleVolume?.reduce((sum, bucket) => sum + bucket.tonnage, 0) ?? 0
  const activeMuscles = (muscleVolume ?? []).filter((bucket) => bucket.tonnage > 0)

  return (
    <div className="min-h-dvh bg-[#0a0e13]">
      <header className="sticky top-0 z-30 bg-[#0a0e13]/88 backdrop-blur-xl">
        <div className="safe-top flex items-center gap-2.5 px-3 pb-2 min-[400px]:px-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="Назад"
            className="flex size-10 shrink-0 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.025] text-zinc-400 transition hover:bg-white/[0.05] hover:text-zinc-100"
          >
            <ArrowLeft className="size-[17px]" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-zinc-600">
              Журнал
            </p>
            <h1 className="mt-0.5 text-[20px] font-semibold leading-none tracking-[-0.02em] text-white">
              История тренировок
            </h1>
          </div>
          {workouts && workouts.length > 0 ? (
            <span className="shrink-0 pb-0.5 text-[9px] text-zinc-600">
              {workouts.length}{' '}
              {pluralRu(workouts.length, ['тренировка', 'тренировки', 'тренировок'])}
            </span>
          ) : null}
        </div>
      </header>

      <main className="px-3 pb-8 pt-3 min-[400px]:px-4">
        {hasWeekly ? (
          <div className="mb-3 rounded-3xl border border-white/[0.06] bg-white/[0.02] p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                  Аналитика
                </p>
                <h2 className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-zinc-100">
                  <TrendingUp className="size-3.5 text-accent/80" />
                  Тоннаж по неделям
                </h2>
              </div>
              <span className="shrink-0 rounded-full border border-white/[0.06] bg-white/[0.03] px-2 py-1 text-[9px] text-zinc-500">
                8 недель
              </span>
            </div>
            <BarChart
              points={weeklyPoints}
              ariaLabel="Тоннаж по неделям за последние 8 недель"
              formatValue={(value) => `${formatTonnage(value)} кг`}
              className="mt-2"
            />
          </div>
        ) : weekly === undefined ? (
          <div className="mb-3 h-[188px] animate-pulse rounded-3xl border border-white/[0.05] bg-white/[0.02]" />
        ) : null}

        {activeMuscles.length > 0 ? (
          <div className="mb-4 rounded-3xl border border-white/[0.06] bg-white/[0.02] p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                  Аналитика
                </p>
                <h2 className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-zinc-100">
                  <Dumbbell className="size-3.5 text-accent/80" />
                  Объём по мышцам
                </h2>
              </div>
              <span className="shrink-0 rounded-full border border-white/[0.06] bg-white/[0.03] px-2 py-1 text-[9px] text-zinc-500">
                30 дней
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {activeMuscles.map((bucket) => (
                <div key={bucket.muscleGroup}>
                  <div className="flex items-center justify-between gap-3 text-[9.5px]">
                    <span className="font-medium text-zinc-300">
                      {MUSCLE_GROUP_LABELS[bucket.muscleGroup]}
                    </span>
                    <span className="text-zinc-600 tabular-nums">
                      {formatTonnage(bucket.tonnage)} кг · {Math.round(bucket.share * 100)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/[0.055]">
                    <div
                      className={`h-full rounded-full ${muscleBarStyles[bucket.muscleGroup]}`}
                      style={{ width: `${Math.max(3, bucket.share * 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 border-t border-white/[0.05] pt-2 text-[9px] text-zinc-600">
              Всего{' '}
              <span className="font-medium text-zinc-400 tabular-nums">
                {formatTonnage(muscleTotal)} кг
              </span>{' '}
              тоннажа за последние 30 дней
            </p>
          </div>
        ) : null}

        <div className="space-y-1.5">
          {workouts === undefined ? (
            <>
              {Array.from({ length: 5 }).map((_, index) => (
                <div
                  key={index}
                  className="h-[62px] animate-pulse rounded-2xl border border-white/[0.05] bg-white/[0.02]"
                />
              ))}
            </>
          ) : workouts.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.012] px-5 py-12 text-center">
              <History className="size-5 text-zinc-700" />
              <p className="mt-2 text-[12px] font-medium text-zinc-400">История пока пуста</p>
              <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">
                Завершённые тренировки появятся здесь.
              </p>
            </div>
          ) : (
            workouts.map((summary) => (
              <WorkoutSummaryItem
                key={summary.workout.id}
                summary={summary}
                onClick={() =>
                  summary.workout.id !== undefined && setDetailsWorkoutId(summary.workout.id)
                }
              />
            ))
          )}
        </div>
      </main>

      <WorkoutDetailsModal
        workoutId={detailsWorkoutId}
        onClose={() => setDetailsWorkoutId(null)}
      />
    </div>
  )
}
