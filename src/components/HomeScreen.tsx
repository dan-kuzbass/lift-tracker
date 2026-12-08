import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import {
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  CircleSlash2,
  ClipboardList,
  Download,
  Dumbbell,
  History,
  Loader2,
  Lock,
  Pencil,
  Plus,
  Settings,
  Smartphone,
  Trash2,
  Trophy,
} from 'lucide-react'
import {
  deleteCycle,
  deleteWorkoutTemplate,
  startBaseTemplateWorkout,
  startEmptyWorkout,
  startPlannedWorkout,
  startWorkoutFromTemplate,
} from '../db/actions'
import { getWeeklySummary } from '../db/analytics'
import {
  getActiveCycleInfo,
  getCompletedWorkoutCount,
  getCompletedWorkoutCountSince,
  getRecentWorkoutSummaries,
  getWorkoutTemplateSummaries,
} from '../db/queries'
import { getSettings, updateSettings, type AppMode } from '../db/settings'
import { CYCLE_WEEK_LABELS } from '../lib/cycle'
import { formatHomeDate, formatWeight, pluralRu } from '../lib/format'
import { usePwaInstall } from '../hooks/usePwaInstall'
import type { WorkoutTemplate } from '../types'
import { CycleSetupModal } from './CycleSetupModal'
import { OnboardingModal } from './OnboardingModal'
import { SettingsModal } from './SettingsModal'
import { StartWorkoutModal } from './StartWorkoutModal'
import { TemplateEditorModal } from './TemplateEditorModal'
import { WeeklySummaryCard } from './WeeklySummaryCard'
import { WorkoutDetailsModal } from './WorkoutDetailsModal'
import { WorkoutSummaryItem } from './WorkoutSummaryItem'
import { Brand } from './ui/Brand'
import { ConfirmDialog } from './ui/ConfirmDialog'
import { useToast } from './ui/Toast'

type BusyAction = 'base' | 'cycle' | 'delete-cycle' | null

interface HomeScreenProps {
  onShowHistory: () => void
}

