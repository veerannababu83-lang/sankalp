export type OwnerPerson = 'Satya' | 'Sai' | 'Annapurna' | 'Family' | 'Finance';

export type GoalCategory =
  | 'Priority'
  | 'Exam'
  | 'Career'
  | 'Health'
  | 'Household'
  | 'Finance'
  | 'Personal'
  | 'Relationships';

export type GoalPriority = 'urgent' | 'high' | 'medium' | 'planned';

export type GoalStatus = 'active' | 'future' | 'done';

export type LossType = 'stock' | 'rent' | 'health' | 'relationship' | 'other';

export type BudgetBucket = 'needed' | 'reviewed' | 'od_credit_check';

export type DigestType = 'daily' | 'weekly' | 'monthly';

export type ViewId =
  | 'overview'
  | 'dueby'
  | 'done'
  | 'losses'
  | 'finance'
  | 'monthly'
  | 'digests';

export interface Goal {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  ownerPerson: OwnerPerson;
  category: GoalCategory;
  priority: GoalPriority;
  status: GoalStatus;
  targetDate: string;
  targetLabel: string;
  progressScore: number;
  completedDate: string;
  completionNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LossEntry {
  id: string;
  ownerId: string;
  title: string;
  lossType: LossType;
  amountInr: number;
  whatHappened: string;
  lessonLearned: string;
  dateLabel: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TradeEntry {
  id: string;
  ownerId: string;
  tradeDate: string;
  instrument: string;
  investedInr: number;
  profitLossInr: number;
  stopLossSet: boolean;
  exitedOnProfit: boolean;
  movedToSeparateAccount: boolean;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BudgetItem {
  id: string;
  ownerId: string;
  monthKey: string;
  bucket: BudgetBucket;
  title: string;
  amountInr: number;
  verified: boolean;
  dateLabel: string;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DigestSettings {
  ownerId: string;
  recipients: string[];
  dailyDays: string[];
  dailyEnabled: boolean;
  weeklyEnabled: boolean;
  weeklyDay: string;
  monthlyEnabled: boolean;
  monthlyDay: number;
  preferredTime: string;
  appscReadinessScore: number;
  seededInitialPlan: boolean;
  updatedAt?: unknown;
}

export interface DigestLog {
  id: string;
  ownerId: string;
  digestType: DigestType;
  recipients: string[];
  subject: string;
  sentAtIso: string;
  summaryText: string;
  createdAt?: unknown;
}

export const OWNER_PEOPLE: OwnerPerson[] = ['Satya', 'Sai', 'Annapurna', 'Family', 'Finance'];

export const GOAL_CATEGORIES: GoalCategory[] = [
  'Priority',
  'Exam',
  'Career',
  'Health',
  'Household',
  'Finance',
  'Personal',
  'Relationships',
];

export const DAYS_OF_WEEK = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export const DEFAULT_RECIPIENTS = [
  'vijaya.duggirala@goindigo.in',
  'veerannababu83@gmail.com',
];

export const DEFAULT_DAILY_DAYS = ['Sunday', 'Tuesday', 'Thursday'];

export const FIELD_LIMITS = {
  title: 200,
  shortTitle: 160,
  description: 1200,
  targetLabel: 80,
  completionNotes: 1500,
  whatHappened: 1000,
  lessonLearned: 1000,
  notes: 600,
  instrument: 120,
  dateLabel: 60,
  subject: 200,
  summaryText: 600,
} as const;
