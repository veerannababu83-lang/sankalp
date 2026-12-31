import {
  BudgetItem,
  DAYS_OF_WEEK,
  DigestSettings,
  Goal,
  LossEntry,
  OwnerPerson,
  TradeEntry,
} from '../types';

export function formatInrExact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(Math.round(safe));
  return `${sign}₹${abs.toLocaleString('en-IN')}`;
}

export function formatInrCompact(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  const abs = Math.abs(safe);
  if (abs >= 10000000) {
    return `${sign}₹${(abs / 10000000).toFixed(2)} crore`;
  }
  if (abs >= 100000) {
    return `${sign}₹${(abs / 100000).toFixed(2)} lakh`;
  }
  return formatInrExact(safe);
}

export function getTodayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMonthKey(now: Date = new Date()): string {
  return getTodayIso(now).slice(0, 7);
}

export function getDaysUntil(targetDate: string, now: Date = new Date()): number | null {
  if (!targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return null;
  const [y, m, d] = targetDate.split('-').map(Number);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const target = new Date(y, m - 1, d).getTime();
  return Math.round((target - start) / 86400000);
}

export interface LossTotals {
  stockLossInr: number;
  rentLossInr: number;
  otherFinancialLossInr: number;
  totalFinancialLossInr: number;
  nonFinancialCount: number;
  totalEntries: number;
}

export function computeLossTotals(losses: LossEntry[]): LossTotals {
  let stockLossInr = 0;
  let rentLossInr = 0;
  let otherFinancialLossInr = 0;
  let nonFinancialCount = 0;

  for (const item of losses) {
    const amount = Number.isFinite(item.amountInr) ? Math.max(0, item.amountInr) : 0;
    if (item.lossType === 'stock') {
      stockLossInr += amount;
    } else if (item.lossType === 'rent') {
      rentLossInr += amount;
    } else if (item.lossType === 'health' || item.lossType === 'relationship') {
      nonFinancialCount += 1;
      if (amount > 0) otherFinancialLossInr += amount;
    } else {
      otherFinancialLossInr += amount;
    }
  }

  return {
    stockLossInr,
    rentLossInr,
    otherFinancialLossInr,
    totalFinancialLossInr: stockLossInr + rentLossInr + otherFinancialLossInr,
    nonFinancialCount,
    totalEntries: losses.length,
  };
}

export interface GoalStats {
  total: number;
  active: number;
  future: number;
  done: number;
  urgentActive: number;
  completionRate: number;
  completedThisWeek: number;
  completedThisMonth: number;
  dueSoon: Goal[];
  byPerson: Record<OwnerPerson, { total: number; active: number; future: number; done: number }>;
}

export function computeGoalStats(goals: Goal[], now: Date = new Date()): GoalStats {
  const byPerson: Record<OwnerPerson, { total: number; active: number; future: number; done: number }> = {
    Satya: { total: 0, active: 0, future: 0, done: 0 },
    Sai: { total: 0, active: 0, future: 0, done: 0 },
    Annapurna: { total: 0, active: 0, future: 0, done: 0 },
    Family: { total: 0, active: 0, future: 0, done: 0 },
    Finance: { total: 0, active: 0, future: 0, done: 0 },
  };

  let active = 0;
  let future = 0;
  let done = 0;
  let urgentActive = 0;
  let completedThisWeek = 0;
  let completedThisMonth = 0;
  const monthKey = getMonthKey(now);
  const weekCutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
  const dueSoon: Goal[] = [];

  for (const g of goals) {
    const bucket = byPerson[g.ownerPerson];
    if (bucket) {
      bucket.total += 1;
      bucket[g.status] += 1;
    }

    if (g.status === 'active') {
      active += 1;
      if (g.priority === 'urgent') urgentActive += 1;
      const days = getDaysUntil(g.targetDate, now);
      if (days !== null && days <= 14) {
        dueSoon.push(g);
      }
    } else if (g.status === 'future') {
      future += 1;
    } else {
      done += 1;
      if (g.completedDate && /^\d{4}-\d{2}-\d{2}$/.test(g.completedDate)) {
        if (g.completedDate.startsWith(monthKey)) {
          completedThisMonth += 1;
        }
        const [y, m, d] = g.completedDate.split('-').map(Number);
        const ts = new Date(y, m - 1, d).getTime();
        if (ts >= weekCutoff) {
          completedThisWeek += 1;
        }
      }
    }
  }

  dueSoon.sort((a, b) => a.targetDate.localeCompare(b.targetDate));
  const total = goals.length;
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

  return {
    total,
    active,
    future,
    done,
    urgentActive,
    completionRate,
    completedThisWeek,
    completedThisMonth,
    dueSoon,
    byPerson,
  };
}

export interface TradeStats {
  totalTrades: number;
  totalInvestedInr: number;
  netProfitLossInr: number;
  winCount: number;
  stopLossCount: number;
  stopLossAdherencePct: number;
  separatedProfitCount: number;
}

export function computeTradeStats(trades: TradeEntry[]): TradeStats {
  let totalInvestedInr = 0;
  let netProfitLossInr = 0;
  let winCount = 0;
  let stopLossCount = 0;
  let separatedProfitCount = 0;

  for (const t of trades) {
    totalInvestedInr += Number.isFinite(t.investedInr) ? t.investedInr : 0;
    netProfitLossInr += Number.isFinite(t.profitLossInr) ? t.profitLossInr : 0;
    if (t.profitLossInr > 0) winCount += 1;
    if (t.stopLossSet) stopLossCount += 1;
    if (t.movedToSeparateAccount) separatedProfitCount += 1;
  }

  const totalTrades = trades.length;
  return {
    totalTrades,
    totalInvestedInr,
    netProfitLossInr,
    winCount,
    stopLossCount,
    stopLossAdherencePct: totalTrades > 0 ? Math.round((stopLossCount / totalTrades) * 100) : 100,
    separatedProfitCount,
  };
}

export interface BudgetStats {
  neededTotalInr: number;
  reviewedTotalInr: number;
  odCheckTotalInr: number;
  unverifiedChecksCount: number;
  gapInr: number;
}

export function computeBudgetStats(items: BudgetItem[]): BudgetStats {
  let neededTotalInr = 0;
  let reviewedTotalInr = 0;
  let odCheckTotalInr = 0;
  let unverifiedChecksCount = 0;

  for (const item of items) {
    const val = Number.isFinite(item.amountInr) ? item.amountInr : 0;
    if (item.bucket === 'needed') {
      neededTotalInr += val;
    } else if (item.bucket === 'reviewed') {
      reviewedTotalInr += val;
    } else {
      odCheckTotalInr += val;
      if (!item.verified) unverifiedChecksCount += 1;
    }
  }

  return {
    neededTotalInr,
    reviewedTotalInr,
    odCheckTotalInr,
    unverifiedChecksCount,
    gapInr: reviewedTotalInr - neededTotalInr,
  };
}

export interface NextDigestSchedule {
  todayName: string;
  isDailyDueToday: boolean;
  isWeeklyDueToday: boolean;
  isMonthlyDueToday: boolean;
  nextDailyLabel: string;
  daysUntilNextDaily: number | null;
}

export function getNextDigestSchedule(now: Date, settings: DigestSettings): NextDigestSchedule {
  const todayIdx = now.getDay();
  const todayName = DAYS_OF_WEEK[todayIdx];
  const activeDays = new Set(settings.dailyDays);
  const isDailyDueToday = settings.dailyEnabled && activeDays.has(todayName);
  const isWeeklyDueToday = settings.weeklyEnabled && settings.weeklyDay === todayName;
  const isMonthlyDueToday = settings.monthlyEnabled && now.getDate() === settings.monthlyDay;

  let daysUntilNextDaily: number | null = null;
  let nextDailyLabel = 'Paused';

  if (settings.dailyEnabled && settings.dailyDays.length > 0) {
    for (let offset = 0; offset < 7; offset++) {
      const candidate = DAYS_OF_WEEK[(todayIdx + offset) % 7];
      if (activeDays.has(candidate)) {
        daysUntilNextDaily = offset;
        nextDailyLabel = offset === 0 ? `Today (${candidate})` : offset === 1 ? `Tomorrow (${candidate})` : candidate;
        break;
      }
    }
  }

  return {
    todayName,
    isDailyDueToday,
    isWeeklyDueToday,
    isMonthlyDueToday,
    nextDailyLabel,
    daysUntilNextDaily,
  };
}

export type DueTone = 'crimson' | 'amber' | 'sky' | 'emerald';

export function isDueByJan10(goal: Goal): boolean {
  if (goal.status !== 'active') return false;
  if (goal.targetDate && /^\d{4}-\d{2}-\d{2}$/.test(goal.targetDate) && goal.targetDate <= '2027-01-10') {
    return true;
  }
  const label = (goal.targetLabel || '').toLowerCase();
  return label.includes('jan 10');
}

export interface DueByBuckets {
  dueByJan10: Goal[];
  upcoming: Goal[];
}

export function computeDueByBuckets(goals: Goal[]): DueByBuckets {
  const priorityOrder = { urgent: 0, high: 1, medium: 2, planned: 3 };
  const dueByJan10: Goal[] = [];
  const upcoming: Goal[] = [];

  for (const goal of goals) {
    if (goal.status === 'done') continue;
    if (isDueByJan10(goal)) {
      dueByJan10.push(goal);
    } else if (goal.targetDate || goal.status === 'future') {
      upcoming.push(goal);
    }
  }

  dueByJan10.sort((a, b) => {
    const pDiff = priorityOrder[a.priority] - priorityOrder[b.priority];
    if (pDiff !== 0) return pDiff;
    return a.ownerPerson.localeCompare(b.ownerPerson);
  });

  upcoming.sort((a, b) => {
    const dateA = a.targetDate || '9999-12-31';
    const dateB = b.targetDate || '9999-12-31';
    if (dateA !== dateB) return dateA.localeCompare(dateB);
    return priorityOrder[a.priority] - priorityOrder[b.priority];
  });

  return { dueByJan10, upcoming };
}

export function getDueColorTone(goal: Goal): DueTone {
  const label = (goal.targetLabel || '').toLowerCase();
  if (isDueByJan10(goal) || goal.priority === 'urgent') {
    return 'crimson';
  }
  if (
    label.includes('feb') ||
    label.includes('this week') ||
    label.includes('this month') ||
    label.includes('pending') ||
    label.includes('priority') ||
    (goal.targetDate && goal.targetDate >= '2027-01-11' && goal.targetDate <= '2027-02-28')
  ) {
    return 'amber';
  }
  if (
    goal.status === 'future' ||
    label.includes('mar') ||
    label.includes('next sem') ||
    label.includes('q2') ||
    label.includes('q3') ||
    (goal.targetDate && goal.targetDate >= '2027-03-01')
  ) {
    return 'sky';
  }
  return 'emerald';
}

export type GoalSection = 'health' | 'work' | 'takecare';

export function getGoalSection(goal: Goal): GoalSection {
  if (goal.category === 'Health') return 'health';
  if (
    goal.category === 'Priority' ||
    goal.category === 'Exam' ||
    goal.category === 'Career' ||
    goal.category === 'Finance'
  ) {
    return 'work';
  }
  return 'takecare';
}


