import { ArrowDownRight, ArrowUpRight, Minus, Trophy } from 'lucide-react'
import type { WeeklySummary } from '../db/analytics'
import { DAY_MS } from '../lib/analytics'
import { formatDateShort, formatTonnage, formatWeight, pluralRu } from '../lib/format'

interface WeeklySummaryCardProps {
  summary: WeeklySummary
}

export function WeeklySummaryCard({ summary }: WeeklySummaryCardProps) {
  const { current, previous, recentPrs } = summary
  const hasData = current.workouts > 0 || previous.workouts > 0 || recentPrs.length > 0
  if (!hasData) return null

  const delta =
    previous.tonnage > 0
      ? Math.round(((current.tonnage - previous.tonnage) / previous.tonnage) * 100)
      : null
  const range = `${formatDateShort(new Date(current.weekStart).toISOString())} — ${formatDateShort(
    new Date(current.weekEnd - DAY_MS).toISOString(),
  )}`
  const visiblePrs = recentPrs.slice(0, 3)
  const extraPrs = recentPrs.length - visiblePrs.length

  return (
    <section className="mt-5">
      <div className="relative overflow-hidden rounded-[26px] border border-white/[0.07] bg-[linear-gradient(135deg,rgba(255,255,255,0.035),rgba(255,255,255,0.012))] p-4">
        <div className="pointer-events-none absolute -right-12 -top-14 size-36 rounded-full bg-accent/[0.05] blur-2xl" />
        <div className="relative">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                Эта неделя
              </p>
              <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-zinc-100">
                Сводка
              </h2>
            </div>
            <span className="shrink-0 pb-0.5 text-[9px] text-zinc-600">{range}</span>
          </div>

          <div className="mt-3 grid grid-cols-3 divide-x divide-white/[0.055] overflow-hidden rounded-2xl border border-white/[0.06] bg-[#080c10]/40">
            <div className="px-3 py-2.5">
              <div className="text-[15px] font-semibold leading-none text-zinc-100 tabular-nums">
                {current.workouts}
              </div>
              <div className="mt-1 text-[8px] font-medium uppercase tracking-[0.12em] text-zinc-600">
                {pluralRu(current.workouts, ['тренировка', 'тренировки', 'тренировок'])}
              </div>
            </div>
            <div className="px-3 py-2.5">
              <div className="text-[15px] font-semibold leading-none text-zinc-100 tabular-nums">
                {formatTonnage(current.tonnage)}
              </div>
              <div className="mt-1 text-[8px] font-medium uppercase tracking-[0.12em] text-zinc-600">
                кг тоннаж
              </div>
            </div>
            <div className="px-3 py-2.5">
              <div className="text-[15px] font-semibold leading-none text-zinc-100 tabular-nums">
                {current.sets}
              </div>
              <div className="mt-1 text-[8px] font-medium uppercase tracking-[0.12em] text-zinc-600">
                {pluralRu(current.sets, ['подход', 'подхода', 'подходов'])}
              </div>
            </div>
          </div>

          <div className="mt-2.5 flex items-center gap-1.5 text-[9px]">
            {delta === null ? (
              current.workouts > 0 ? (
                <span className="text-zinc-500">Первая активная неделя с данными</span>
              ) : (
                <span className="text-zinc-600">Начните тренировку — сводка обновится</span>
              )
            ) : (
              <>
                <span
                  className={`inline-flex items-center gap-0.5 font-semibold ${
                    delta > 0
                      ? 'text-emerald-300'
                      : delta < 0
                        ? 'text-amber-300'
                        : 'text-zinc-400'
                  }`}
                >
                  {delta > 0 ? (
                    <ArrowUpRight className="size-3" />
                  ) : delta < 0 ? (
                    <ArrowDownRight className="size-3" />
                  ) : (
                    <Minus className="size-3" />
                  )}
                  {delta > 0 ? '+' : ''}
                  {delta}%
                </span>
                <span className="text-zinc-600">тоннажа к прошлой неделе</span>
              </>
            )}
          </div>

          {recentPrs.length > 0 ? (
            <div className="mt-3 border-t border-white/[0.06] pt-3">
              <div className="flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.14em] text-amber-200/80">
                <Trophy className="size-3" />
                Рекорды за 7 дней
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {visiblePrs.map((pr) => (
                  <span
                    key={pr.exerciseId}
                    title={`${pr.exerciseName} · ${formatWeight(pr.weight)} кг × ${pr.reps} · ${formatDateShort(pr.date)}`}
                    className="inline-flex max-w-full items-center gap-1 rounded-full border border-amber-300/15 bg-amber-300/[0.055] px-2 py-1 text-[9px] text-amber-100/90"
                  >
                    <Trophy className="size-2.5 shrink-0 text-amber-300/80" />
                    <span className="max-w-[140px] truncate">{pr.exerciseName}</span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatWeight(pr.weight)} кг
                    </span>
                  </span>
                ))}
                {extraPrs > 0 ? (
                  <span className="inline-flex items-center rounded-full border border-white/[0.07] bg-white/[0.02] px-2 py-1 text-[9px] text-zinc-500">
                    +{extraPrs}
                  </span>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
