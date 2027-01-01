import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Cloud,
  LayoutGrid,
  Link2,
  LogOut,
  Mail,
  Menu,
  Plus,
  ShieldAlert,
  Wallet,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { DigestsView } from './components/DigestsView';
import { DoneArchiveView } from './components/DoneArchiveView';
import { DueByView } from './components/DueByView';
import { FinanceView } from './components/FinanceView';
import { CompleteGoalModal, ConfirmDialog, GoalFormModal } from './components/GoalModals';
import { LossesView } from './components/LossesView';
import { MonthlyDashboardView } from './components/MonthlyDashboardView';
import { OverviewView } from './components/OverviewView';
import { SyncLinkModal } from './components/SyncLinkModal';
import { ensureSilentAuth, googleSignIn, initAuth, logout } from './lib/firebase';
import {
  createBudgetItem,
  createGoal,
  createLossEntry,
  createTradeEntry,
  deleteBudgetItem,
  deleteGoal,
  deleteLossEntry,
  deleteTradeEntry,
  markGoalDone,
  recordDigestLog,
  reopenDoneGoal,
  saveDigestSettings,
  subscribeBudgetItems,
  subscribeDigestLogs,
  subscribeDigestSettings,
  subscribeGoals,
  subscribeLosses,
  subscribeTrades,
  syncLocalWorkspaceToCloud,
  SyncScope,
  toggleTradeFlag,
  updateBudgetItem,
  updateDoneGoalNotes,
  updateGoalDetails,
} from './lib/firestoreService';
import { sendDigestViaGmail } from './lib/gmailService';
import {
  LOCAL_OWNER_ID,
  loadLocalWorkspace,
  saveLocalBudgetItems,
  saveLocalDigestLogs,
  saveLocalGoals,
  saveLocalLosses,
  saveLocalSettings,
  saveLocalTrades,
} from './lib/localStore';
import {
  BudgetItem,
  DigestLog,
  DigestSettings,
  DigestType,
  Goal,
  GoalStatus,
  LossEntry,
  OwnerPerson,
  TradeEntry,
  ViewId,
} from './types';
import { getTodayIso } from './utils/metrics';
import {
  clearSavedSyncSecret,
  deriveWorkspaceId,
  loadSavedSyncSecret,
  normalizeSyncSecret,
  readSyncSecretFromUrl,
  saveSyncSecret,
} from './utils/syncKey';

const VALID_VIEWS: ViewId[] = ['overview', 'dueby', 'done', 'losses', 'finance', 'monthly', 'digests'];

function getInitialViewFromUrl(): ViewId {
  if (typeof window === 'undefined') return 'overview';
  const param = new URLSearchParams(window.location.search).get('view') as ViewId | null;
  return param && VALID_VIEWS.includes(param) ? param : 'overview';
}

function getInitialSyncSecret(): string | null {
  if (typeof window === 'undefined') return null;
  const fromUrl = readSyncSecretFromUrl();
  if (fromUrl) {
    saveSyncSecret(fromUrl);
    return fromUrl;
  }
  return loadSavedSyncSecret();
}

function makeLocalId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const NAV_ITEMS: { id: ViewId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overall Tasks', icon: LayoutGrid },
  { id: 'dueby', label: 'Due By', icon: CalendarClock },
  { id: 'done', label: 'Done', icon: CheckCircle2 },
  { id: 'losses', label: 'Losses', icon: ShieldAlert },
  { id: 'finance', label: 'Finance Tracker', icon: Wallet },
  { id: 'monthly', label: 'Monthly Dashboard', icon: BarChart3 },
  { id: 'digests', label: 'Email Digests', icon: Mail },
];

interface PendingEmailSend {
  type: DigestType;
  recipients: string[];
  subject: string;
  htmlBody: string;
  textBody: string;
  summaryText: string;
}

interface PendingDelete {
  kind: 'goal' | 'loss' | 'trade' | 'budget';
  id: string;
  label: string;
}

