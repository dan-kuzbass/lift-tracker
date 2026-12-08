import { db } from './db'

export type AppMode = 'basic' | 'pro'

export interface AppSettings {
  mode: AppMode
  onboardingDone: boolean
  lastBackupAt: number | null
  neutralRpeHolds: boolean
}

export const DEFAULT_SETTINGS: AppSettings = {
  mode: 'basic',
  onboardingDone: false,
  lastBackupAt: null,
  neutralRpeHolds: false,
}

function isAppMode(value: unknown): value is AppMode {
  return value === 'basic' || value === 'pro'
}

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.settings.toArray()
  const stored = new Map(rows.map((row) => [row.key, row.value]))

  const mode = stored.get('mode')
  const onboardingDone = stored.get('onboardingDone')
  const lastBackupAt = stored.get('lastBackupAt')
  const neutralRpeHolds = stored.get('neutralRpeHolds')

  return {
    mode: isAppMode(mode) ? mode : DEFAULT_SETTINGS.mode,
    onboardingDone:
      typeof onboardingDone === 'boolean' ? onboardingDone : DEFAULT_SETTINGS.onboardingDone,
    lastBackupAt: typeof lastBackupAt === 'number' ? lastBackupAt : null,
    neutralRpeHolds:
      typeof neutralRpeHolds === 'boolean' ? neutralRpeHolds : DEFAULT_SETTINGS.neutralRpeHolds,
  }
}

export async function updateSettings(patch: Partial<AppSettings>): Promise<void> {
  const entries = Object.entries(patch).filter(([, value]) => value !== undefined)
  if (entries.length === 0) return
  await db.settings.bulkPut(entries.map(([key, value]) => ({ key, value })))
}
