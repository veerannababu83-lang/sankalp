import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  GOAL_CATEGORIES,
  Goal,
  GoalCategory,
  GoalPriority,
  GoalStatus,
  OWNER_PEOPLE,
  OwnerPerson,
} from '../types';
import { getTodayIso } from '../utils/metrics';

interface GoalFormModalProps {
  open: boolean;
  initialGoal?: Goal | null;
  defaultStatus?: GoalStatus;
  defaultPerson?: OwnerPerson;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    ownerPerson: OwnerPerson;
    category: GoalCategory;
    priority: GoalPriority;
    status: GoalStatus;
    targetDate: string;
    targetLabel: string;
    progressScore: number;
  }) => Promise<void>;
}

export function GoalFormModal({
  open,
  initialGoal,
  defaultStatus = 'active',
  defaultPerson = 'Satya',
  onClose,
  onSubmit,
}: GoalFormModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [ownerPerson, setOwnerPerson] = useState<OwnerPerson>(defaultPerson);
  const [category, setCategory] = useState<GoalCategory>('Priority');
  const [priority, setPriority] = useState<GoalPriority>('high');
  const [status, setStatus] = useState<GoalStatus>(defaultStatus);
  const [targetDate, setTargetDate] = useState('');
  const [targetLabel, setTargetLabel] = useState('');
  const [progressScore, setProgressScore] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialGoal) {
      setTitle(initialGoal.title);
      setDescription(initialGoal.description);
      setOwnerPerson(initialGoal.ownerPerson);
      setCategory(initialGoal.category);
      setPriority(initialGoal.priority);
      setStatus(initialGoal.status);
      setTargetDate(initialGoal.targetDate);
      setTargetLabel(initialGoal.targetLabel);
      setProgressScore(initialGoal.progressScore || 0);
    } else {
      setTitle('');
      setDescription('');
      setOwnerPerson(defaultPerson);
      setCategory(defaultPerson === 'Finance' ? 'Finance' : 'Priority');
      setPriority(defaultStatus === 'future' ? 'planned' : 'high');
      setStatus(defaultStatus);
      setTargetDate('');
      setTargetLabel('');
      setProgressScore(0);
    }
    setError(null);
  }, [open, initialGoal, defaultStatus, defaultPerson]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setError('Please enter a goal title.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: cleanTitle,
        description: description.trim(),
        ownerPerson,
        category,
        priority,
        status,
        targetDate,
        targetLabel: targetLabel.trim(),
        progressScore: Number(progressScore) || 0,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save this goal.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="goal-form-title"
    >
      <div className="w-full max-w-lg bg-white border border-[#E1E6EB] rounded-xl overflow-hidden max-h-[90vh] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E1E6EB] flex items-center justify-between gap-4">
          <h2 id="goal-form-title" className="font-display text-lg font-semibold text-[#16202A]">
            {initialGoal ? 'Edit goal' : 'Add a new goal'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close goal dialog"
            className="p-1.5 rounded-lg text-[#6B7A8A] hover:text-[#16202A] hover:bg-[#EFF3F5] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="rounded-lg border border-[#F5C6C6] bg-[#FDECEC] px-3 py-2 text-xs font-medium text-[#991B1B]">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="goal-title" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
              Goal title
            </label>
            <input
              id="goal-title"
              type="text"
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Complete APPSC mock test 4"
              className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A] focus:outline-none focus:border-[#0F5E56] focus:ring-2 focus:ring-[#0F5E56]/15"
            />
          </div>

          <div>
            <label htmlFor="goal-desc" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
              Details &amp; guidance
            </label>
            <textarea
              id="goal-desc"
              rows={3}
              maxLength={1200}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Context, timing rules, or reminder note…"
              className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A] focus:outline-none focus:border-[#0F5E56] focus:ring-2 focus:ring-[#0F5E56]/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="goal-person" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
                Person / Area
              </label>
              <select
                id="goal-person"
                value={ownerPerson}
                onChange={(e) => setOwnerPerson(e.target.value as OwnerPerson)}
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm bg-white text-[#16202A] focus:outline-none focus:border-[#0F5E56]"
              >
                {OWNER_PEOPLE.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="goal-category" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
                Category
              </label>
              <select
                id="goal-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as GoalCategory)}
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm bg-white text-[#16202A] focus:outline-none focus:border-[#0F5E56]"
              >
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="goal-priority" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
                Priority
              </label>
              <select
                id="goal-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as GoalPriority)}
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm bg-white text-[#16202A] focus:outline-none focus:border-[#0F5E56]"
              >
                <option value="urgent">Urgent</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="planned">Planned</option>
              </select>
            </div>

            <div>
              <label htmlFor="goal-status" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
                List
              </label>
              <select
                id="goal-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as GoalStatus)}
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm bg-white text-[#16202A] focus:outline-none focus:border-[#0F5E56]"
              >
                <option value="active">Active goals</option>
                <option value="future">Future goals</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="goal-target-date" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
                Target date (optional)
              </label>
              <input
                id="goal-target-date"
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A] focus:outline-none focus:border-[#0F5E56]"
              />
            </div>

            <div>
              <label htmlFor="goal-target-label" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
                Schedule note
              </label>
              <input
                id="goal-target-label"
                type="text"
                maxLength={80}
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
                placeholder="e.g., By Jan 10, After Feb 21"
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A] focus:outline-none focus:border-[#0F5E56]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="goal-progress" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
              Readiness / progress ({progressScore}%)
            </label>
            <input
              id="goal-progress"
              type="range"
              min={0}
              max={100}
              value={progressScore}
              onChange={(e) => setProgressScore(Number(e.target.value))}
              className="w-full accent-[#0F5E56]"
            />
          </div>

          <div className="pt-4 border-t border-[#E1E6EB] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#4B5B6B] hover:text-[#16202A] rounded-lg hover:bg-[#EFF3F5] transition-colors whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {saving ? 'Saving…' : initialGoal ? 'Save changes' : 'Add goal'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CompleteGoalModalProps {
  goal: Goal | null;
  onClose: () => void;
  onConfirm: (completedDate: string, notes: string) => Promise<void>;
}

export function CompleteGoalModal({ goal, onClose, onConfirm }: CompleteGoalModalProps) {
  const [completedDate, setCompletedDate] = useState(getTodayIso());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!goal) return;
    setCompletedDate(goal.completedDate || getTodayIso());
    setNotes(goal.completionNotes || '');
  }, [goal]);

  if (!goal) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onConfirm(completedDate || getTodayIso(), notes.trim());
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-goal-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E1E6EB] flex items-center justify-between gap-4">
          <h2 id="complete-goal-title" className="font-display text-lg font-semibold text-[#16202A]">
            Move to Done Archive
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close completion dialog"
            className="p-1.5 rounded-lg text-[#6B7A8A] hover:text-[#16202A] hover:bg-[#EFF3F5]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="rounded-lg bg-[#ECF6F0] border border-[#CBE6D6] p-3.5">
            <div className="text-xs font-medium text-[#157347]">
              {goal.ownerPerson} · {goal.category}
            </div>
            <div className="mt-1 text-sm font-semibold text-[#16202A]">{goal.title}</div>
          </div>

          <div>
            <label htmlFor="complete-date" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
              Completed date
            </label>
            <input
              id="complete-date"
              type="date"
              required
              value={completedDate}
              onChange={(e) => setCompletedDate(e.target.value)}
              className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A] focus:outline-none focus:border-[#0F5E56]"
            />
          </div>

          <div>
            <label htmlFor="complete-notes" className="block text-xs font-semibold text-[#4B5B6B] mb-1.5">
              Completion notes (optional)
            </label>
            <textarea
              id="complete-notes"
              rows={3}
              maxLength={1500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Write what worked, score achieved, receipt number, or follow-up reminder…"
              className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A] focus:outline-none focus:border-[#0F5E56]"
            />
          </div>

          <div className="pt-3 border-t border-[#E1E6EB] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#4B5B6B] hover:text-[#16202A] rounded-lg hover:bg-[#EFF3F5] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#157347] hover:bg-[#115D39] disabled:opacity-60 rounded-lg whitespace-nowrap shrink-0"
            >
              {saving ? 'Archiving…' : 'Mark as done'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  tone?: 'brand' | 'danger';
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  details,
  confirmLabel,
  tone = 'brand',
  busy = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
        <div className="p-6">
          <h2 id="confirm-dialog-title" className="font-display text-lg font-semibold text-[#16202A]">
            {title}
          </h2>
          <p className="mt-2 text-sm text-[#4B5B6B] leading-relaxed">{description}</p>
          {details && details.length > 0 && (
            <ul className="mt-4 space-y-1.5 border-t border-b border-[#E1E6EB] py-3 text-xs text-[#16202A] font-mono">
              {details.map((line, i) => (
                <li key={i} className="break-words">
                  {line}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="px-4 py-2 text-sm font-medium text-[#4B5B6B] hover:text-[#16202A] rounded-lg hover:bg-[#EFF3F5] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className={`px-4 py-2 text-sm font-semibold text-white rounded-lg disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors ${
                tone === 'danger'
                  ? 'bg-[#B91C1C] hover:bg-[#991B1B]'
                  : 'bg-[#0F5E56] hover:bg-[#0A4640]'
              }`}
            >
              {busy ? 'Working…' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