export function HomeScreen({ onShowHistory }: HomeScreenProps) {
  const { showToast } = useToast()
  const { canInstall, isInstalled, isIos, promptInstall } = usePwaInstall()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [cycleSetupOpen, setCycleSetupOpen] = useState(false)
  const [detailsWorkoutId, setDetailsWorkoutId] = useState<number | null>(null)
  const [cycleDeleteOpen, setCycleDeleteOpen] = useState(false)
  const [startOpen, setStartOpen] = useState(false)
  const [templateEditor, setTemplateEditor] = useState<{ templateId?: number } | null>(null)
  const [templateToDelete, setTemplateToDelete] = useState<WorkoutTemplate | null>(null)
  const [deletingTemplate, setDeletingTemplate] = useState(false)
  const [busy, setBusy] = useState<BusyAction>(null)
  const [startBusy, setStartBusy] = useState<'empty' | number | null>(null)
  const [installing, setInstalling] = useState(false)

  const recentWorkouts = useLiveQuery(() => getRecentWorkoutSummaries(5), [])
  const historyCount = useLiveQuery(() => getCompletedWorkoutCount(), [])
  const settings = useLiveQuery(() => getSettings(), [])
  const workoutsSinceBackup = useLiveQuery(
    async () =>
      settings === undefined
        ? undefined
        : getCompletedWorkoutCountSince(settings.lastBackupAt),
    [settings],
  )
  const cycle = useLiveQuery(() => getActiveCycleInfo(), [])
  const templateSummaries = useLiveQuery(() => getWorkoutTemplateSummaries(), [])
  const weeklySummary = useLiveQuery(() => getWeeklySummary(), [])

  const handleStartEmpty = async () => {
    if (startBusy !== null) return
    setStartBusy('empty')
    try {
      await startEmptyWorkout()
      setStartOpen(false)
    } catch {
      showToast('Не удалось начать тренировку', 'error')
    } finally {
      setStartBusy(null)
    }
  }

  const handleStartTemplate = async (templateId: number) => {
    if (startBusy !== null) return
    setStartBusy(templateId)
    try {
      await startWorkoutFromTemplate(templateId)
      setStartOpen(false)
      showToast('Тренировка начата', 'success')
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : 'Не удалось начать тренировку',
        'error',
      )
    } finally {
      setStartBusy(null)
    }
  }

  const handleDeleteTemplate = async () => {
    if (templateToDelete?.id === undefined || deletingTemplate) return
    setDeletingTemplate(true)
    try {
      await deleteWorkoutTemplate(templateToDelete.id)
      setTemplateToDelete(null)
      showToast('Шаблон удалён')
    } catch {
      showToast('Не удалось удалить шаблон', 'error')
    } finally {
      setDeletingTemplate(false)
    }
  }

  const handleStartBase = async () => {
    if (busy !== null) return
    setBusy('base')
    try {
      await startBaseTemplateWorkout()
    } catch {
      showToast('Не удалось запустить шаблон', 'error')
    } finally {
      setBusy(null)
    }
  }

  const handleStartCycleWorkout = async () => {
    if (busy !== null || cycle?.nextWorkout?.id === undefined) return
    setBusy('cycle')
    try {
      await startPlannedWorkout(cycle.nextWorkout.id)
    } catch {
      showToast('Не удалось начать тренировку цикла', 'error')
    } finally {
      setBusy(null)
    }
  }

  const handleDeleteCycle = async () => {
    if (!cycle || busy !== null) return
    setBusy('delete-cycle')
    try {
      await deleteCycle(cycle.cycleId)
      setCycleDeleteOpen(false)
      showToast('Цикл прерван. Завершённые тренировки остались в истории.')
    } catch {
      showToast('Не удалось прервать цикл', 'error')
    } finally {
      setBusy(null)
    }
  }

  const handleInstall = async () => {
    if (isInstalled) return
    if (canInstall) {
      setInstalling(true)
      try {
        const outcome = await promptInstall()
        if (outcome === 'accepted') showToast('Приложение установлено', 'success')
      } catch {
        showToast('Не удалось установить приложение', 'error')
      } finally {
        setInstalling(false)
      }
      return
    }
    setSettingsOpen(true)
  }

  const handleOnboardingComplete = async (mode: AppMode) => {
    try {
      await updateSettings({ onboardingDone: true, mode })
    } catch {
      showToast('Не удалось сохранить настройки', 'error')
    }
  }

  const firstSet = cycle?.nextSets[0]
  const cycleSetsInfo =
    firstSet && cycle
      ? `${cycle.nextSets.length} × ${firstSet.reps} · ${formatWeight(firstSet.weight)} кг`
      : null
  const nextWeekLabel =
    cycle?.nextWorkout?.week !== undefined ? CYCLE_WEEK_LABELS[cycle.nextWorkout.week] : null
  const showInstallBanner = !isInstalled && (canInstall || isIos) && !settingsOpen
  const showBackupBanner = (workoutsSinceBackup ?? 0) >= 10
  const showOnboarding = settings !== undefined && !settings.onboardingDone

  return (
    <div className="min-h-dvh bg-[#0a0e13]">
      <header className="sticky top-0 z-30 bg-[#0a0e13]/88 backdrop-blur-xl">
        <div className="safe-top flex items-center justify-between px-3 pb-2 min-[400px]:px-4">
          <Brand />
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Настройки"
            className="flex size-10 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.025] text-zinc-500 transition hover:bg-white/[0.05] hover:text-zinc-200"
          >
            <Settings className="size-[17px]" />
          </button>
        </div>
      </header>

      <main className="px-3 pt-4 min-[400px]:px-4">
        <p className="text-[8px] font-semibold uppercase tracking-[0.2em] text-zinc-600">
          {formatHomeDate()}
        </p>
        <h1 className="mt-2 text-[31px] font-semibold leading-none tracking-[-0.045em] text-white">
          Тренировка
        </h1>
        <p className="mt-2.5 max-w-[300px] text-[12px] leading-relaxed text-zinc-500">
          Записывай подходы. Следующий вес посчитается сам — по двойной прогрессии и RPE.
        </p>

        <button
          type="button"
          onClick={() => setStartOpen(true)}
          disabled={busy !== null || startBusy !== null}
          className="group relative mt-5 flex w-full items-center gap-3 overflow-hidden rounded-[26px] bg-accent p-3.5 text-left text-black shadow-[0_18px_50px_rgba(211,249,95,0.13)] transition hover:bg-accent-strong active:scale-[0.995] disabled:opacity-70"
        >
          <span className="pointer-events-none absolute -right-8 -top-12 size-36 rounded-full border border-black/[0.06]" />
          <span className="pointer-events-none absolute -right-3 -top-5 size-20 rounded-full border border-black/[0.05]" />
          <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-black/[0.1] text-black">
            <Plus className="size-5" strokeWidth={2.6} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-semibold leading-tight">
              Начать тренировку
            </span>
            <span className="mt-1 block text-[10px] font-medium text-black/55">
              Пустая или из шаблона
            </span>
          </span>
          <ArrowUpRight className="size-4 shrink-0 text-black/55 transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </button>

        {weeklySummary ? <WeeklySummaryCard summary={weeklySummary} /> : null}

        {cycle ? (
          <section className="mt-5">
            <div className="relative overflow-hidden rounded-[28px] border border-accent/20 bg-[linear-gradient(140deg,rgba(211,249,95,0.09),rgba(211,249,95,0.02)_52%,transparent)] p-4">
              <div className="pointer-events-none absolute -right-14 -top-16 size-40 rounded-full bg-accent/[0.07] blur-2xl" />
              <div className="relative">
                <div className="flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[8px] font-semibold uppercase tracking-[0.18em] text-accent/80">
                    <span className="live-dot size-1.5 rounded-full bg-accent" />
                    Активный цикл
                  </span>
                  <button
                    type="button"
                    onClick={() => setCycleDeleteOpen(true)}
                    disabled={busy !== null}
                    className="text-[9px] font-medium text-red-300/80 underline-offset-4 transition hover:text-red-200 hover:underline disabled:opacity-50"
                  >
                    Прервать
                  </button>
                </div>

                <div className="mt-2.5 flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-[18px] font-semibold tracking-[-0.02em] text-white">
                      Пауэрлифтинг
                    </h2>
                    <p className="mt-0.5 text-[10px] text-zinc-500">
                      4-недельный силовой цикл
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-[19px] font-semibold leading-none text-zinc-200 tabular-nums">
                      {cycle.completedCount}
                      <span className="text-[11px] text-zinc-600"> / {cycle.total}</span>
                    </div>
                    <div className="mt-1 text-[8px] uppercase tracking-[0.12em] text-zinc-600">
                      завершено
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex gap-1">
                  {Array.from({ length: cycle.total }).map((_, index) => (
                    <span
                      key={index}
                      className={`h-1 flex-1 rounded-full ${
                        index < cycle.completedCount
                          ? 'bg-accent/80'
                          : index === cycle.completedCount
                            ? 'bg-accent/25'
                            : 'bg-white/[0.06]'
                      }`}
                    />
                  ))}
                </div>

                {cycle.nextWorkout ? (
                  <div className="mt-3 flex items-center gap-2.5 rounded-2xl border border-white/[0.07] bg-[#080c10]/50 p-2.5">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-zinc-400">
                      <Trophy className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[8px] font-medium uppercase tracking-[0.15em] text-zinc-600">
                        Следующая тренировка
                      </div>
                      <div className="mt-0.5 truncate text-[12px] font-semibold text-zinc-200">
                        {cycle.nextWorkout.name}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[9px] text-zinc-500">
                        {cycleSetsInfo ? <span>{cycleSetsInfo}</span> : null}
                        {nextWeekLabel ? (
                          <>
                            <span className="text-zinc-700">·</span>
                            <span>{nextWeekLabel}</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleStartCycleWorkout()}
                      disabled={busy !== null}
                      aria-label="Начать тренировку цикла"
                      className="flex h-8 shrink-0 items-center gap-1 rounded-xl bg-accent px-2.5 text-[10px] font-semibold text-black transition hover:bg-accent-strong disabled:opacity-60"
                    >
                      {busy === 'cycle' ? (
                        <Loader2 className="size-3 animate-spin" />
                      ) : (
                        <ArrowRight className="size-3" />
                      )}
                      Начать
                    </button>
                  </div>
                ) : (
                  <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/[0.07] bg-[#080c10]/50 p-3 text-[11px] text-zinc-500">
                    <CircleSlash2 className="size-4" />
                    В цикле не осталось запланированных тренировок
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : null}

        <section className="mt-6">
          <div className="flex items-end justify-between px-0.5">
            <div>
              <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                Программы
              </p>
              <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-zinc-100">
                Шаблоны
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setTemplateEditor({})}
              disabled={busy !== null || startBusy !== null}
              className="flex items-center gap-1 pb-0.5 text-[10px] font-medium text-accent transition hover:text-accent-strong disabled:opacity-50"
            >
              <Plus className="size-3" />
              Создать
            </button>
          </div>

          <div className="mt-2.5 space-y-2">
            {templateSummaries === undefined ? (
              <div className="h-[66px] animate-pulse rounded-3xl border border-white/[0.05] bg-white/[0.02]" />
            ) : templateSummaries.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-white/[0.08] bg-white/[0.012] px-4 py-5 text-center text-[10px] leading-relaxed text-zinc-600">
                Своих шаблонов пока нет. Создайте шаблон — упражнения и веса подтянутся из
                прошлой тренировки.
              </div>
            ) : (
              templateSummaries.map(({ template, exerciseCount }) => {
                const templateId = template.id
                return (
                  <div
                    key={templateId ?? template.name}
                    className="flex items-center gap-2 rounded-3xl border border-white/[0.07] bg-white/[0.025] p-3 transition hover:border-white/[0.12] hover:bg-white/[0.04]"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (templateId !== undefined) void handleStartTemplate(templateId)
                      }}
                      disabled={busy !== null || startBusy !== null}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left disabled:opacity-60"
                    >
                      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-accent/15 bg-accent/[0.06] text-accent">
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
                          · веса с прошлого раза
                        </span>
                      </span>
                      <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/[0.07] text-zinc-600">
                        {startBusy === templateId ? (
                          <Loader2 className="size-3.5 animate-spin" />
                        ) : (
                          <ChevronRight className="size-3.5" />
                        )}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (templateId !== undefined) setTemplateEditor({ templateId })
                      }}
                      disabled={templateId === undefined || deletingTemplate}
                      aria-label={`Редактировать шаблон ${template.name}`}
                      title="Редактировать шаблон"
                      className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-zinc-400 transition hover:bg-white/[0.07] hover:text-zinc-200 disabled:opacity-50"
                    >
                      <Pencil className="size-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setTemplateToDelete(template)}
                      disabled={deletingTemplate}
                      aria-label={`Удалить шаблон ${template.name}`}
                      title="Удалить шаблон"
                      className="flex size-8 shrink-0 items-center justify-center rounded-xl border border-red-400/20 bg-red-400/[0.06] text-red-300 transition hover:bg-red-400/[0.12] hover:text-red-200 disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                )
              })
            )}

            <button
              type="button"
              onClick={() => void handleStartBase()}
              disabled={busy !== null}
              className="group flex w-full items-center gap-3 rounded-3xl border border-white/[0.07] bg-white/[0.025] p-3 text-left transition hover:border-white/[0.12] hover:bg-white/[0.04] active:scale-[0.997] disabled:opacity-60"
            >
              <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-accent/15 bg-accent/[0.06] text-accent">
                <Dumbbell className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12px] font-semibold text-zinc-100">
                  База: Присед + Жим
                </span>
                <span className="mt-0.5 block text-[9.5px] leading-snug text-zinc-500">
                  Свободный режим · двойная прогрессия
                </span>
              </span>
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/[0.07] text-zinc-600 transition group-hover:border-white/[0.12] group-hover:text-zinc-300">
                {busy === 'base' ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <ChevronRight className="size-3.5" />
                )}
              </span>
            </button>

            {cycle === null ? (
              <button
                type="button"
                onClick={() => setCycleSetupOpen(true)}
                disabled={busy !== null}
                className="group flex w-full items-center gap-3 rounded-3xl border border-white/[0.07] bg-white/[0.025] p-3 text-left transition hover:border-white/[0.12] hover:bg-white/[0.04] active:scale-[0.997] disabled:opacity-60"
              >
                <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border border-white/[0.07] bg-white/[0.035] text-zinc-400">
                  <Trophy className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12px] font-semibold text-zinc-100">
                    Пауэрлифтинг
                  </span>
                  <span className="mt-0.5 block text-[9.5px] leading-snug text-zinc-500">
                    4-недельный цикл · 12 тренировок от 1ПМ
                  </span>
                </span>
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-white/[0.07] text-zinc-600 transition group-hover:border-white/[0.12] group-hover:text-zinc-300">
                  <ChevronRight className="size-3.5" />
                </span>
              </button>
            ) : null}
          </div>
        </section>

        <section className="mt-6">
          <div className="flex items-end justify-between px-0.5">
            <div>
              <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
                Журнал
              </p>
              <h2 className="mt-1 text-[15px] font-semibold tracking-tight text-zinc-100">
                Последние тренировки
              </h2>
            </div>
            {recentWorkouts && recentWorkouts.length > 0 ? (
              <span className="pb-0.5 text-[9px] text-zinc-700">
                {recentWorkouts.length} из истории
              </span>
            ) : null}
          </div>

          <div className="mt-2.5 space-y-1.5">
            {recentWorkouts === undefined ? (
              <>
                {Array.from({ length: 3 }).map((_, index) => (
                  <div
                    key={index}
                    className="h-[62px] animate-pulse rounded-2xl border border-white/[0.05] bg-white/[0.02]"
                  />
                ))}
              </>
            ) : recentWorkouts.length === 0 ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed border-white/[0.08] bg-white/[0.012] px-5 py-8 text-center">
                <History className="size-5 text-zinc-700" />
                <p className="mt-2 text-[12px] font-medium text-zinc-400">История пока пуста</p>
                <p className="mt-1 text-[10px] leading-relaxed text-zinc-600">
                  Завершённые тренировки появятся здесь. Начните с пустой сессии или шаблона.
                </p>
              </div>
            ) : (
              recentWorkouts.map((summary) => (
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

          {(historyCount ?? 0) > 5 ? (
            <button
              type="button"
              onClick={onShowHistory}
              className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.02] py-2.5 text-[10px] font-medium text-zinc-500 transition hover:border-white/[0.12] hover:bg-white/[0.035] hover:text-zinc-300"
            >
              Показать больше
              <ChevronRight className="size-3" />
            </button>
          ) : null}
        </section>

        {showBackupBanner ? (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-amber-400/15 bg-amber-400/[0.04] p-3 text-left transition hover:bg-amber-400/[0.07]"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-amber-400/15 bg-amber-400/[0.06] text-amber-300">
              <Download className="size-4" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-amber-100">
                Пора сделать бэкап
              </span>
              <span className="mt-0.5 block text-[9px] text-amber-200/60">
                {workoutsSinceBackup} {pluralRu(workoutsSinceBackup ?? 0, [
                  'тренировка',
                  'тренировки',
                  'тренировок',
                ])}{' '}
                с последней копии. Сохраните историю в JSON.
              </span>
            </span>
            <span className="shrink-0 rounded-full border border-amber-400/20 bg-amber-400/[0.08] px-2 py-1 text-[8px] font-semibold uppercase tracking-wide text-amber-200/80">
              Бэкап
            </span>
          </button>
        ) : null}

        {showInstallBanner ? (
          <button
            type="button"
            onClick={() => void handleInstall()}
            disabled={installing}
            className="mt-5 flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.02] p-3 text-left transition hover:bg-white/[0.035] disabled:opacity-60"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.07] bg-white/[0.03] text-zinc-400">
              {installing ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Smartphone className="size-4" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] font-medium text-zinc-300">
                Установить «Подход» на экран Домой
              </span>
              <span className="mt-0.5 block text-[9px] text-zinc-600">
                Открывайте без интернета как обычное приложение
              </span>
            </span>
            <span className="rounded-full border border-accent/20 bg-accent/[0.06] px-2 py-1 text-[8px] font-semibold uppercase tracking-wide text-accent/70">
              PWA
            </span>
          </button>
        ) : null}

        <div className="mt-7 flex items-center justify-center gap-1.5 pb-8 text-[9px] text-zinc-700">
          <Lock className="size-3" />
          Данные хранятся только на этом устройстве
        </div>
      </main>

      {showOnboarding ? (
        <OnboardingModal
          open
          onComplete={(mode) => void handleOnboardingComplete(mode)}
        />
      ) : null}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <CycleSetupModal open={cycleSetupOpen} onClose={() => setCycleSetupOpen(false)} />
      <WorkoutDetailsModal
        workoutId={detailsWorkoutId}
        onClose={() => setDetailsWorkoutId(null)}
      />

      <StartWorkoutModal
        open={startOpen}
        templates={templateSummaries ?? []}
        loading={templateSummaries === undefined}
        busy={startBusy}
        onStartEmpty={() => void handleStartEmpty()}
        onStartTemplate={(templateId) => void handleStartTemplate(templateId)}
        onCreateTemplate={() => {
          setStartOpen(false)
          setTemplateEditor({})
        }}
        onClose={() => setStartOpen(false)}
      />

      {templateEditor ? (
        <TemplateEditorModal
          key={templateEditor.templateId ?? 'new'}
          open
          mode={settings?.mode ?? 'basic'}
          templateId={templateEditor.templateId}
          onClose={() => setTemplateEditor(null)}
        />
      ) : null}

      <ConfirmDialog
        open={templateToDelete !== null}
        title="Удалить шаблон?"
        description={
          templateToDelete
            ? `«${templateToDelete.name}» будет удалён. Завершённые тренировки останутся в истории.`
            : undefined
        }
        confirmLabel="Удалить"
        tone="danger"
        busy={deletingTemplate}
        onConfirm={() => void handleDeleteTemplate()}
        onClose={() => setTemplateToDelete(null)}
      />

      <ConfirmDialog
        open={cycleDeleteOpen}
        title="Прервать силовой цикл?"
        description="Запланированные тренировки будут удалены. Завершённые — останутся в истории. Текущий прогресс цикла остановится."
        confirmLabel="Прервать"
        tone="danger"
        busy={busy === 'delete-cycle'}
        onConfirm={() => void handleDeleteCycle()}
        onClose={() => setCycleDeleteOpen(false)}
      />
    </div>
  )
}
