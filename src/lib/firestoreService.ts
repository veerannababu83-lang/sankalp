import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  INITIAL_BUDGET_ITEMS,
  INITIAL_GOALS,
  INITIAL_LOSSES,
} from '../data/initialPlan';
import {
  BudgetItem,
  DigestLog,
  DigestSettings,
  FIELD_LIMITS,
  Goal,
  LossEntry,
  TradeEntry,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

export interface SyncScope {
  root: 'users' | 'workspaces';
  id: string;
}

export type ScopeRef = string | SyncScope;

function resolveScope(scopeOrUid: ScopeRef): SyncScope {
  return typeof scopeOrUid === 'string' ? { root: 'users', id: scopeOrUid } : scopeOrUid;
}

function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now()}-${rand}`;
}

function clampString(value: string, maxLen: number): string {
  return String(value ?? '').trim().slice(0, maxLen);
}

function safeNumber(value: number, min: number, max: number): number {
  const n = Number.isFinite(value) ? value : 0;
  return Math.min(max, Math.max(min, n));
}

function sanitizeIdForFirestore(rawId: string, fallbackPrefix: string): string {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : makeSafeId(fallbackPrefix);
}

export interface LocalWorkspaceSnapshot {
  goals: Goal[];
  losses: LossEntry[];
  trades: TradeEntry[];
  budgetItems: BudgetItem[];
  settings: DigestSettings;
  digestLogs: DigestLog[];
}

export function subscribeGoals(
  scopeOrUid: ScopeRef,
  onData: (goals: Goal[]) => void,
  onError: (err: unknown) => void
) {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/goals`;
  const q = query(collection(db, path), where('ownerId', '==', scope.id), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      const rows: Goal[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<Goal, 'id'>),
        id: d.id,
      }));
      onData(rows);
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // surfaced via onError
      }
    }
  );
}

export function subscribeLosses(
  scopeOrUid: ScopeRef,
  onData: (losses: LossEntry[]) => void,
  onError: (err: unknown) => void
) {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/losses`;
  const q = query(collection(db, path), where('ownerId', '==', scope.id), limit(150));
  return onSnapshot(
    q,
    (snap) => {
      const rows: LossEntry[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<LossEntry, 'id'>),
        id: d.id,
      }));
      onData(rows);
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // surfaced via onError
      }
    }
  );
}

export function subscribeTrades(
  scopeOrUid: ScopeRef,
  onData: (trades: TradeEntry[]) => void,
  onError: (err: unknown) => void
) {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/trades`;
  const q = query(collection(db, path), where('ownerId', '==', scope.id), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const rows: TradeEntry[] = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<TradeEntry, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => b.tradeDate.localeCompare(a.tradeDate));
      onData(rows);
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // surfaced via onError
      }
    }
  );
}

export function subscribeBudgetItems(
  scopeOrUid: ScopeRef,
  onData: (items: BudgetItem[]) => void,
  onError: (err: unknown) => void
) {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/budgetItems`;
  const q = query(collection(db, path), where('ownerId', '==', scope.id), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const rows: BudgetItem[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<BudgetItem, 'id'>),
        id: d.id,
      }));
      onData(rows);
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // surfaced via onError
      }
    }
  );
}

export function subscribeDigestSettings(
  scopeOrUid: ScopeRef,
  onData: (settings: DigestSettings | null) => void,
  onError: (err: unknown) => void
) {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/settings/digest`;
  return onSnapshot(
    doc(db, scope.root, scope.id, 'settings', 'digest'),
    (snap) => {
      onData(snap.exists() ? (snap.data() as DigestSettings) : null);
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.GET, path);
      } catch {
        // surfaced via onError
      }
    }
  );
}