function SankalpaApp() {
  const initialLocal = useMemo(() => loadLocalWorkspace(), []);

  // Optional Google connection (only needed when actually sending via Gmail or syncing to cloud)
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isConnectingGoogle, setIsConnectingGoogle] = useState(false);

  const [activeView, setActiveView] = useState<ViewId>(getInitialViewFromUrl);
  const [initialDigestTab, setInitialDigestTab] = useState<DigestType>('daily');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Instant local-first state (pre-populated with user's full plan)
  const [goals, setGoals] = useState<Goal[]>(initialLocal.goals);
  const [losses, setLosses] = useState<LossEntry[]>(initialLocal.losses);
  const [trades, setTrades] = useState<TradeEntry[]>(initialLocal.trades);
  const [budgetItems, setBudgetItems] = useState<BudgetItem[]>(initialLocal.budgetItems);
  const [digestSettingsDoc, setDigestSettingsDoc] = useState<DigestSettings>(initialLocal.settings);
  const [cloudSettingsExists, setCloudSettingsExists] = useState(false);
  const [digestLogs, setDigestLogs] = useState<DigestLog[]>(initialLocal.digestLogs);

  // Modals & action feedback
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [goalDefaultStatus, setGoalDefaultStatus] = useState<GoalStatus>('active');
  const [goalDefaultPerson, setGoalDefaultPerson] = useState<OwnerPerson>('Satya');
  const [completingGoal, setCompletingGoal] = useState<Goal | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [pendingEmail, setPendingEmail] = useState<PendingEmailSend | null>(null);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [sendFeedback, setSendFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [cloudReady, setCloudReady] = useState(false);
  const [syncNoticeDismissed, setSyncNoticeDismissed] = useState(false);

  // Private Sync Link state (zero Google login needed for cross-device sync)
  const [syncSecret, setSyncSecret] = useState<string | null>(getInitialSyncSecret);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [syncBannerMessage, setSyncBannerMessage] = useState<string | null>(null);

  // Prefer Private Sync Link workspace over Google user UID so connecting Gmail never swaps boards
  const googleUser = user && !user.isAnonymous ? user : null;
  const activeScope: SyncScope | null = useMemo(() => {
    if (workspaceId) return { root: 'workspaces', id: workspaceId };
    if (googleUser?.uid) return { root: 'users', id: googleUser.uid };
    return null;
  }, [workspaceId, googleUser?.uid]);

  const isCloudMode = Boolean(activeScope);
  const activeOwnerId = activeScope?.id || LOCAL_OWNER_ID;

  // Clean ?sync= from the URL bar once saved into localStorage (keeps ?view= intact)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (url.searchParams.has('sync')) {
      const fromUrl = readSyncSecretFromUrl();
      url.searchParams.delete('sync');
      window.history.replaceState({}, '', url.toString());
      if (fromUrl) {
        setSyncBannerMessage('Private Sync Link connected — your changes now sync across devices.');
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, token) => {
        setUser(signedInUser);
        setAccessToken(token);
      },
      () => {
        setUser(null);
        setAccessToken(null);
        if (!syncSecret) {
          setCloudReady(false);
        }
      }
    );
    return unsubscribe;
  }, [syncSecret]);

  // Connect Private Sync Link (derives SHA-256 workspaceId & authenticates silently with Anonymous Auth)
  useEffect(() => {
    if (!syncSecret) {
      setWorkspaceId(null);
      setSyncStatus('idle');
      setSyncError(null);
      return;
    }

    let cancelled = false;
    setSyncStatus('connecting');
    setSyncError(null);

    const connectWorkspace = async () => {
      try {
        const wid = await deriveWorkspaceId(syncSecret);
        await ensureSilentAuth();
        if (cancelled) return;
        setWorkspaceId(wid);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : String(err);
        const lower = msg.toLowerCase();
        const isAnonDisabled =
          lower.includes('operation-not-allowed') ||
          lower.includes('anonymous') ||
          lower.includes('admin-restricted-operation');
        setWorkspaceId(null);
        setSyncStatus('error');
        setSyncError(
          isAnonDisabled
            ? 'One quick step needed: turn ON "Anonymous" sign-in once in Firebase Console so Private Sync Links can work without Google login.'
            : 'Could not start live sync right now. Please check your internet connection and try again.'
        );
        if (isAnonDisabled) {
          setSyncModalOpen(true);
        }
      }
    };

    void connectWorkspace();

    return () => {
      cancelled = true;
    };
  }, [syncSecret]);

  // Subscribe to Firestore whenever activeScope (Private Sync Link or Google user) is ready
  useEffect(() => {
    if (!activeScope) {
      setCloudReady(false);
      return;
    }
    let cancelled = false;
    let unsubs: Array<() => void> = [];

    const onErr = (err: unknown) => {
      console.warn('Cloud sync warning:', err);
      if (activeScope.root === 'workspaces') {
        setSyncStatus('error');
        setSyncError('Could not sync with cloud right now. Please check your connection.');
      }
      setSendFeedback({
        ok: false,
        message: 'Could not sync with cloud right now. Please check your connection and try again.',
      });
    };

    const startSync = async () => {
      try {
        const localSnapshot = loadLocalWorkspace();
        await syncLocalWorkspaceToCloud(activeScope, localSnapshot);
      } catch (err) {
        if (!cancelled) onErr(err);
      }
      if (cancelled) return;
      setCloudReady(true);
      if (activeScope.root === 'workspaces') {
        setSyncStatus('connected');
        setSyncError(null);
      }

      const u1 = subscribeGoals(
        activeScope,
        (rows) => {
          setGoals(rows);
          saveLocalGoals(rows);
        },
        onErr
      );
      const u2 = subscribeLosses(
        activeScope,
        (rows) => {
          setLosses(rows);
          saveLocalLosses(rows);
        },
        onErr
      );
      const u3 = subscribeTrades(
        activeScope,
        (rows) => {
          setTrades(rows);
          saveLocalTrades(rows);
        },
        onErr
      );
      const u4 = subscribeBudgetItems(
        activeScope,
        (rows) => {
          setBudgetItems(rows);
          saveLocalBudgetItems(rows);
        },
        onErr
      );
      const u5 = subscribeDigestSettings(
        activeScope,
        (settings) => {
          if (settings) {
            setCloudSettingsExists(true);
            setDigestSettingsDoc(settings);
            saveLocalSettings(settings);
          }
        },
        onErr
      );
      const u6 = subscribeDigestLogs(
        activeScope,
        (rows) => {
          setDigestLogs(rows);
          saveLocalDigestLogs(rows);
        },
        onErr
      );
      unsubs = [u1, u2, u3, u4, u5, u6];
    };

    void startSync();

    return () => {
      cancelled = true;
      for (const u of unsubs) u();
    };
  }, [activeScope?.root, activeScope?.id]);

  const navigate = (view: ViewId) => {
    setActiveView(view);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('view', view);
      window.history.replaceState({}, '', url.toString());
    }
  };

  const handleConnectGoogle = async () => {
    setIsConnectingGoogle(true);
    setSendFeedback(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setAccessToken(result.accessToken);
      setSendFeedback({
        ok: true,
        message: result.accessToken
          ? `Synced & Gmail connected as ${result.user.email || 'your account'}.`
          : `Cloud sync active as ${result.user.email || 'your account'}.`,
      });
    } catch (err) {
      setSendFeedback({
        ok: false,
        message:
          err instanceof Error && err.message.includes('popup')
            ? 'Google pop-up was blocked or closed. Please allow pop-ups and try again.'
            : 'Could not sign in with Google right now. Make sure this domain is authorized in Firebase.',
      });
    } finally {
      setIsConnectingGoogle(false);
    }
  };

  const handleDisconnectGoogle = async () => {
    await logout();
    setUser(null);
    setAccessToken(null);
    if (syncSecret) {
      // Keep Private Sync Link active seamlessly using silent auth
      try {
        await ensureSilentAuth();
      } catch {
        setSyncStatus('error');
      }
      return;
    }
    setCloudSettingsExists(false);
    setCloudReady(false);
    const restored = loadLocalWorkspace();
    setGoals(restored.goals);
    setLosses(restored.losses);
    setTrades(restored.trades);
    setBudgetItems(restored.budgetItems);
    setDigestSettingsDoc(restored.settings);
    setDigestLogs(restored.digestLogs);
  };

  const handleConnectSyncSecret = async (rawSecret: string) => {
    const clean = normalizeSyncSecret(rawSecret);
    saveSyncSecret(clean);
    setSyncError(null);
    setSyncBannerMessage(null);
    setSyncSecret(clean);
  };

  const handleDisconnectSyncLink = () => {
    clearSavedSyncSecret();
    setSyncSecret(null);
    setWorkspaceId(null);
    setSyncStatus('idle');
    setSyncError(null);
    setSyncBannerMessage(null);
    setSyncModalOpen(false);
    if (!googleUser?.uid) {
      setCloudSettingsExists(false);
      setCloudReady(false);
    }
    const restored = loadLocalWorkspace();
    setGoals(restored.goals);
    setLosses(restored.losses);
    setTrades(restored.trades);
    setBudgetItems(restored.budgetItems);
    setDigestSettingsDoc(restored.settings);
    setDigestLogs(restored.digestLogs);
  };

  const handleSaveGoal = async (data: {
    title: string;
    description: string;
    ownerPerson: Goal['ownerPerson'];
    category: Goal['category'];
    priority: Goal['priority'];
    status: Goal['status'];
    targetDate: string;
    targetLabel: string;
    progressScore: number;
  }) => {
    if (editingGoal) {
      const next = goals.map((g) => (g.id === editingGoal.id ? { ...g, ...data } : g));
      setGoals(next);
      saveLocalGoals(next);
      if (activeScope) {
        await updateGoalDetails(activeScope, editingGoal.id, data);
      }
    } else {
      const newId = makeLocalId('goal');
      const created: Goal = {
        id: newId,
        ownerId: activeOwnerId,
        ...data,
        completedDate: '',
        completionNotes: '',
      };
      const next = [created, ...goals];
      setGoals(next);
      saveLocalGoals(next);
      if (activeScope) {
        await createGoal(activeScope, { ...data, completedDate: '', completionNotes: '' }, newId);
      }
    }
  };

  const handleCompleteGoal = async (goalId: string, date: string, notes: string) => {
    const cleanDate = date || getTodayIso();
    const next = goals.map((g) =>
      g.id === goalId
        ? { ...g, status: 'done' as const, completedDate: cleanDate, completionNotes: notes }
        : g
    );
    setGoals(next);
    saveLocalGoals(next);
    if (activeScope) {
      await markGoalDone(activeScope, goalId, cleanDate, notes);
    }
  };

  const handleUpdateDoneNotes = async (goalId: string, date: string, notes: string) => {
    const next = goals.map((g) =>
      g.id === goalId ? { ...g, completedDate: date, completionNotes: notes } : g
    );
    setGoals(next);
    saveLocalGoals(next);
    if (activeScope) {
      await updateDoneGoalNotes(activeScope, goalId, date, notes);
    }
  };

  const handleReopenGoal = async (goalId: string) => {
    const next = goals.map((g) =>
      g.id === goalId ? { ...g, status: 'active' as const, completedDate: '' } : g
    );
    setGoals(next);
    saveLocalGoals(next);
    if (activeScope) {
      await reopenDoneGoal(activeScope, goalId);
    }
  };

  const handlePromoteGoal = async (goal: Goal) => {
    const next = goals.map((g) => (g.id === goal.id ? { ...g, status: 'active' as const } : g));
    setGoals(next);
    saveLocalGoals(next);
    if (activeScope) {
      await updateGoalDetails(activeScope, goal.id, { status: 'active' });
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const { kind, id } = pendingDelete;
      if (kind === 'goal') {
        const next = goals.filter((g) => g.id !== id);
        setGoals(next);
        saveLocalGoals(next);
        if (activeScope) await deleteGoal(activeScope, id);
      } else if (kind === 'loss') {
        const next = losses.filter((l) => l.id !== id);
        setLosses(next);
        saveLocalLosses(next);
        if (activeScope) await deleteLossEntry(activeScope, id);
      } else if (kind === 'trade') {
        const next = trades.filter((t) => t.id !== id);
        setTrades(next);
        saveLocalTrades(next);
        if (activeScope) await deleteTradeEntry(activeScope, id);
      } else if (kind === 'budget') {
        const next = budgetItems.filter((b) => b.id !== id);
        setBudgetItems(next);
        saveLocalBudgetItems(next);
        if (activeScope) await deleteBudgetItem(activeScope, id);
      }
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  const handleAddLoss = async (entry: Omit<LossEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const newId = makeLocalId('loss');
    const created: LossEntry = {
      ...entry,
      id: newId,
      ownerId: activeOwnerId,
    };
    const next = [created, ...losses];
    setLosses(next);
    saveLocalLosses(next);
    if (activeScope) {
      await createLossEntry(activeScope, entry, newId);
    }
  };

  const handleAddTrade = async (t: Omit<TradeEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    const newId = makeLocalId('trade');
    const created: TradeEntry = {
      ...t,
      id: newId,
      ownerId: activeOwnerId,
    };
    const next = [created, ...trades].sort((a, b) => b.tradeDate.localeCompare(a.tradeDate));
    setTrades(next);
    saveLocalTrades(next);
    if (activeScope) {
      await createTradeEntry(activeScope, t, newId);
    }
  };

  const handleToggleTradeFlag = async (
    id: string,
    field: 'stopLossSet' | 'exitedOnProfit' | 'movedToSeparateAccount',
    val: boolean
  ) => {
    const next = trades.map((t) => (t.id === id ? { ...t, [field]: val } : t));
    setTrades(next);
    saveLocalTrades(next);
    if (activeScope) {
      await toggleTradeFlag(activeScope, id, field, val);
    }
  };

  const handleAddBudgetItem = async (
    b: Omit<BudgetItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    const newId = makeLocalId('budget');
    const created: BudgetItem = {
      ...b,
      id: newId,
      ownerId: activeOwnerId,
    };
    const next = [...budgetItems, created];
    setBudgetItems(next);
    saveLocalBudgetItems(next);
    if (activeScope) {
      await createBudgetItem(activeScope, b, newId);
    }
  };

  const handleUpdateBudgetItem = async (
    id: string,
    patch: Partial<Pick<BudgetItem, 'amountInr' | 'verified' | 'notes'>>
  ) => {
    const next = budgetItems.map((b) => (b.id === id ? { ...b, ...patch } : b));
    setBudgetItems(next);
    saveLocalBudgetItems(next);
    if (activeScope) {
      await updateBudgetItem(activeScope, id, patch);
    }
  };

  const handleSaveSettings = async (nextSettings: Omit<DigestSettings, 'ownerId' | 'updatedAt'>) => {
    const merged: DigestSettings = {
      ...nextSettings,
      ownerId: activeOwnerId,
    };
    setDigestSettingsDoc(merged);
    saveLocalSettings(merged);
    if (activeScope) {
      await saveDigestSettings(activeScope, nextSettings, cloudSettingsExists);
      setCloudSettingsExists(true);
    }
  };

  const handleConfirmSendEmail = async () => {
    if (!pendingEmail) return;
    if (!accessToken) {
      setPendingEmail(null);
      setSendFeedback({
        ok: false,
        message: 'Connect Gmail first to send this digest from your email account.',
      });
      return;
    }

    setSendingEmail(true);
    setSendFeedback(null);
    try {
      const result = await sendDigestViaGmail(
        accessToken,
        pendingEmail.recipients,
        pendingEmail.subject,
        pendingEmail.htmlBody,
        pendingEmail.textBody
      );

      if (!result.ok) {
        setSendFeedback({
          ok: false,
          message: result.error || 'Gmail could not send this digest.',
        });
        setPendingEmail(null);
        return;
      }

      const logId = makeLocalId('digest');
      const logEntry: DigestLog = {
        id: logId,
        ownerId: activeOwnerId,
        digestType: pendingEmail.type,
        recipients: pendingEmail.recipients,
        subject: pendingEmail.subject,
        sentAtIso: new Date().toISOString(),
        summaryText: pendingEmail.summaryText,
      };
      const nextLogs = [logEntry, ...digestLogs];
      setDigestLogs(nextLogs);
      saveLocalDigestLogs(nextLogs);

      if (activeScope) {
        await recordDigestLog(
          activeScope,
          {
            digestType: pendingEmail.type,
            recipients: pendingEmail.recipients,
            subject: pendingEmail.subject,
            sentAtIso: logEntry.sentAtIso,
            summaryText: pendingEmail.summaryText,
          },
          logId
        );
      }

      setSendFeedback({
        ok: true,
        message: `Sent ${pendingEmail.type} digest to ${pendingEmail.recipients.join(', ')}.`,
      });
      setPendingEmail(null);
    } finally {
      setSendingEmail(false);
    }
  };

  const activeLabel = NAV_ITEMS.find((n) => n.id === activeView)?.label || 'Overall Tasks';
  const doneCount = goals.filter((g) => g.status === 'done').length;

  return (
    <div className="min-h-screen sankalpa-canvas flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 bg-white/78 backdrop-blur-md border-r border-white/70 shadow-[1px_0_16px_-8px_rgba(15,94,86,0.12)]">
        <div className="h-14 px-5 flex items-center border-b border-[#DCE6E3]">
          <button
            type="button"
            onClick={() => navigate('overview')}
            className="font-display text-xl font-bold tracking-tight text-[#0F5E56] whitespace-nowrap shrink-0"
          >
            Sankalpa
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#E3F5F0] text-[#0F5E56] font-semibold'
                    : 'text-[#4B5B6B] hover:bg-[#F1F7F5] hover:text-[#16202A]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'done' && doneCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-[#157347]">{doneCount}</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#DCE6E3]">
          {syncSecret ? (
            <>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F5E56]">
                <Link2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {syncStatus === 'connected'
                    ? 'Live sync active'
                    : syncStatus === 'error'
                    ? 'Setup needed'
                    : 'Syncing…'}
                </span>
              </div>
              <div className="text-[11px] text-[#6B7A8A] truncate mt-0.5">
                Private Sync Link
              </div>
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0F5E56] bg-[#E9F3F1] hover:bg-[#DCEBE8] border border-[#C6E0DB] rounded-lg transition-colors"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                Manage Sync Link
              </button>
            </>
          ) : googleUser ? (
            <>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F5E56]">
                <Cloud className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{cloudReady ? 'Synced with Google' : 'Syncing…'}</span>
              </div>
              <div className="text-[11px] font-mono text-[#6B7A8A] truncate mt-0.5">
                {googleUser.email || ''}
              </div>
              <button
                type="button"
                onClick={handleDisconnectGoogle}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#4B5B6B] hover:text-[#16202A] hover:bg-[#EFF3F5] border border-[#E1E6EB] rounded-lg transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                Sign out
              </button>
            </>
          ) : (
            <>
              <div className="text-xs font-semibold text-[#16202A]">This device only</div>
              <div className="text-[11px] text-[#6B7A8A] mt-0.5">
                No Google login needed
              </div>
              <button
                type="button"
                onClick={() => setSyncModalOpen(true)}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0F5E56] bg-[#E9F3F1] hover:bg-[#DCEBE8] border border-[#C6E0DB] rounded-lg transition-colors"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                Set up Sync Link
              </button>
              <button
                type="button"
                onClick={handleConnectGoogle}
                disabled={isConnectingGoogle}
                className="mt-2 w-full text-[11px] font-medium text-[#6B7A8A] hover:text-[#0F5E56] hover:underline disabled:opacity-60"
              >
                {isConnectingGoogle ? 'Connecting…' : 'or sync with Google'}
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[82vw] bg-white h-full flex flex-col border-r border-[#E1E6EB]">
            <div className="h-14 px-5 flex items-center justify-between border-b border-[#E1E6EB]">
              <span className="font-display text-xl font-bold text-[#0F5E56]">Sankalpa</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg text-[#4B5B6B] hover:bg-[#EFF3F5]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav aria-label="Mobile navigation" className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active ? 'bg-[#E9F3F1] text-[#0F5E56] font-semibold' : 'text-[#4B5B6B]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E1E6EB]">
              {syncSecret ? (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    setSyncModalOpen(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0F5E56] bg-[#E9F3F1] border border-[#C6E0DB] rounded-lg"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Manage Sync Link
                </button>
              ) : googleUser ? (
                <button
                  type="button"
                  onClick={handleDisconnectGoogle}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#4B5B6B] border border-[#E1E6EB] rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  Sign out
                </button>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      setSyncModalOpen(true);
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-[#0F5E56] bg-[#E9F3F1] border border-[#C6E0DB] rounded-lg"
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    Set up Sync Link
                  </button>
                  <button
                    type="button"
                    onClick={handleConnectGoogle}
                    disabled={isConnectingGoogle}
                    className="w-full text-[11px] font-medium text-[#6B7A8A] hover:text-[#0F5E56]"
                  >
                    {isConnectingGoogle ? 'Connecting…' : 'or sync with Google'}
                  </button>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-60 flex flex-col min-w-0">
        <header className="h-14 bg-white/72 backdrop-blur-md border-b border-white/70 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-lg text-[#4B5B6B] hover:bg-[#EFF3F5]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm text-[#6B7A8A] truncate">
              <span className="hidden sm:inline">Sankalpa / </span>
              <span className="font-semibold text-[#16202A]">{activeLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingGoal(null);
              setGoalDefaultPerson('Satya');
              setGoalDefaultStatus('active');
              setGoalModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            Add task
          </button>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-4 max-w-[1360px] w-full mx-auto">
          {syncBannerMessage && (
            <div className="mb-3 px-3.5 py-2 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] flex items-center justify-between gap-2 text-xs text-[#065F46]">
              <span>{syncBannerMessage}</span>
              <button
                type="button"
                onClick={() => setSyncBannerMessage(null)}
                aria-label="Dismiss message"
                className="p-1 rounded hover:bg-black/5"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {!isCloudMode && !syncNoticeDismissed && (
            <div className="mb-3 px-3.5 py-2 rounded-xl bg-white/85 backdrop-blur-sm border border-[#FCD34D] flex flex-wrap items-center justify-between gap-2 text-xs text-[#78350F]">
              <span>
                Saved on <strong>this device only</strong>. Create a Private Sync Link once to keep phone &amp; computer synced — no Google login needed.
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setSyncModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#0F5E56] hover:bg-[#0A4640] text-white font-semibold transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Create Sync Link
                </button>
                <button
                  type="button"
                  onClick={handleConnectGoogle}
                  disabled={isConnectingGoogle}
                  className="px-2 py-1 rounded-lg text-[#0F5E56] hover:bg-black/5 font-semibold disabled:opacity-60"
                >
                  {isConnectingGoogle ? 'Connecting…' : 'or Google'}
                </button>
                <button
                  type="button"
                  onClick={() => setSyncNoticeDismissed(true)}
                  aria-label="Dismiss sync notice"
                  className="p-1 rounded hover:bg-black/5 text-[#78350F]"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {activeView === 'overview' && (
            <OverviewView
              goals={goals}
              settings={digestSettingsDoc}
              onCompleteGoal={(g) => setCompletingGoal(g)}
              onEditGoal={(g) => {
                setEditingGoal(g);
                setGoalModalOpen(true);
              }}
              onPromoteGoal={handlePromoteGoal}
              onAddGoalForPerson={(person) => {
                setEditingGoal(null);
                setGoalDefaultPerson(person);
                setGoalDefaultStatus('active');
                setGoalModalOpen(true);
              }}
              onNavigate={navigate}
            />
          )}

          {activeView === 'dueby' && (
            <DueByView
              goals={goals}
              onCompleteGoal={(g) => setCompletingGoal(g)}
              onEditGoal={(g) => {
                setEditingGoal(g);
                setGoalModalOpen(true);
              }}
              onPromoteGoal={handlePromoteGoal}
            />
          )}

          {activeView === 'done' && (
            <DoneArchiveView
              goals={goals}
              onSaveNotes={handleUpdateDoneNotes}
              onReopen={handleReopenGoal}
              onRequestDelete={(g) =>
                setPendingDelete({ kind: 'goal', id: g.id, label: g.title })
              }
            />
          )}

          {activeView === 'losses' && (
            <LossesView
              losses={losses}
              onAddLoss={handleAddLoss}
              onRequestDeleteLoss={(l) =>
                setPendingDelete({ kind: 'loss', id: l.id, label: l.title })
              }
            />
          )}

          {activeView === 'finance' && (
            <FinanceView
              trades={trades}
              budgetItems={budgetItems}
              onAddTrade={handleAddTrade}
              onToggleTradeFlag={handleToggleTradeFlag}
              onRequestDeleteTrade={(t) =>
                setPendingDelete({ kind: 'trade', id: t.id, label: `${t.instrument} (${t.tradeDate})` })
              }
              onAddBudgetItem={handleAddBudgetItem}
              onUpdateBudgetItem={handleUpdateBudgetItem}
              onRequestDeleteBudgetItem={(b) =>
                setPendingDelete({ kind: 'budget', id: b.id, label: b.title })
              }
            />
          )}

          {activeView === 'monthly' && (
            <MonthlyDashboardView
              goals={goals}
              losses={losses}
              trades={trades}
              budgetItems={budgetItems}
              settings={digestSettingsDoc}
              onEmailMonthly={() => {
                setInitialDigestTab('monthly');
                navigate('digests');
              }}
            />
          )}

          {activeView === 'digests' && (
            <DigestsView
              goals={goals}
              losses={losses}
              trades={trades}
              budgetItems={budgetItems}
              settings={digestSettingsDoc}
              digestLogs={digestLogs}
              initialDigestTab={initialDigestTab}
              gmailConnected={Boolean(accessToken)}
              onConnectGmail={handleConnectGoogle}
              connectingGmail={isConnectingGoogle}
              onSaveSettings={handleSaveSettings}
              onRequestSendDigest={(type, recipients, subject, htmlBody, textBody, summaryText) => {
                setPendingEmail({ type, recipients, subject, htmlBody, textBody, summaryText });
              }}
              sending={sendingEmail}
              sendFeedback={sendFeedback}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      <GoalFormModal
        open={goalModalOpen}
        initialGoal={editingGoal}
        defaultStatus={goalDefaultStatus}
        defaultPerson={goalDefaultPerson}
        onClose={() => setGoalModalOpen(false)}
        onSubmit={handleSaveGoal}
      />

      <CompleteGoalModal
        goal={completingGoal}
        onClose={() => setCompletingGoal(null)}
        onConfirm={async (date, notes) => {
          if (!completingGoal) return;
          await handleCompleteGoal(completingGoal.id, date || getTodayIso(), notes);
        }}
      />

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="Delete record?"
        description={`This will permanently remove "${pendingDelete?.label || ''}" from your tracker.`}
        confirmLabel="Delete"
        tone="danger"
        busy={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleConfirmDelete}
      />

      <ConfirmDialog
        open={Boolean(pendingEmail)}
        title="Send email via Gmail?"
        description="Please review and confirm before sending this digest from your Gmail account."
        details={
          pendingEmail
            ? [
                `Type: ${pendingEmail.type.toUpperCase()} digest`,
                `To: ${pendingEmail.recipients.join(', ')}`,
                `Subject: ${pendingEmail.subject}`,
              ]
            : undefined
        }
        confirmLabel="Confirm & send"
        tone="brand"
        busy={sendingEmail}
        onCancel={() => setPendingEmail(null)}
        onConfirm={handleConfirmSendEmail}
      />

      <SyncLinkModal
        open={syncModalOpen}
        activeSecret={syncSecret}
        syncStatus={syncStatus}
        syncError={syncError}
        onClose={() => setSyncModalOpen(false)}
        onConnectSecret={handleConnectSyncSecret}
        onDisconnect={handleDisconnectSyncLink}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <SankalpaApp />
    </ErrorBoundary>
  );
}
