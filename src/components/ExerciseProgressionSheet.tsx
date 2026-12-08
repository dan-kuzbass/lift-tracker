import { useId, useState } from 'react'
import { Loader2, Settings2, X } from 'lucide-react'
import { updateExerciseSettings } from '../db/actions'
import type { Exercise } from '../types'
import { Modal } from './ui/Modal'
import { NumberStepper } from './ui/NumberStepper'
import { useToast } from './ui/Toast'

interface ExerciseProgressionSheetProps {
  open: boolean
  exercise: Exercise
  onClose: () => void
}

export function ExerciseProgressionSheet({
  open,
  exercise,
  onClose,
}: ExerciseProgressionSheetProps) {
  const titleId = useId()
  const { showToast } = useToast()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [repsMin, setRepsMin] = useState(exercise.repsMin ?? 8)
  const [repsMax, setRepsMax] = useState(exercise.repsMax ?? exercise.repsMin ?? 12)
  const [weightStep, setWeightStep] = useState(exercise.weightStep)
  const [deloadPercent, setDeloadPercent] = useState(exercise.deloadPercent ?? 5)
  const [rpeThreshold, setRpeThreshold] = useState(exercise.rpeThreshold ?? 8.5)

  const handleSave = async () => {
    if (exercise.id === undefined) return
    setSaving(true)
    setError(null)
    try {
      await updateExerciseSettings(exercise.id, {
        repsMin,
        repsMax,
        weightStep,
        deloadPercent,
        rpeThreshold,
      })
      showToast('Настройки прогрессии сохранены', 'success')
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось сохранить настройки')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} labelledBy={titleId}>
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] px-4 pb-3 pt-3">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.2em] text-accent/70">
              <Settings2 className="size-3" />
              Pro · прогрессия
            </p>
            <h2
              id={titleId}
              className="mt-1 truncate text-xl font-semibold tracking-tight text-white"
            >
              {exercise.name}
            </h2>
            <p className="mt-1 text-[10px] text-zinc-500">
              Диапазон повторов и правила изменения веса
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть"
            className="flex size-9 shrink-0 items-center justify-center rounded-full border border-white/10 text-zinc-400 transition hover:bg-white/5 hover:text-white"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 pb-5 pt-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                Повторы от
              </span>
              <NumberStepper
                value={repsMin}
                onChange={(value) => {
                  const next = Math.max(1, Math.round(value))
                  setRepsMin(next)
                  setRepsMax((current) => Math.max(current, next))
                }}
                step={1}
                min={1}
                max={100}
                integer
                ariaLabel={`Минимум повторов: ${exercise.name}`}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-[9px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                Повторы до
              </span>
              <NumberStepper
                value={repsMax}
                onChange={(value) => {
                  const next = Math.max(1, Math.round(value))
                  setRepsMax(next)
                  setRepsMin((current) => Math.min(current, next))
                }}
                step={1}
                min={1}
                max={100}
                integer
                ariaLabel={`Максимум повторов: ${exercise.name}`}
              />
            </label>
          </div>

          <div className="mt-4 space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-zinc-200">Шаг веса</p>
                <p className="mt-0.5 text-[9px] leading-relaxed text-zinc-600">
                  Насколько прибавить, когда диапазон закрыт
                </p>
              </div>
              <div className="w-[96px] shrink-0">
                <NumberStepper
                  value={weightStep}
                  onChange={setWeightStep}
                  step={0.5}
                  min={0.5}
                  max={100}
                  dense
                  ariaLabel={`Шаг веса: ${exercise.name}`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-zinc-200">Откат при недоборе</p>
                <p className="mt-0.5 text-[9px] leading-relaxed text-zinc-600">
                  Процент снижения веса. 0% — удержать вес
                </p>
              </div>
              <div className="w-[96px] shrink-0">
                <NumberStepper
                  value={deloadPercent}
                  onChange={setDeloadPercent}
                  step={1}
                  min={0}
                  max={50}
                  integer
                  dense
                  ariaLabel={`Откат при недоборе: ${exercise.name}`}
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-zinc-200">Порог удержания</p>
                <p className="mt-0.5 text-[9px] leading-relaxed text-zinc-600">
                  Средний RPE выше — вес остаётся прежним
                </p>
              </div>
              <div className="w-[96px] shrink-0">
                <NumberStepper
                  value={rpeThreshold}
                  onChange={setRpeThreshold}
                  step={0.5}
                  min={5}
                  max={10}
                  dense
                  ariaLabel={`Порог RPE: ${exercise.name}`}
                />
              </div>
            </div>
          </div>

          {error ? (
            <p className="mt-3 rounded-lg border border-red-400/15 bg-red-400/[0.06] px-3 py-2 text-[11px] text-red-200">
              {error}
            </p>
          ) : null}
        </div>

        <div className="shrink-0 border-t border-white/[0.06] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-sm font-semibold text-black transition hover:bg-accent-strong active:scale-[0.99] disabled:opacity-60"
          >
            {saving ? <Loader2 className="size-4 animate-spin" /> : null}
            Сохранить
          </button>
        </div>
      </div>
    </Modal>
  )
}
