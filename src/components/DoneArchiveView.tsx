import React, { useMemo, useState } from 'react';
import { RotateCcw, Trash2 } from 'lucide-react';
import { Goal } from '../types';
import { computeGoalStats, getTodayIso } from '../utils/metrics';

interface DoneArchiveViewProps {
  goals: Goal[];
  onSaveNotes: (goalId: string, completedDate: string, notes: string) => Promise<void>;
  onReopen: (goalId: string) => Promise<void>;
  onRequestDelete: (goal: Goal) => void;
}

export function DoneArchiveView({
  goals,
  onSaveNotes,
  onReopen,
  onRequestDelete,
}: DoneArchiveViewProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftDate, setDraftDate] = useState('');
  const [draftNotes, setDraftNotes] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const stats = computeGoalStats(goals);
  const doneGoals = useMemo(
    () =>
      goals
        .filter((g) => g.status === 'done')
        .sort((a, b) => (b.completedDate || '').localeCompare(a.completedDate || '')),
    [goals]
  );

  const beginEdit = (goal: Goal) => {
    setEditingId(goal.id);
    setDraftDate(goal.completedDate || getTodayIso());
    setDraftNotes(goal.completionNotes || '');
  };

  const handleSave = async (goalId: string) => {
    setSavingId(goalId);
    try {
      await onSaveNotes(goalId, draftDate || getTodayIso(), draftNotes.trim());
      setEditingId(null);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#16202A]">
          Completed Archive
        </h1>
        <p className="mt-1 text-sm text-[#4B5B6B]">
          Every finished goal rests here with its completed date and your reflection notes.
        </p>
      </div>

      {/* Summary bar */}
      <section className="grid grid-cols-3 bg-white border border-[#E1E6EB] rounded-xl divide-x divide-[#E1E6EB]">
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7A8A]">Accomplished</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#157347] tabular-nums">
            {stats.done}/{stats.total}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7A8A]">Completed this week</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#16202A] tabular-nums">
            {stats.completedThisWeek}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-[#6B7A8A]">Completed this month</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold text-[#16202A] tabular-nums">
            {stats.completedThisMonth}
          </div>
        </div>
      </section>

      <section className="bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
        {doneGoals.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="font-display text-lg font-semibold text-[#16202A]">
              No completed goals archived yet
            </h2>
            <p className="mt-1.5 text-sm text-[#6B7A8A] max-w-md mx-auto">
              When you finish a goal in Goals &amp; Tasks, click &ldquo;Mark done&rdquo; to record
              the completion date and your notes here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#E1E6EB]">
            {doneGoals.map((goal) => {
              const isEditing = editingId === goal.id;
              return (
                <li key={goal.id} className="px-6 py-5">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-[#16202A]">{goal.title}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#6B7A8A]">
                        <span className="font-semibold text-[#157347]">Done</span>
                        <span aria-hidden="true">·</span>
                        <span>{goal.ownerPerson}</span>
                        <span aria-hidden="true">·</span>
                        <span>{goal.category}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Completed {goal.completedDate || '—'}
                        </span>
                      </div>

                      {!isEditing && (
                        <div className="mt-3 text-sm text-[#4B5B6B] leading-relaxed">
                          {goal.completionNotes ? (
                            <span>Notes: {goal.completionNotes}</span>
                          ) : (
                            <span className="text-[#6B7A8A] italic">No notes added yet.</span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => beginEdit(goal)}
                        className="px-3 py-1.5 text-xs font-medium text-[#0F5E56] hover:bg-[#E9F3F1] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        {isEditing ? 'Editing…' : 'Edit notes'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onReopen(goal.id)}
                        aria-label={`Reopen "${goal.title}"`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#4B5B6B] hover:text-[#16202A] hover:bg-[#EFF3F5] rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        Reopen
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDelete(goal)}
                        aria-label={`Delete "${goal.title}"`}
                        className="p-2 rounded-lg text-[#6B7A8A] hover:text-[#B91C1C] hover:bg-[#FDECEC]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isEditing && (
                    <div className="mt-4 pt-4 border-t border-[#E1E6EB] space-y-3 max-w-2xl">
                      <div>
                        <label
                          htmlFor={`done-date-${goal.id}`}
                          className="block text-xs font-semibold text-[#4B5B6B] mb-1"
                        >
                          Completed date
                        </label>
                        <input
                          id={`done-date-${goal.id}`}
                          type="date"
                          value={draftDate}
                          onChange={(e) => setDraftDate(e.target.value)}
                          className="rounded-lg border border-[#CBD2D9] px-3 py-1.5 text-sm text-[#16202A]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor={`done-notes-${goal.id}`}
                          className="block text-xs font-semibold text-[#4B5B6B] mb-1"
                        >
                          Completion notes
                        </label>
                        <textarea
                          id={`done-notes-${goal.id}`}
                          rows={2}
                          maxLength={1500}
                          value={draftNotes}
                          onChange={(e) => setDraftNotes(e.target.value)}
                          className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A]"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleSave(goal.id)}
                          disabled={savingId === goal.id}
                          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] rounded-lg"
                        >
                          {savingId === goal.id ? 'Saving…' : 'Save notes'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-3.5 py-1.5 text-xs font-medium text-[#4B5B6B] hover:bg-[#EFF3F5] rounded-lg"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