export function subscribeDigestLogs(
  scopeOrUid: ScopeRef,
  onData: (logs: DigestLog[]) => void,
  onError: (err: unknown) => void
) {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/digestLogs`;
  const q = query(collection(db, path), where('ownerId', '==', scope.id), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const rows: DigestLog[] = snap.docs
        .map((d) => ({
          ...(d.data() as Omit<DigestLog, 'id'>),
          id: d.id,
        }))
        .sort((a, b) => b.sentAtIso.localeCompare(a.sentAtIso));
      onData(rows);
    },
    (err) => {
      onError(err);
      try {
        handleFirestoreError(err, OperationType.LIST, path);
      } catch {
        // surfaced via onError
      }
    }
  );
}

export async function syncLocalWorkspaceToCloud(
  scopeOrUid: ScopeRef,
  local: LocalWorkspaceSnapshot
): Promise<{ seeded: boolean; mergedCount: number }> {
  const scope = resolveScope(scopeOrUid);
  const ownerId = scope.id;
  const settingsRef = doc(db, scope.root, scope.id, 'settings', 'digest');
  try {
    if (scope.root === 'workspaces') {
      const metaRef = doc(db, 'workspaces', scope.id);
      const existingMeta = await getDoc(metaRef);
      if (!existingMeta.exists()) {
        await setDoc(metaRef, {
          workspaceId: scope.id,
          label: 'Sankalpa Board',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    const existingSettings = await getDoc(settingsRef);
    const alreadySeeded =
      existingSettings.exists() &&
      Boolean((existingSettings.data() as DigestSettings).seededInitialPlan);

    const initialGoalIds = new Set(INITIAL_GOALS.map((g) => g.id));
    const initialLossIds = new Set(INITIAL_LOSSES.map((l) => l.id));
    const initialBudgetIds = new Set(INITIAL_BUDGET_ITEMS.map((b) => b.id));

    const batch = writeBatch(db);
    let mergedCount = 0;

    if (!alreadySeeded) {
      for (const g of local.goals) {
        const id = sanitizeIdForFirestore(g.id, 'goal');
        batch.set(doc(db, scope.root, scope.id, 'goals', id), {
          ownerId,
          title: clampString(g.title, FIELD_LIMITS.title),
          description: clampString(g.description, FIELD_LIMITS.description),
          ownerPerson: g.ownerPerson,
          category: g.category,
          priority: g.priority,
          status: g.status,
          targetDate: clampString(g.targetDate, 40),
          targetLabel: clampString(g.targetLabel, FIELD_LIMITS.targetLabel),
          progressScore: safeNumber(g.progressScore, 0, 100),
          completedDate: clampString(g.completedDate, 40),
          completionNotes: clampString(g.completionNotes, FIELD_LIMITS.completionNotes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        mergedCount += 1;
      }

      for (const l of local.losses) {
        const id = sanitizeIdForFirestore(l.id, 'loss');
        batch.set(doc(db, scope.root, scope.id, 'losses', id), {
          ownerId,
          title: clampString(l.title, FIELD_LIMITS.shortTitle),
          lossType: l.lossType,
          amountInr: safeNumber(l.amountInr, 0, 1000000000),
          whatHappened: clampString(l.whatHappened, FIELD_LIMITS.whatHappened),
          lessonLearned: clampString(l.lessonLearned, FIELD_LIMITS.lessonLearned),
          dateLabel: clampString(l.dateLabel, FIELD_LIMITS.dateLabel),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        mergedCount += 1;
      }

      for (const t of local.trades) {
        const id = sanitizeIdForFirestore(t.id, 'trade');
        batch.set(doc(db, scope.root, scope.id, 'trades', id), {
          ownerId,
          tradeDate: clampString(t.tradeDate, 10),
          instrument: clampString(t.instrument, FIELD_LIMITS.instrument),
          investedInr: safeNumber(t.investedInr, 0, 1000000000),
          profitLossInr: safeNumber(t.profitLossInr, -1000000000, 1000000000),
          stopLossSet: Boolean(t.stopLossSet),
          exitedOnProfit: Boolean(t.exitedOnProfit),
          movedToSeparateAccount: Boolean(t.movedToSeparateAccount),
          notes: clampString(t.notes, FIELD_LIMITS.notes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        mergedCount += 1;
      }

      for (const b of local.budgetItems) {
        const id = sanitizeIdForFirestore(b.id, 'budget');
        batch.set(doc(db, scope.root, scope.id, 'budgetItems', id), {
          ownerId,
          monthKey: clampString(b.monthKey, 7),
          bucket: b.bucket,
          title: clampString(b.title, FIELD_LIMITS.shortTitle),
          amountInr: safeNumber(b.amountInr, 0, 1000000000),
          verified: Boolean(b.verified),
          dateLabel: clampString(b.dateLabel, FIELD_LIMITS.dateLabel),
          notes: clampString(b.notes, FIELD_LIMITS.notes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        mergedCount += 1;
      }

      for (const log of local.digestLogs) {
        const id = sanitizeIdForFirestore(log.id, 'digest');
        batch.set(doc(db, scope.root, scope.id, 'digestLogs', id), {
          ownerId,
          digestType: log.digestType,
          recipients: log.recipients.slice(0, 5),
          subject: clampString(log.subject, FIELD_LIMITS.subject),
          sentAtIso: clampString(log.sentAtIso, 40),
          summaryText: clampString(log.summaryText, FIELD_LIMITS.summaryText),
          createdAt: serverTimestamp(),
        });
        mergedCount += 1;
      }

      const cleanRecipients = local.settings.recipients
        .map((r) => clampString(r, 160))
        .filter(Boolean)
        .slice(0, 5);
      batch.set(settingsRef, {
        ownerId,
        recipients: cleanRecipients.length > 0 ? cleanRecipients : ['veerannababu83@gmail.com'],
        dailyDays: local.settings.dailyDays.slice(0, 7),
        dailyEnabled: Boolean(local.settings.dailyEnabled),
        weeklyEnabled: Boolean(local.settings.weeklyEnabled),
        weeklyDay: clampString(local.settings.weeklyDay, 20) || 'Sunday',
        monthlyEnabled: Boolean(local.settings.monthlyEnabled),
        monthlyDay: safeNumber(local.settings.monthlyDay, 1, 28),
        preferredTime: clampString(local.settings.preferredTime, 10) || '07:30',
        appscReadinessScore: safeNumber(local.settings.appscReadinessScore, 0, 100),
        seededInitialPlan: true,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      return { seeded: true, mergedCount };
    }

    // Cloud already initialized: safely merge any custom local items created on this device
    const [cloudGoalsSnap, cloudLossesSnap, cloudTradesSnap, cloudBudgetsSnap] = await Promise.all([
      getDocs(query(collection(db, `${scope.root}/${scope.id}/goals`), where('ownerId', '==', ownerId), limit(250))),
      getDocs(query(collection(db, `${scope.root}/${scope.id}/losses`), where('ownerId', '==', ownerId), limit(150))),
      getDocs(query(collection(db, `${scope.root}/${scope.id}/trades`), where('ownerId', '==', ownerId), limit(200))),
      getDocs(query(collection(db, `${scope.root}/${scope.id}/budgetItems`), where('ownerId', '==', ownerId), limit(200))),
    ]);

    const existingGoalIds = new Set(cloudGoalsSnap.docs.map((d) => d.id));
    const existingLossIds = new Set(cloudLossesSnap.docs.map((d) => d.id));
    const existingTradeIds = new Set(cloudTradesSnap.docs.map((d) => d.id));
    const existingBudgetIds = new Set(cloudBudgetsSnap.docs.map((d) => d.id));

    for (const g of local.goals) {
      if (!initialGoalIds.has(g.id) && !existingGoalIds.has(g.id)) {
        const id = sanitizeIdForFirestore(g.id, 'goal');
        batch.set(doc(db, scope.root, scope.id, 'goals', id), {
          ownerId,
          title: clampString(g.title, FIELD_LIMITS.title),
          description: clampString(g.description, FIELD_LIMITS.description),
          ownerPerson: g.ownerPerson,
          category: g.category,
          priority: g.priority,
          status: g.status,
          targetDate: clampString(g.targetDate, 40),
          targetLabel: clampString(g.targetLabel, FIELD_LIMITS.targetLabel),
          progressScore: safeNumber(g.progressScore, 0, 100),
          completedDate: clampString(g.completedDate, 40),
          completionNotes: clampString(g.completionNotes, FIELD_LIMITS.completionNotes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        mergedCount += 1;
      }
    }

    for (const l of local.losses) {
      if (!initialLossIds.has(l.id) && !existingLossIds.has(l.id)) {
        const id = sanitizeIdForFirestore(l.id, 'loss');
        batch.set(doc(db, scope.root, scope.id, 'losses', id), {
          ownerId,
          title: clampString(l.title, FIELD_LIMITS.shortTitle),
          lossType: l.lossType,
          amountInr: safeNumber(l.amountInr, 0, 1000000000),
          whatHappened: clampString(l.whatHappened, FIELD_LIMITS.whatHappened),
          lessonLearned: clampString(l.lessonLearned, FIELD_LIMITS.lessonLearned),
          dateLabel: clampString(l.dateLabel, FIELD_LIMITS.dateLabel),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        mergedCount += 1;
      }
    }

    for (const t of local.trades) {
      if (!existingTradeIds.has(t.id)) {
        const id = sanitizeIdForFirestore(t.id, 'trade');
        batch.set(doc(db, scope.root, scope.id, 'trades', id), {
          ownerId,
          tradeDate: clampString(t.tradeDate, 10),
          instrument: clampString(t.instrument, FIELD_LIMITS.instrument),
          investedInr: safeNumber(t.investedInr, 0, 1000000000),
          profitLossInr: safeNumber(t.profitLossInr, -1000000000, 1000000000),
          stopLossSet: Boolean(t.stopLossSet),
          exitedOnProfit: Boolean(t.exitedOnProfit),
          movedToSeparateAccount: Boolean(t.movedToSeparateAccount),
          notes: clampString(t.notes, FIELD_LIMITS.notes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        mergedCount += 1;
      }
    }

    for (const b of local.budgetItems) {
      if (!initialBudgetIds.has(b.id) && !existingBudgetIds.has(b.id)) {
        const id = sanitizeIdForFirestore(b.id, 'budget');
        batch.set(doc(db, scope.root, scope.id, 'budgetItems', id), {
          ownerId,
          monthKey: clampString(b.monthKey, 7),
          bucket: b.bucket,
          title: clampString(b.title, FIELD_LIMITS.shortTitle),
          amountInr: safeNumber(b.amountInr, 0, 1000000000),
          verified: Boolean(b.verified),
          dateLabel: clampString(b.dateLabel, FIELD_LIMITS.dateLabel),
          notes: clampString(b.notes, FIELD_LIMITS.notes),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        mergedCount += 1;
      }
    }

    if (mergedCount > 0) {
      await batch.commit();
    }
    return { seeded: false, mergedCount };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${scope.root}/${scope.id}`);
  }
}

