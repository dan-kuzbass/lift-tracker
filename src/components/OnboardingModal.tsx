import { useId, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Dumbbell,
  Gauge,
  Plus,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react'
import type { AppMode } from '../db/settings'
import { RPE_CHOICES } from '../types'
import { Modal } from './ui/Modal'

interface OnboardingModalProps {
  open: boolean
  onComplete: (mode: AppMode) => void
}

const STEP_LABELS = ['Шаг 1 из 3', 'Шаг 2 из 3', 'Шаг 3 из 3']

const workflowSteps = [
  {
    icon: Plus,
    title: 'Начните тренировку',
    text: 'Выберите шаблон или пустую тренировку — упражнения и прошлые веса подтянутся сами.',
  },
  {
    icon: Check,
    title: 'Запишите подход',
    text: 'Введите вес и повторы, укажите усилие и отметьте подход галочкой.',
  },
  {
    icon: TrendingUp,
    title: 'Смотрите на цель',
    text: 'Приложение рассчитает следующий вес по прошлой тренировке и вашей оценке усилия.',
  },
]

export function OnboardingModal({ open, onComplete }: OnboardingModalProps) {
  const titleId = useId()
  const [step, setStep] = useState(0)
  const [mode, setMode] = useState<AppMode>('basic')
  const isLast = step === STEP_LABELS.length - 1

  const stepTitle =
    step === 0 ? 'Как вести тренировку' : step === 1 ? 'Как оценивать усилие' : 'Выберите режим'

  return (
    <Modal open={open} onClose={() => onComplete('basic')} labelledBy={titleId}>
      <div className="flex max-h-[92dvh] flex-col">
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/[0.06] px-4 pb-3 pt-3">
          <div>
            <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-accent/70">
              {STEP_LABELS[step]}
            </p>
            <h2
              id={titleId}
              className="mt-0.5 text-[20px] font-semibold tracking-tight text-white"
            >
              {stepTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onComplete('basic')}
            aria-label="Закрыть знакомство"
            className="flex size-8 items-center justify-center rounded-full border border-white/[0.08] text-zinc-500 transition hover:bg-white/5 hover:text-white"
          >
            <X className="size-3.5" />
          </button>
        </div>

        <div className="flex shrink-0 gap-1 px-4 pt-3">
          {STEP_LABELS.map((label, index) => (
            <span
              key={label}
              className={`h-1 flex-1 rounded-full ${
                index <= step ? 'bg-accent/80' : 'bg-white/[0.08]'
              }`}
            />
          ))}
        </div>

        <div className="overflow-y-auto px-4 pb-5 pt-4">
          {step === 0 ? (
            <div className="space-y-2.5">
              {workflowSteps.map((item, index) => (
                <div
                  key={item.title}
                  className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent/15 bg-accent/[0.06] text-accent">
                    <item.icon className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-zinc-100">
                      {index + 1}. {item.title}
                    </div>
                    <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">{item.text}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {step === 1 ? (
            <div>
              <div className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.025] p-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent/15 bg-accent/[0.06] text-accent">
                  <Gauge className="size-4" />
                </span>
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-zinc-100">
                    RPE — запас повторов до отказа
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                    Оцените, сколько повторов ещё оставалось в запасе. Оценка не обязательна,
                    но с ней следующий вес точнее.
                  </p>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                {RPE_CHOICES.map((choice) => (
                  <div
                    key={choice.value}
                    className="flex flex-col items-center justify-center gap-0.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-2 py-2.5 text-center"
                  >
                    <span className="text-[13px] font-semibold text-zinc-200">
                      {choice.label}
                    </span>
                    <span className="text-[9px] leading-tight text-zinc-500">
                      RPE {choice.value} · {choice.reserve}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setMode('basic')}
                aria-pressed={mode === 'basic'}
                className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${
                  mode === 'basic'
                    ? 'border-accent/40 bg-accent/[0.08]'
                    : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.035]'
                }`}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent/15 bg-accent/[0.06] text-accent">
                  <Dumbbell className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-zinc-100">Базовый</span>
                    {mode === 'basic' ? (
                      <Check className="size-4 text-accent" />
                    ) : null}
                  </span>
                  <span className="mt-1 block text-[10px] leading-relaxed text-zinc-500">
                    Для тех, кто ходит в зал: простое ведение, автопрогрессия с разумными
                    настройками.
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setMode('pro')}
                aria-pressed={mode === 'pro'}
                className={`flex w-full items-start gap-3 rounded-2xl border p-3 text-left transition ${
                  mode === 'pro'
                    ? 'border-accent/40 bg-accent/[0.08]'
                    : 'border-white/[0.07] bg-white/[0.02] hover:bg-white/[0.035]'
                }`}
              >
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-accent/15 bg-accent/[0.06] text-accent">
                  <Trophy className="size-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center justify-between gap-2">
                    <span className="text-[12px] font-semibold text-zinc-100">Pro</span>
                    {mode === 'pro' ? <Check className="size-4 text-accent" /> : null}
                  </span>
                  <span className="mt-1 block text-[10px] leading-relaxed text-zinc-500">
                    Для пауэрлифтинга: диапазоны повторов и тонкая настройка прогрессии. Всё
                    можно поменять позже в настройках.
                  </span>
                </span>
              </button>
            </div>
          ) : null}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-white/[0.06] px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3">
          <button
            type="button"
            onClick={() => {
              if (step === 0) {
                onComplete('basic')
              } else {
                setStep((current) => current - 1)
              }
            }}
            className="flex items-center gap-1.5 rounded-xl px-2 py-2 text-[11px] font-medium text-zinc-500 transition hover:text-zinc-200"
          >
            {step === 0 ? (
              'Пропустить'
            ) : (
              <>
                <ArrowLeft className="size-3.5" />
                Назад
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              if (isLast) {
                onComplete(mode)
              } else {
                setStep((current) => current + 1)
              }
            }}
            className="flex items-center gap-2 rounded-2xl bg-accent px-5 py-3 text-[13px] font-semibold text-black transition hover:bg-accent-strong active:scale-[0.99]"
          >
            {isLast ? 'Начать' : 'Далее'}
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </Modal>
  )
}
