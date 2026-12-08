import { useEffect, useId, useState } from 'react'
import { Check, Dumbbell, Loader2, Plus, Trash2, X } from 'lucide-react'
import {
  createWorkoutTemplate,
  updateWorkoutTemplate,
  type WorkoutTemplateDraftExercise,
} from '../db/actions'
import { getWorkoutTemplateDetails } from '../db/queries'
import type { AppMode } from '../db/settings'
import type { Exercise } from '../types'
import { MUSCLE_GROUP_LABELS } from '../types'
import { ExercisePickerModal } from './ExercisePickerModal'
import { Modal } from './ui/Modal'
import { NumberStepper } from './ui/NumberStepper'
import { useToast } from './ui/Toast'

interface TemplateEditorModalProps {
  open: boolean
  mode: AppMode
  templateId?: number
  onClose: () => void
}

interface DraftExercise {
  exercise: Exercise
  sets: number
  reps: number
  repsMin: number | null
  repsMax: number | null
}

export function TemplateEditorModal({
  open,
  mode,
  templateId,
  onClose,
}: TemplateEditorModalProps) {
  const titleId = useId()
  const { showToast } = useToast()
  const isEditing = templateId !== undefined
  const [name, setName] = useState('')
  const [items, setItems] = useState<DraftExercise[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [loading, setLoading] = useState(isEditing)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open || templateId === undefined) return

    let cancelled = false

    getWorkoutTemplateDetails(templateId)
      .then((details) => {
        if (cancelled) return
        if (!details) {
          setError('Шаблон не найден')
          return
        }
        setName(details.template.name)
        setItems(
          details.exercises.map((item) => ({
            exercise: item.exercise,
            sets: item.sets,
            reps: item.reps,
            repsMin: item.repsMin,
            repsMax: item.repsMax,
          })),
        )
      })
      .catch(() => {
        if (!cancelled) setError('Не удалось загрузить шаблон')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [open, templateId])

  const excludeExerciseIds = items
    .map((item) => item.exercise.id)
    .filter((id): id is number => typeof id === 'number')

  const handleAddExercise = (exercise: Exercise) => {
    setItems((current) => {
      if (current.some((item) => item.exercise.id === exercise.id)) return current
      return [
        ...current,
        { exercise, sets: 3, reps: 5, repsMin: null, repsMax: null },
      ]
    })
    setPickerOpen(false)
    setError(null)
  }

  const updateItem = (
    index: number,
    patch: Partial<Pick<DraftExercise, 'sets' | 'reps' | 'repsMin' | 'repsMax'>>,
  ) => {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, ...patch } : item,
      ),
    )
  }

  const handleSave = async () => {
    const trimmed = name.trim()
    if (trimmed.length < 2) {
      setError('Введите название шаблона')
      return
    }

    const exercises: WorkoutTemplateDraftExercise[] = []
    for (const item of items) {
      const exerciseId = item.exercise.id
      if (exerciseId === undefined) continue
      if (mode === 'pro') {
        const repsMin = Math.max(1, Math.round(item.repsMin ?? item.reps))
        const repsMax = Math.max(repsMin, Math.round(item.repsMax ?? repsMin))
        exercises.push({
          exerciseId,
          sets: item.sets,
          reps: repsMin,
          repsMin,
          repsMax,
        })
      } else {
        exercises.push({ exerciseId, sets: item.sets, reps: item.reps })
      }
    }

    if (exercises.length === 0) {
      setError('Добавьте хотя бы одно упражнение')
      return
    }

    setSaving(true)
    setError(null)
    try {
      if (templateId !== undefined) {
        await updateWorkoutTemplate(templateId, { name: trimmed, exercises })
        showToast('Шаблон обновлён', 'success')
      } else {
        await createWorkoutTemplate({ name: trimmed, exercises })
        showToast('Шаблон создан', 'success')
      }
      onClose()
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : isEditing
            ? 'Не удалось сохранить шаблон'
            : 'Не удалось создать шаблон',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Modal open={open} onClose={onClose} labelledBy={titleId}>
        <div className="flex max-h-[92dvh] flex-col">
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] px-4 pb-3 pt-3">
            <div>
              <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-zinc-600">
                Шаблоны
              </p>
              <h2
                id={titleId}
                className="mt-0.5 text-[20px] font-semibold tracking-tight text-white"
              >
                {isEditing ? 'Редактировать шаблон' : 'Новый шаблон'}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть"
              className="flex size-8 items-center justify-center rounded-full border border-white/[0.08] text-zinc-500 transition hover:bg-white/5 hover:text-white"
            >
              <X className="size-3.5" />
            </button>
          </div>

          <div className="overflow-y-auto px-4 pb-5 pt-4">
            {loading ? (
              <div className="flex flex-col items-center gap-3 py-16 text-zinc-600">
                <Loader2 className="size-5 animate-spin" />
                <span className="text-[11px]">Загружаем шаблон…</span>
              </div>
            ) : (
              <>
                <label className="block">
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                    Название шаблона
                  </span>
                  <input
                    type="text"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value)
                      setError(null)
                    }}
                    placeholder="Например, Верх A"
                    maxLength={60}
                    className="mt-2 h-11 w-full rounded-xl border border-white/[0.08] bg-white/[0.035] px-3 text-[16px] text-zinc-100 outline-none transition placeholder:text-zinc-600 focus:border-accent/35"
                  />
                </label>

                <div className="mt-5 flex items-center justify-between">
                  <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-zinc-500">
                    Упражнения
                  </span>
                  <span className="text-[9px] text-zinc-600">{items.length}</span>
                </div>

                {items.length === 0 ? (
                  <div className="mt-2 rounded-2xl border border-dashed border-white/[0.09] bg-white/[0.015] px-4 py-6 text-center text-[11px] leading-relaxed text-zinc-600">
                    Добавьте упражнения. Подходы и веса подтянутся из последней тренировки
                    по этому шаблону.
                  </div>
                ) : (
                  <div className="mt-2 space-y-2">
                    {items.map((item, index) => (
                      <div
                        key={item.exercise.id ?? index}
                        className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3"
                      >
                        <div className="flex items-start gap-2">
                          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-accent/15 bg-accent/[0.06] text-accent/80">
                            <Dumbbell className="size-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[13px] font-medium text-zinc-100">
                              {item.exercise.name}
                            </div>
                            <div className="mt-0.5 text-[9px] text-zinc-600">
                              {MUSCLE_GROUP_LABELS[item.exercise.muscleGroup]} ·{' '}
                              {item.exercise.isCompound ? 'базовое' : 'изолированное'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setItems((current) =>
                                current.filter((_, itemIndex) => itemIndex !== index),
                              )
                            }
                            aria-label={`Удалить ${item.exercise.name} из шаблона`}
                            title="Удалить упражнение"
                            className="flex size-7 shrink-0 items-center justify-center rounded-lg text-red-400/80 transition hover:bg-red-400/10 hover:text-red-300 active:scale-90"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>

                        <div className="mt-2.5 flex items-end gap-3">
                          <label className="flex flex-col gap-1">
                            <span className="text-[8px] font-medium uppercase tracking-[0.12em] text-zinc-600">
                              Подходы
                            </span>
                            <div className="w-[72px]">
                              <NumberStepper
                                value={item.sets}
                                onChange={(value) => updateItem(index, { sets: value })}
                                step={1}
                                min={1}
                                max={20}
                                integer
                                dense
                                ariaLabel={`Подходы: ${item.exercise.name}`}
                              />
                            </div>
                          </label>
                          {mode === 'pro' ? (
                            <>
                              <label className="flex flex-col gap-1">
                                <span className="text-[8px] font-medium uppercase tracking-[0.12em] text-zinc-600">
                                  От
                                </span>
                                <div className="w-[72px]">
                                  <NumberStepper
                                    value={item.repsMin ?? item.reps}
                                    onChange={(value) => {
                                      const repsMin = Math.max(1, Math.round(value))
                                      const repsMax = Math.max(
                                        repsMin,
                                        item.repsMax ?? item.repsMin ?? item.reps,
                                      )
                                      updateItem(index, { repsMin, repsMax })
                                    }}
                                    step={1}
                                    min={1}
                                    max={100}
                                    integer
                                    dense
                                    ariaLabel={`Минимум повторов: ${item.exercise.name}`}
                                  />
                                </div>
                              </label>
                              <label className="flex flex-col gap-1">
                                <span className="text-[8px] font-medium uppercase tracking-[0.12em] text-zinc-600">
                                  До
                                </span>
                                <div className="w-[72px]">
                                  <NumberStepper
                                    value={item.repsMax ?? item.repsMin ?? item.reps}
                                    onChange={(value) => {
                                      const repsMax = Math.max(1, Math.round(value))
                                      const repsMin = Math.min(
                                        repsMax,
                                        item.repsMin ?? item.reps,
                                      )
                                      updateItem(index, { repsMin, repsMax })
                                    }}
                                    step={1}
                                    min={1}
                                    max={100}
                                    integer
                                    dense
                                    ariaLabel={`Максимум повторов: ${item.exercise.name}`}
                                  />
                                </div>
                              </label>
                            </>
                          ) : (
                            <label className="flex flex-col gap-1">
                              <span className="text-[8px] font-medium uppercase tracking-[0.12em] text-zinc-600">
                                Повторы
                              </span>
                              <div className="w-[72px]">
                                <NumberStepper
                                  value={item.reps}
                                  onChange={(value) => updateItem(index, { reps: value })}
                                  step={1}
                                  min={1}
                                  max={100}
                                  integer
                                  dense
                                  ariaLabel={`Повторы: ${item.exercise.name}`}
                                />
                              </div>
                            </label>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/[0.09] py-2.5 text-[11px] font-medium text-zinc-500 transition hover:border-white/[0.15] hover:bg-white/[0.02] hover:text-zinc-300"
                >
                  <Plus className="size-3" />
                  Добавить упражнение
                </button>

                {error ? (
                  <p className="mt-3 rounded-lg border border-red-400/15 bg-red-400/[0.06] px-3 py-2 text-[11px] text-red-200">
                    {error}
                  </p>
                ) : null}
              </>
            )}
          </div>

          <div className="shrink-0 border-t border-white/[0.06] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || loading}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent py-3.5 text-sm font-semibold text-black transition hover:bg-accent-strong active:scale-[0.99] disabled:opacity-60"
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : isEditing ? (
                <Check className="size-4" />
              ) : (
                <Plus className="size-4" />
              )}
              {isEditing ? 'Сохранить' : 'Создать шаблон'}
            </button>
          </div>
        </div>
      </Modal>

      {pickerOpen ? (
        <ExercisePickerModal
          open
          title="Добавить в шаблон"
          excludeExerciseIds={excludeExerciseIds}
          onSelect={handleAddExercise}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}
    </>
  )
}