export async function createGoal(
  scopeOrUid: ScopeRef,
  input: Omit<Goal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  customId?: string
): Promise<string> {
  const scope = resolveScope(scopeOrUid);
  const id = customId ? sanitizeIdForFirestore(customId, 'goal') : makeSafeId('goal');
  const path = `${scope.root}/${scope.id}/goals/${id}`;
  try {
    await setDoc(doc(db, scope.root, scope.id, 'goals', id), {
      ownerId: scope.id,
      title: clampString(input.title, FIELD_LIMITS.title),
      description: clampString(input.description, FIELD_LIMITS.description),
      ownerPerson: input.ownerPerson,
      category: input.category,
      priority: input.priority,
      status: input.status,
      targetDate: clampString(input.targetDate, 40),
      targetLabel: clampString(input.targetLabel, FIELD_LIMITS.targetLabel),
      progressScore: safeNumber(input.progressScore, 0, 100),
      completedDate: clampString(input.completedDate, 40),
      completionNotes: clampString(input.completionNotes, FIELD_LIMITS.completionNotes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateGoalDetails(
  scopeOrUid: ScopeRef,
  goalId: string,
  patch: Partial<
    Pick<
      Goal,
      | 'title'
      | 'description'
      | 'ownerPerson'
      | 'category'
      | 'priority'
      | 'status'
      | 'targetDate'
      | 'targetLabel'
      | 'progressScore'
      | 'completedDate'
      | 'completionNotes'
    >
  >
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/goals/${goalId}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) cleanPatch.title = clampString(patch.title, FIELD_LIMITS.title);
  if (patch.description !== undefined)
    cleanPatch.description = clampString(patch.description, FIELD_LIMITS.description);
  if (patch.ownerPerson !== undefined) cleanPatch.ownerPerson = patch.ownerPerson;
  if (patch.category !== undefined) cleanPatch.category = patch.category;
  if (patch.priority !== undefined) cleanPatch.priority = patch.priority;
  if (patch.status !== undefined) cleanPatch.status = patch.status;
  if (patch.targetDate !== undefined) cleanPatch.targetDate = clampString(patch.targetDate, 40);
  if (patch.targetLabel !== undefined)
    cleanPatch.targetLabel = clampString(patch.targetLabel, FIELD_LIMITS.targetLabel);
  if (patch.progressScore !== undefined)
    cleanPatch.progressScore = safeNumber(patch.progressScore, 0, 100);
  if (patch.completedDate !== undefined)
    cleanPatch.completedDate = clampString(patch.completedDate, 40);
  if (patch.completionNotes !== undefined)
    cleanPatch.completionNotes = clampString(patch.completionNotes, FIELD_LIMITS.completionNotes);

  try {
    await updateDoc(doc(db, scope.root, scope.id, 'goals', goalId), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markGoalDone(
  scopeOrUid: ScopeRef,
  goalId: string,
  completedDate: string,
  completionNotes: string
): Promise<void> {
  await updateGoalDetails(scopeOrUid, goalId, {
    status: 'done',
    completedDate: clampString(completedDate, 40),
    completionNotes: clampString(completionNotes, FIELD_LIMITS.completionNotes),
  });
}

export async function updateDoneGoalNotes(
  scopeOrUid: ScopeRef,
  goalId: string,
  completedDate: string,
  completionNotes: string
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/goals/${goalId}`;
  try {
    await updateDoc(doc(db, scope.root, scope.id, 'goals', goalId), {
      completedDate: clampString(completedDate, 40),
      completionNotes: clampString(completionNotes, FIELD_LIMITS.completionNotes),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function reopenDoneGoal(scopeOrUid: ScopeRef, goalId: string): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/goals/${goalId}`;
  try {
    await updateDoc(doc(db, scope.root, scope.id, 'goals', goalId), {
      status: 'active',
      completedDate: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(scopeOrUid: ScopeRef, goalId: string): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/goals/${goalId}`;
  try {
    await deleteDoc(doc(db, scope.root, scope.id, 'goals', goalId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createLossEntry(
  scopeOrUid: ScopeRef,
  input: Omit<LossEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  customId?: string
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const id = customId ? sanitizeIdForFirestore(customId, 'loss') : makeSafeId('loss');
  const path = `${scope.root}/${scope.id}/losses/${id}`;
  try {
    await setDoc(doc(db, scope.root, scope.id, 'losses', id), {
      ownerId: scope.id,
      title: clampString(input.title, FIELD_LIMITS.shortTitle),
      lossType: input.lossType,
      amountInr: safeNumber(input.amountInr, 0, 1000000000),
      whatHappened: clampString(input.whatHappened, FIELD_LIMITS.whatHappened),
      lessonLearned: clampString(input.lessonLearned, FIELD_LIMITS.lessonLearned),
      dateLabel: clampString(input.dateLabel, FIELD_LIMITS.dateLabel),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteLossEntry(scopeOrUid: ScopeRef, lossId: string): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/losses/${lossId}`;
  try {
    await deleteDoc(doc(db, scope.root, scope.id, 'losses', lossId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createTradeEntry(
  scopeOrUid: ScopeRef,
  input: Omit<TradeEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  customId?: string
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const id = customId ? sanitizeIdForFirestore(customId, 'trade') : makeSafeId('trade');
  const path = `${scope.root}/${scope.id}/trades/${id}`;
  try {
    await setDoc(doc(db, scope.root, scope.id, 'trades', id), {
      ownerId: scope.id,
      tradeDate: clampString(input.tradeDate, 10),
      instrument: clampString(input.instrument, FIELD_LIMITS.instrument),
      investedInr: safeNumber(input.investedInr, 0, 1000000000),
      profitLossInr: safeNumber(input.profitLossInr, -1000000000, 1000000000),
      stopLossSet: Boolean(input.stopLossSet),
      exitedOnProfit: Boolean(input.exitedOnProfit),
      movedToSeparateAccount: Boolean(input.movedToSeparateAccount),
      notes: clampString(input.notes, FIELD_LIMITS.notes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function toggleTradeFlag(
  scopeOrUid: ScopeRef,
  tradeId: string,
  field: 'stopLossSet' | 'exitedOnProfit' | 'movedToSeparateAccount',
  value: boolean
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/trades/${tradeId}`;
  try {
    await updateDoc(doc(db, scope.root, scope.id, 'trades', tradeId), {
      [field]: Boolean(value),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTradeEntry(scopeOrUid: ScopeRef, tradeId: string): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/trades/${tradeId}`;
  try {
    await deleteDoc(doc(db, scope.root, scope.id, 'trades', tradeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createBudgetItem(
  scopeOrUid: ScopeRef,
  input: Omit<BudgetItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  customId?: string
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const id = customId ? sanitizeIdForFirestore(customId, 'budget') : makeSafeId('budget');
  const path = `${scope.root}/${scope.id}/budgetItems/${id}`;
  try {
    await setDoc(doc(db, scope.root, scope.id, 'budgetItems', id), {
      ownerId: scope.id,
      monthKey: clampString(input.monthKey, 7),
      bucket: input.bucket,
      title: clampString(input.title, FIELD_LIMITS.shortTitle),
      amountInr: safeNumber(input.amountInr, 0, 1000000000),
      verified: Boolean(input.verified),
      dateLabel: clampString(input.dateLabel, FIELD_LIMITS.dateLabel),
      notes: clampString(input.notes, FIELD_LIMITS.notes),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateBudgetItem(
  scopeOrUid: ScopeRef,
  itemId: string,
  patch: Partial<Pick<BudgetItem, 'amountInr' | 'verified' | 'notes' | 'title'>>
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/budgetItems/${itemId}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) cleanPatch.title = clampString(patch.title, FIELD_LIMITS.shortTitle);
  if (patch.amountInr !== undefined)
    cleanPatch.amountInr = safeNumber(patch.amountInr, 0, 1000000000);
  if (patch.verified !== undefined) cleanPatch.verified = Boolean(patch.verified);
  if (patch.notes !== undefined) cleanPatch.notes = clampString(patch.notes, FIELD_LIMITS.notes);
  try {
    await updateDoc(doc(db, scope.root, scope.id, 'budgetItems', itemId), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBudgetItem(scopeOrUid: ScopeRef, itemId: string): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/budgetItems/${itemId}`;
  try {
    await deleteDoc(doc(db, scope.root, scope.id, 'budgetItems', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveDigestSettings(
  scopeOrUid: ScopeRef,
  settings: Omit<DigestSettings, 'ownerId' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const path = `${scope.root}/${scope.id}/settings/digest`;
  const cleanRecipients = settings.recipients
    .map((r) => clampString(r, 160))
    .filter(Boolean)
    .slice(0, 5);
  const payload = {
    ownerId: scope.id,
    recipients: cleanRecipients.length > 0 ? cleanRecipients : ['veerannababu83@gmail.com'],
    dailyDays: settings.dailyDays.slice(0, 7),
    dailyEnabled: Boolean(settings.dailyEnabled),
    weeklyEnabled: Boolean(settings.weeklyEnabled),
    weeklyDay: clampString(settings.weeklyDay, 20) || 'Sunday',
    monthlyEnabled: Boolean(settings.monthlyEnabled),
    monthlyDay: safeNumber(settings.monthlyDay, 1, 28),
    preferredTime: clampString(settings.preferredTime, 10) || '07:30',
    appscReadinessScore: safeNumber(settings.appscReadinessScore, 0, 100),
    seededInitialPlan: Boolean(settings.seededInitialPlan),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isExisting) {
      await updateDoc(doc(db, scope.root, scope.id, 'settings', 'digest'), payload);
    } else {
      await setDoc(doc(db, scope.root, scope.id, 'settings', 'digest'), payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function recordDigestLog(
  scopeOrUid: ScopeRef,
  input: Omit<DigestLog, 'id' | 'ownerId' | 'createdAt'>,
  customId?: string
): Promise<void> {
  const scope = resolveScope(scopeOrUid);
  const id = customId ? sanitizeIdForFirestore(customId, 'digest') : makeSafeId('digest');
  const path = `${scope.root}/${scope.id}/digestLogs/${id}`;
  try {
    await setDoc(doc(db, scope.root, scope.id, 'digestLogs', id), {
      ownerId: scope.id,
      digestType: input.digestType,
      recipients: input.recipients.slice(0, 5),
      subject: clampString(input.subject, FIELD_LIMITS.subject),
      sentAtIso: clampString(input.sentAtIso, 40),
      summaryText: clampString(input.summaryText, FIELD_LIMITS.summaryText),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}
