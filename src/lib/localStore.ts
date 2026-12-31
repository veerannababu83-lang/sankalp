import {
  INITIAL_BUDGET_ITEMS,
  INITIAL_GOALS,
  INITIAL_LOSSES,
  getDefaultDigestSettings,
} from '../data/initialPlan';
import {
  BudgetItem,
  DigestLog,
  DigestSettings,
  Goal,
  LossEntry,
  TradeEntry,
} from '../types';

const KEYS = {
  goals: 'sankalpa_v1_goals',
  losses: 'sankalpa_v1_losses',
  trades: 'sankalpa_v1_trades',
  budget: 'sankalpa_v1_budget',
  settings: 'sankalpa_v1_settings',
  logs: 'sankalpa_v1_digest_logs',
} as const;

export const LOCAL_OWNER_ID = 'local';

function readJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted contexts
  }
}

export interface LocalWorkspaceState {
  goals: Goal[];
  losses: LossEntry[];
  trades: TradeEntry[];
  budgetItems: BudgetItem[];
  settings: DigestSettings;
  digestLogs: DigestLog[];
}

export function loadLocalWorkspace(): LocalWorkspaceState {
  const savedGoals = readJson<Goal[]>(KEYS.goals);
  const savedLosses = readJson<LossEntry[]>(KEYS.losses);
  const savedTrades = readJson<TradeEntry[]>(KEYS.trades);
  const savedBudget = readJson<BudgetItem[]>(KEYS.budget);
  const savedSettings = readJson<DigestSettings>(KEYS.settings);
  const savedLogs = readJson<DigestLog[]>(KEYS.logs);

  const goals: Goal[] =
    savedGoals !== null
      ? savedGoals
      : INITIAL_GOALS.map((g) => ({ ...g, ownerId: LOCAL_OWNER_ID }));
  const losses: LossEntry[] =
    savedLosses !== null
      ? savedLosses
      : INITIAL_LOSSES.map((l) => ({ ...l, ownerId: LOCAL_OWNER_ID }));
  const trades: TradeEntry[] = savedTrades ?? [];
  const budgetItems: BudgetItem[] =
    savedBudget !== null
      ? savedBudget
      : INITIAL_BUDGET_ITEMS.map((b) => ({ ...b, ownerId: LOCAL_OWNER_ID }));
  const settings: DigestSettings =
    savedSettings ?? getDefaultDigestSettings(LOCAL_OWNER_ID, true);
  const digestLogs: DigestLog[] = savedLogs ?? [];

  if (savedGoals === null) writeJson(KEYS.goals, goals);
  if (savedLosses === null) writeJson(KEYS.losses, losses);
  if (savedBudget === null) writeJson(KEYS.budget, budgetItems);
  if (savedSettings === null) writeJson(KEYS.settings, settings);

  return { goals, losses, trades, budgetItems, settings, digestLogs };
}

export function saveLocalGoals(goals: Goal[]): void {
  writeJson(KEYS.goals, goals);
}

export function saveLocalLosses(losses: LossEntry[]): void {
  writeJson(KEYS.losses, losses);
}

export function saveLocalTrades(trades: TradeEntry[]): void {
  writeJson(KEYS.trades, trades);
}

export function saveLocalBudgetItems(items: BudgetItem[]): void {
  writeJson(KEYS.budget, items);
}

export function saveLocalSettings(settings: DigestSettings): void {
  writeJson(KEYS.settings, settings);
}

export function saveLocalDigestLogs(logs: DigestLog[]): void {
  writeJson(KEYS.logs, logs);
}
