import { ChevronRight } from 'lucide-react'
import type { WorkoutSummary } from '../db/queries'
import {
  formatDurationLabel,
  formatTonnage,
  getDateBadge,
  pluralRu,
} from '../lib/format'

interface WorkoutSummaryItemProps {
  summary: WorkoutSummary
  onClick: () => void
}

export function WorkoutSummaryItem({ summary, onClick }: WorkoutSummaryItemProps) {
  const badge = getDateBadge(summary.workout.date)
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full items-center gap-2.5 rounded-2xl border border-white/[0.055] bg-white/[0.02] p-2.5 text-left transition hover:border-white/[0.1] hover:bg-white/[0.035]"
    >
      <span className="flex w-10 shrink-0 flex-col items-center rounded-xl border border-white/[0.06] bg-white/[0.025] py-1.5">
        <span className="text-[16px] font-semibold leading-none text-zinc-300 tabular-nums">
          {badge.day}
        </span>
        <span className="mt-0.5 text-[7px] font-semibold uppercase tracking-[0.08em] text-zinc-600">
          {badge.month}
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[11.5px] font-medium text-zinc-200">
          {summary.workout.name}
        </span>
        <span className="mt-0.5 block truncate text-[9px] text-zinc-600">
          {summary.exerciseCount}{' '}
          {pluralRu(summary.exerciseCount, [
            'упражнение',
            'упражнения',
            'упражнений',
          ])}{' '}
          · {summary.completedSets}{' '}
          {pluralRu(summary.completedSets, ['подход', 'подхода', 'подходов'])} ·{' '}
          {formatDurationLabel(summary.workout.durationSeconds)}
        </span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-[11.5px] font-semibold text-zinc-300 tabular-nums">
          {formatTonnage(summary.tonnage)}
        </span>
        <span className="block text-[7px] font-medium uppercase tracking-[0.08em] text-zinc-600">
          кг
        </span>
      </span>
      <ChevronRight className="size-3 shrink-0 text-zinc-700" />
    </button>
  )
}
