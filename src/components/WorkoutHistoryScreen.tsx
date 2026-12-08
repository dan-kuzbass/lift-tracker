import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ArrowLeft, History } from 'lucide-react'
import { getRecentWorkoutSummaries } from '../db/queries'
import { pluralRu } from '../lib/format'
import { WorkoutDetailsModal } from './WorkoutDetailsModal'
import { WorkoutSummaryItem } from './WorkoutSummaryItem'

interface WorkoutHistoryScreenProps {
  onBack: () => void
}

export function WorkoutHistoryScreen({ onBack }: WorkoutHistoryScreenProps) {
  const [detailsWorkoutId, setDetailsWorkoutId] = useState<number | null>(null)
  const workouts = useLiveQuery(() => getRecentWorkoutSummaries(), [])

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
