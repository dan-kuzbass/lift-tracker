import { useId } from 'react'
import { ArrowRight, ClipboardList, Loader2, Plus, X } from 'lucide-react'
import type { WorkoutTemplateSummary } from '../db/queries'
import { pluralRu } from '../lib/format'
import { Modal } from './ui/Modal'

interface StartWorkoutModalProps {
  open: boolean
  templates: WorkoutTemplateSummary[]
  loading: boolean
  busy: 'empty' | number | null
  onStartEmpty: () => void
  onStartTemplate: (templateId: number) => void
  onCreateTemplate: () => void
  onClose: () => void
}

export function StartWorkoutModal({
  open,
  templates,
  loading,
  busy,
  onStartEmpty,
  onStartTemplate,
  onCreateTemplate,
  onClose,
}: StartWorkoutModalProps) {
  const titleId = useId()
  const disabled = busy !== null

  return (
    <Modal open={open} onClose={disabled ? () => undefined : onClose} labelledBy={titleId}>
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] px-4 pb-3 pt-3">
          <div>
            <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-zinc-600">
              Тренировка
            </p>
            <h2
              id={titleId}
              className="mt-0.5 text-[20px] font-semibold tracking-tight text-white"
            >
              Начать тренировку
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={disabled}
            aria-label="Закрыть"
            className="flex size-8 items-center justify-center rounded-full border border-white/[0.08] text-zinc-500 transition hover:bg-white/5 hover:text-white disabled:opacity-50"
          >
            <X className="size-3.5" />
          </button>
        </div>

        <div className="overflow-y-auto px-4 pb-5 pt-4">
          <button
            type="button"
            onClick={onStartEmpty}
            disabled={disabled}
            className="flex w-full items-center gap-3 rounded-2xl border border-accent/20 bg-accent/[0.06] p-3 text-left transition hover:bg-accent/[0.1] active:scale-[0.997] disabled:opacity-60"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Plus className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-zinc-100">
                Пустая тренировка
              </span>
              <span className="mt-0.5 block text-[9.5px] leading-snug text-zinc-500">
                Любые упражнения, без шаблона
              </span>
            </span>
            {busy === 'empty' ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-accent" />
            ) : (
              <ArrowRight className="size-4 shrink-0 text-accent/70" />
            )}
          </button>

          <div className="mt-5 flex items-center justify-between">
            <h3 className="text-[9px] font-semibold uppercase tracking-[0.16em] text-zinc-600">
              Мои шаблоны
            </h3>
            <button
              type="button"
              onClick={onCreateTemplate}
              disabled={disabled}
              className="text-[10px] font-medium text-accent transition hover:text-accent-strong disabled:opacity-50"
            >
              Создать
            </button>
          </div>

          {loading ? (
            <div className="mt-2 space-y-2">
              {Array.from({ length: 2 }).map((_, index) => (
                <div
                  key={index}
                  className="h-[66px] animate-pulse rounded-2xl border border-white/[0.05] bg-white/[0.025]"
                />
              ))}
            </div>
          ) : templates.length === 0 ? (
            <div className="mt-2 rounded-2xl border border-dashed border-white/[0.09] bg-white/[0.015] px-4 py-6 text-center">
              <ClipboardList className="mx-auto size-5 text-zinc-700" />
              <p className="mt-2 text-[12px] font-medium text-zinc-400">Пока нет шаблонов</p>
              <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">
                Создайте шаблон — упражнения, подходы и веса подтянутся автоматически.
              </p>
              <button
                type="button"
                onClick={onCreateTemplate}
                disabled={disabled}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-accent/20 bg-accent/[0.08] px-3 py-2 text-[11px] font-semibold text-accent transition hover:bg-accent/[0.13] disabled:opacity-50"
              >
                <Plus className="size-3" />
                Создать шаблон
              </button>
            </div>
          ) : (
            <div className="mt-2 space-y-2">
              {templates.map(({ template, exerciseCount }) => {
                const templateId = template.id
                if (templateId === undefined) return null
                return (
                  <button
                    key={templateId}
                    type="button"
                    onClick={() => onStartTemplate(templateId)}
                    disabled={disabled}
                    className="flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3 text-left transition hover:border-white/[0.12] hover:bg-white/[0.04] active:scale-[0.997] disabled:opacity-60"
                  >
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.03] text-zinc-400">
                      <ClipboardList className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold text-zinc-100">
                        {template.name}
                      </span>
                      <span className="mt-0.5 block text-[9.5px] leading-snug text-zinc-500">
                        {exerciseCount}{' '}
                        {pluralRu(exerciseCount, [
                          'упражнение',
                          'упражнения',
                          'упражнений',
                        ])}{' '}
                        · подходы и веса с прошлого раза
                      </span>
                    </span>
                    {busy === templateId ? (
                      <Loader2 className="size-4 shrink-0 animate-spin text-accent" />
                    ) : (
                      <ArrowRight className="size-4 shrink-0 text-zinc-600" />
                    )}
                  </button>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
