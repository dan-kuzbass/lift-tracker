import { useId } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Dumbbell, History, TrendingUp, Trophy, X } from 'lucide-react'
import { getExerciseAnalytics } from '../db/analytics'
import {
  formatDateShort,
  formatRpe,
  formatTonnage,
  formatWeight,
  pluralRu,
} from '../lib/format'
import { MUSCLE_GROUP_LABELS } from '../types'
import { LineChart } from './ui/Charts'
import { Modal } from './ui/Modal'

interface ExerciseAnalyticsModalProps {
  exerciseId: number | null
  onClose: () => void
}

export function ExerciseAnalyticsModal({
  exerciseId,
  onClose,
}: ExerciseAnalyticsModalProps) {
  const titleId = useId()
  const analytics = useLiveQuery(
    async () => (exerciseId === null ? null : getExerciseAnalytics(exerciseId)),
    [exerciseId],
  )

  const history = analytics?.history ?? []
  const chartPoints = history.slice(-12).map((point) => ({
    label: formatDateShort(point.date),
    value: Math.round(point.bestE1RM * 10) / 10,
  }))
  const reversed = [...history].reverse()
  const prCount = history.filter((point) => point.isPr).length

  return (
    <Modal open={exerciseId !== null} onClose={onClose} labelledBy={titleId}>
      <div className="relative flex max-h-[92dvh] flex-col">
        <div className="shrink-0 border-b border-white/[0.06] px-4 pb-4 pt-3">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
          {analytics ? (
            <>
              <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
                {MUSCLE_GROUP_LABELS[analytics.exercise.muscleGroup]} ·{' '}
                {analytics.exercise.isCompound ? 'базовое' : 'изолированное'}
              </p>
              <h2
                id={titleId}
                className="mt-1.5 pr-8 text-[22px] font-semibold leading-tight tracking-[-0.025em] text-white"
              >
                {analytics.exercise.name}
              </h2>
              <p className="mt-1 text-[10px] text-zinc-500">
                Прогресс силы по завершённым тренировкам
              </p>
            </>
          ) : (
            <h2 id={titleId} className="pr-8 text-xl font-semibold text-white">
              Аналитика упражнения
            </h2>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="absolute right-4 top-10 flex size-9 items-center justify-center rounded-full border border-white/10 text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),20px)] pt-4">
          {analytics === undefined ? (
            <div className="space-y-3">
              <div className="h-20 animate-pulse rounded-2xl bg-white/[0.04]" />
              <div className="h-40 animate-pulse rounded-2xl bg-white/[0.04]" />
              <div className="h-28 animate-pulse rounded-2xl bg-white/[0.04]" />
            </div>
          ) : analytics === null ? (
            <p className="py-10 text-center text-sm text-zinc-500">Упражнение не найдено</p>
          ) : history.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.012] px-5 py-10 text-center">
              <History className="size-5 text-zinc-700" />
              <p className="mt-2 text-[12px] font-medium text-zinc-400">Пока нет данных</p>
              <p className="mt-1 max-w-[260px] text-[10px] leading-relaxed text-zinc-600">
                Закройте хотя бы один подход в этом упражнении — здесь появится динамика
                e1RM и история сессий.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <TrendingUp className="size-3.5 text-accent/70" />
                  <div className="mt-2 text-[13px] font-semibold text-zinc-100 tabular-nums">
                    {formatWeight(analytics.bestE1RM)}
                  </div>
                  <div className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-zinc-600">
                    лучший e1RM, кг
                  </div>
                </div>
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <Dumbbell className="size-3.5 text-zinc-500" />
                  <div className="mt-2 text-[13px] font-semibold text-zinc-100 tabular-nums">
                    {formatWeight(analytics.bestWeight)}
                  </div>
                  <div className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-zinc-600">
                    лучший вес, кг
                  </div>
                </div>
                <div className="rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3">
                  <Trophy className="size-3.5 text-zinc-500" />
                  <div className="mt-2 text-[13px] font-semibold text-zinc-100 tabular-nums">
                    {prCount}
                  </div>
                  <div className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-zinc-600">
                    рекордов
                  </div>
                </div>
              </div>

              <div className="mt-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                      e1RM по тренировкам
                    </p>
                    <p className="mt-1 text-[10px] text-zinc-600">
                      Оценка 1ПМ по формуле Эпли
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-white/[0.06] bg-white/[0.03] px-2 py-1 text-[9px] text-zinc-500">
                    {history.length}{' '}
                    {pluralRu(history.length, ['сессия', 'сессии', 'сессий'])}
                  </span>
                </div>
                <LineChart
                  points={chartPoints}
                  ariaLabel={`Динамика e1RM упражнения ${analytics.exercise.name}`}
                  formatValue={(value) => `${formatWeight(value)} кг`}
                  className="mt-1"
                />
                <div className="flex items-center justify-between border-t border-white/[0.05] pt-2 text-[9px] text-zinc-600">
                  <span>Последние {chartPoints.length} из {history.length}</span>
                  <span>
                    Тоннаж всего{' '}
                    <span className="font-semibold text-zinc-400 tabular-nums">
                      {formatTonnage(analytics.totalTonnage)} кг
                    </span>
                  </span>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between">
                <h3 className="text-[13px] font-semibold text-zinc-200">История</h3>
                <span className="text-[9px] text-zinc-600">от новых к старым</span>
              </div>

              <div className="mt-2 space-y-1.5">
                {reversed.map((point) => (
                  <div
                    key={`${point.workoutId}-${point.timestamp}`}
                    className="flex items-center gap-2.5 rounded-2xl border border-white/[0.055] bg-white/[0.02] px-3 py-2.5"
                  >
                    <div className="w-12 shrink-0">
                      <div className="text-[10.5px] font-semibold text-zinc-200">
                        {formatDateShort(point.date)}
                      </div>
                      <div className="mt-0.5 text-[8px] text-zinc-600">
                        {point.sets}{' '}
                        {pluralRu(point.sets, ['подход', 'подхода', 'подходов'])}
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11.5px] font-medium text-zinc-200 tabular-nums">
                        {formatWeight(point.topWeight)} кг × {point.topReps}
                      </div>
                      <div className="mt-0.5 truncate text-[9px] text-zinc-600">
                        {formatTonnage(point.tonnage)} кг
                        {point.averageRpe !== null
                          ? ` · RPE ${formatRpe(point.averageRpe)}`
                          : ''}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-[12px] font-semibold text-accent tabular-nums">
                        {formatWeight(point.bestE1RM)}
                      </div>
                      <div className="text-[7px] font-medium uppercase tracking-[0.08em] text-zinc-600">
                        e1RM
                      </div>
                    </div>
                    {point.isPr ? (
                      <span
                        title="Личный рекорд по e1RM"
                        className="flex shrink-0 items-center gap-0.5 rounded-full border border-amber-300/20 bg-amber-300/[0.08] px-1.5 py-0.5 text-[8px] font-semibold text-amber-200"
                      >
                        <Trophy className="size-2.5" />
                        PR
                      </span>
                    ) : (
                      <span className="w-[34px] shrink-0" />
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </Modal>
  )
}
