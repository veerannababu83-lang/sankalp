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
  getDefaultDigestSettings,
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

export function subscribeGoals(
  uid: string,
  onData: (goals: Goal[]) => void,
  onError: (err: unknown) => void
) {
  const path = `users/${uid}/goals`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(250));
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
        // Logged by handleFirestoreError; surfaced to component via onError
      }
    }
  );
}

export function subscribeLosses(
  uid: string,
  onData: (losses: LossEntry[]) => void,
  onError: (err: unknown) => void
) {
  const path = `users/${uid}/losses`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(150));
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
  uid: string,
  onData: (trades: TradeEntry[]) => void,
  onError: (err: unknown) => void
) {
  const path = `users/${uid}/trades`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));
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
  uid: string,
  onData: (items: BudgetItem[]) => void,
  onError: (err: unknown) => void
) {
  const path = `users/${uid}/budgetItems`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(200));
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
  uid: string,
  onData: (settings: DigestSettings | null) => void,
  onError: (err: unknown) => void
) {
  const path = `users/${uid}/settings/digest`;
  return onSnapshot(
    doc(db, 'users', uid, 'settings', 'digest'),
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
  uid: string,
  onData: (logs: DigestLog[]) => void,
  onError: (err: unknown) => void
) {
  const path = `users/${uid}/digestLogs`;
  const q = query(collection(db, path), where('ownerId', '==', uid), limit(50));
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

export async function loadInitialPlanForUser(uid: string): Promise<boolean> {
  const settingsRef = doc(db, 'users', uid, 'settings', 'digest');
  try {
    const existingSettings = await getDoc(settingsRef);
    if (existingSettings.exists() && (existingSettings.data() as DigestSettings).seededInitialPlan) {
      return false;
    }

    const batch = writeBatch(db);
    for (const g of INITIAL_GOALS) {
      const ref = doc(db, 'users', uid, 'goals', g.id);
      batch.set(ref, {
        ownerId: uid,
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
    }

    for (const l of INITIAL_LOSSES) {
      const ref = doc(db, 'users', uid, 'losses', l.id);
      batch.set(ref, {
        ownerId: uid,
        title: clampString(l.title, FIELD_LIMITS.shortTitle),
        lossType: l.lossType,
        amountInr: safeNumber(l.amountInr, 0, 1000000000),
        whatHappened: clampString(l.whatHappened, FIELD_LIMITS.whatHappened),
        lessonLearned: clampString(l.lessonLearned, FIELD_LIMITS.lessonLearned),
        dateLabel: clampString(l.dateLabel, FIELD_LIMITS.dateLabel),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const b of INITIAL_BUDGET_ITEMS) {
      const ref = doc(db, 'users', uid, 'budgetItems', b.id);
      batch.set(ref, {
        ownerId: uid,
        monthKey: b.monthKey,
        bucket: b.bucket,
        title: clampString(b.title, FIELD_LIMITS.shortTitle),
        amountInr: safeNumber(b.amountInr, 0, 1000000000),
        verified: Boolean(b.verified),
        dateLabel: clampString(b.dateLabel, FIELD_LIMITS.dateLabel),
        notes: clampString(b.notes, FIELD_LIMITS.notes),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(settingsRef, {
      ...getDefaultDigestSettings(uid, true),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export interface LocalWorkspaceSnapshot {
  goals: Goal[];
  losses: LossEntry[];
  trades: TradeEntry[];
  budgetItems: BudgetItem[];
  settings: DigestSettings;
  digestLogs: DigestLog[];
}

function sanitizeIdForFirestore(rawId: string, fallbackPrefix: string): string {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 120);
  return cleaned.length > 0 ? cleaned : makeSafeId(fallbackPrefix);
}

export async function syncLocalWorkspaceToCloud(
  uid: string,
  local: LocalWorkspaceSnapshot
): Promise<{ seeded: boolean; mergedCount: number }> {
  const settingsRef = doc(db, 'users', uid, 'settings', 'digest');
  try {
    const existingSettings = await getDoc(settingsRef);
    const alreadySeeded =
      existingSettings.exists() && Boolean((existingSettings.data() as DigestSettings).seededInitialPlan);

    const initialGoalIds = new Set(INITIAL_GOALS.map((g) => g.id));
    const initialLossIds = new Set(INITIAL_LOSSES.map((l) => l.id));
    const initialBudgetIds = new Set(INITIAL_BUDGET_ITEMS.map((b) => b.id));

    const batch = writeBatch(db);
    let mergedCount = 0;

    if (!alreadySeeded) {
      // First-time cloud sync: upload the user's entire current local workspace (including any edits & additions)
      for (const g of local.goals) {
        const id = sanitizeIdForFirestore(g.id, 'goal');
        batch.set(doc(db, 'users', uid, 'goals', id), {
          ownerId: uid,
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
        batch.set(doc(db, 'users', uid, 'losses', id), {
          ownerId: uid,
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
        batch.set(doc(db, 'users', uid, 'trades', id), {
          ownerId: uid,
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
        batch.set(doc(db, 'users', uid, 'budgetItems', id), {
          ownerId: uid,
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
        batch.set(doc(db, 'users', uid, 'digestLogs', id), {
          ownerId: uid,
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
        ownerId: uid,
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

    // Cloud already initialized: safely merge any custom items created locally on this device
    // (e.g., 3 tasks or money logs added on the phone before signing in) without overwriting deletions of seeded items.
    const [cloudGoalsSnap, cloudLossesSnap, cloudTradesSnap, cloudBudgetsSnap] = await Promise.all([
      getDocs(query(collection(db, `users/${uid}/goals`), where('ownerId', '==', uid), limit(250))),
      getDocs(query(collection(db, `users/${uid}/losses`), where('ownerId', '==', uid), limit(150))),
      getDocs(query(collection(db, `users/${uid}/trades`), where('ownerId', '==', uid), limit(200))),
      getDocs(query(collection(db, `users/${uid}/budgetItems`), where('ownerId', '==', uid), limit(200))),
    ]);

    const existingGoalIds = new Set(cloudGoalsSnap.docs.map((d) => d.id));
    const existingLossIds = new Set(cloudLossesSnap.docs.map((d) => d.id));
    const existingTradeIds = new Set(cloudTradesSnap.docs.map((d) => d.id));
    const existingBudgetIds = new Set(cloudBudgetsSnap.docs.map((d) => d.id));

    for (const g of local.goals) {
      if (!initialGoalIds.has(g.id) && !existingGoalIds.has(g.id)) {
        const id = sanitizeIdForFirestore(g.id, 'goal');
        batch.set(doc(db, 'users', uid, 'goals', id), {
          ownerId: uid,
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
        batch.set(doc(db, 'users', uid, 'losses', id), {
          ownerId: uid,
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
        batch.set(doc(db, 'users', uid, 'trades', id), {
          ownerId: uid,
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
        batch.set(doc(db, 'users', uid, 'budgetItems', id), {
          ownerId: uid,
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
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function createGoal(
  uid: string,
  input: Omit<Goal, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  customId?: string
): Promise<string> {
  const id = customId ? sanitizeIdForFirestore(customId, 'goal') : makeSafeId('goal');
  const path = `users/${uid}/goals/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'goals', id), {
      ownerId: uid,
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
  uid: string,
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
  const path = `users/${uid}/goals/${goalId}`;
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
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markGoalDone(
  uid: string,
  goalId: string,
  completedDate: string,
  completionNotes: string
): Promise<void> {
  await updateGoalDetails(uid, goalId, {
    status: 'done',
    completedDate: clampString(completedDate, 40),
    completionNotes: clampString(completionNotes, FIELD_LIMITS.completionNotes),
  });
}

export async function updateDoneGoalNotes(
  uid: string,
  goalId: string,
  completedDate: string,
  completionNotes: string
): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), {
      completedDate: clampString(completedDate, 40),
      completionNotes: clampString(completionNotes, FIELD_LIMITS.completionNotes),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function reopenDoneGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'goals', goalId), {
      status: 'active',
      completedDate: '',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteGoal(uid: string, goalId: string): Promise<void> {
  const path = `users/${uid}/goals/${goalId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'goals', goalId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createLossEntry(
  uid: string,
  input: Omit<LossEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  customId?: string
): Promise<void> {
  const id = customId ? sanitizeIdForFirestore(customId, 'loss') : makeSafeId('loss');
  const path = `users/${uid}/losses/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'losses', id), {
      ownerId: uid,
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

export async function deleteLossEntry(uid: string, lossId: string): Promise<void> {
  const path = `users/${uid}/losses/${lossId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'losses', lossId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createTradeEntry(
  uid: string,
  input: Omit<TradeEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  customId?: string
): Promise<void> {
  const id = customId ? sanitizeIdForFirestore(customId, 'trade') : makeSafeId('trade');
  const path = `users/${uid}/trades/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'trades', id), {
      ownerId: uid,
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
  uid: string,
  tradeId: string,
  field: 'stopLossSet' | 'exitedOnProfit' | 'movedToSeparateAccount',
  value: boolean
): Promise<void> {
  const path = `users/${uid}/trades/${tradeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'trades', tradeId), {
      [field]: Boolean(value),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteTradeEntry(uid: string, tradeId: string): Promise<void> {
  const path = `users/${uid}/trades/${tradeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'trades', tradeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function createBudgetItem(
  uid: string,
  input: Omit<BudgetItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>,
  customId?: string
): Promise<void> {
  const id = customId ? sanitizeIdForFirestore(customId, 'budget') : makeSafeId('budget');
  const path = `users/${uid}/budgetItems/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'budgetItems', id), {
      ownerId: uid,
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
  uid: string,
  itemId: string,
  patch: Partial<Pick<BudgetItem, 'amountInr' | 'verified' | 'notes' | 'title'>>
): Promise<void> {
  const path = `users/${uid}/budgetItems/${itemId}`;
  const cleanPatch: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.title !== undefined) cleanPatch.title = clampString(patch.title, FIELD_LIMITS.shortTitle);
  if (patch.amountInr !== undefined)
    cleanPatch.amountInr = safeNumber(patch.amountInr, 0, 1000000000);
  if (patch.verified !== undefined) cleanPatch.verified = Boolean(patch.verified);
  if (patch.notes !== undefined) cleanPatch.notes = clampString(patch.notes, FIELD_LIMITS.notes);
  try {
    await updateDoc(doc(db, 'users', uid, 'budgetItems', itemId), cleanPatch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteBudgetItem(uid: string, itemId: string): Promise<void> {
  const path = `users/${uid}/budgetItems/${itemId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'budgetItems', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveDigestSettings(
  uid: string,
  settings: Omit<DigestSettings, 'ownerId' | 'updatedAt'>,
  isExisting: boolean
): Promise<void> {
  const path = `users/${uid}/settings/digest`;
  const cleanRecipients = settings.recipients
    .map((r) => clampString(r, 160))
    .filter(Boolean)
    .slice(0, 5);
  const payload = {
    ownerId: uid,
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
      await updateDoc(doc(db, 'users', uid, 'settings', 'digest'), payload);
    } else {
      await setDoc(doc(db, 'users', uid, 'settings', 'digest'), payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function recordDigestLog(
  uid: string,
  input: Omit<DigestLog, 'id' | 'ownerId' | 'createdAt'>,
  customId?: string
): Promise<void> {
  const id = customId ? sanitizeIdForFirestore(customId, 'digest') : makeSafeId('digest');
  const path = `users/${uid}/digestLogs/${id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'digestLogs', id), {
      ownerId: uid,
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
