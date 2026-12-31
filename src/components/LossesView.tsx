import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { GOLDEN_RULES } from '../data/initialPlan';
import { LossEntry, LossType } from '../types';
import { computeLossTotals, formatInrCompact, formatInrExact } from '../utils/metrics';

interface LossesViewProps {
  losses: LossEntry[];
  onAddLoss: (entry: Omit<LossEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onRequestDeleteLoss: (entry: LossEntry) => void;
}

export function LossesView({ losses, onAddLoss, onRequestDeleteLoss }: LossesViewProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [lossType, setLossType] = useState<LossType>('stock');
  const [amountInr, setAmountInr] = useState('');
  const [whatHappened, setWhatHappened] = useState('');
  const [lessonLearned, setLessonLearned] = useState('');
  const [dateLabel, setDateLabel] = useState('');
  const [saving, setSaving] = useState(false);

  const totals = computeLossTotals(losses);
  const financialLosses = losses
    .filter((l) => l.lossType === 'stock' || l.lossType === 'rent' || l.lossType === 'other')
    .sort((a, b) => b.amountInr - a.amountInr);
  const personalLosses = losses.filter(
    (l) => l.lossType === 'health' || l.lossType === 'relationship'
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onAddLoss({
        title: title.trim(),
        lossType,
        amountInr: Math.max(0, Number(amountInr) || 0),
        whatHappened: whatHappened.trim(),
        lessonLearned: lessonLearned.trim(),
        dateLabel: dateLabel.trim() || 'Recorded',
      });
      setTitle('');
      setAmountInr('');
      setWhatHappened('');
      setLessonLearned('');
      setDateLabel('');
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#16202A]">
            Losses &amp; Mistakes
          </h1>
          <p className="mt-1 text-sm text-[#4B5B6B]">
            Honest, calm record of reported losses and hard-earned lessons to protect your future.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          {showForm ? 'Close form' : 'Log loss or mistake'}
        </button>
      </div>

      {/* Totals strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E1E6EB] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E1E6EB]">
        <div className="p-6">
          <div className="text-xs font-medium text-[#6B7A8A]">Stock market reported loss</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#B91C1C] tabular-nums">
            {formatInrCompact(totals.stockLossInr)}
          </div>
          <div className="mt-1 text-xs font-mono text-[#6B7A8A] tabular-nums">
            {formatInrExact(totals.stockLossInr)} · excl. unreported charges
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#6B7A8A]">Rent &amp; other financial losses</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
            {formatInrExact(totals.rentLossInr + totals.otherFinancialLossInr)}
          </div>
          <div className="mt-1 text-xs text-[#6B7A8A]">Confirm in writing before paying</div>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#6B7A8A]">Grand total financial losses</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#16202A] tabular-nums">
            {formatInrCompact(totals.totalFinancialLossInr)}
          </div>
          <div className="mt-1 text-xs text-[#6B7A8A]">
            {totals.nonFinancialCount} personal / health reflections
          </div>
        </div>
      </section>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E1E6EB] rounded-xl p-6 space-y-4"
        >
          <h2 className="font-display text-lg font-semibold text-[#16202A]">
            Record a new loss or lesson
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="loss-title" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                Investment or event
              </label>
              <input
                id="loss-title"
                required
                maxLength={160}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., SAL Steel"
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A]"
              />
            </div>
            <div>
              <label htmlFor="loss-type" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                Type
              </label>
              <select
                id="loss-type"
                value={lossType}
                onChange={(e) => setLossType(e.target.value as LossType)}
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm bg-white text-[#16202A]"
              >
                <option value="stock">Stock / Mutual fund</option>
                <option value="rent">Rent / Deposit</option>
                <option value="health">Health damage</option>
                <option value="relationship">Relationship conflict</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="loss-amount" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                Reported loss (INR)
              </label>
              <input
                id="loss-amount"
                type="number"
                min={0}
                value={amountInr}
                onChange={(e) => setAmountInr(e.target.value)}
                placeholder="0"
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm font-mono tabular-nums text-[#16202A]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="loss-what" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                What happened
              </label>
              <textarea
                id="loss-what"
                rows={2}
                maxLength={1000}
                value={whatHappened}
                onChange={(e) => setWhatHappened(e.target.value)}
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A]"
              />
            </div>
            <div>
              <label htmlFor="loss-lesson" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                Rule / lesson learned
              </label>
              <textarea
                id="loss-lesson"
                rows={2}
                maxLength={1000}
                value={lessonLearned}
                onChange={(e) => setLessonLearned(e.target.value)}
                className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-2">
            <input
              type="text"
              aria-label="Date or context label"
              value={dateLabel}
              onChange={(e) => setDateLabel(e.target.value)}
              placeholder="Optional label (e.g., Jan 2027)"
              maxLength={60}
              className="w-56 rounded-lg border border-[#CBD2D9] px-3 py-1.5 text-xs text-[#16202A]"
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3.5 py-2 text-xs font-medium text-[#4B5B6B] hover:bg-[#EFF3F5] rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] rounded-lg"
              >
                {saving ? 'Saving…' : 'Save entry'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Financial losses table */}
      <section className="bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E1E6EB]">
          <h2 className="font-display text-lg font-semibold text-[#16202A]">
            Financial loss review
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E1E6EB] bg-[#F9FAFB] text-xs font-semibold text-[#6B7A8A]">
                <th className="px-6 py-3">Investment / Item</th>
                <th className="px-4 py-3 text-right">Reported loss</th>
                <th className="px-4 py-3">What happened</th>
                <th className="px-4 py-3">Lesson / rule</th>
                <th className="px-4 py-3 w-12 text-right">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E1E6EB] text-sm">
              {financialLosses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-[#6B7A8A]">
                    No financial losses recorded.
                  </td>
                </tr>
              ) : (
                financialLosses.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-6 py-4 align-top">
                      <div className="font-semibold text-[#16202A]">{item.title}</div>
                      <div className="text-xs text-[#6B7A8A] mt-0.5 capitalize">
                        {item.lossType} · {item.dateLabel}
                      </div>
                    </td>
                    <td className="px-4 py-4 align-top text-right font-mono font-semibold text-[#B91C1C] tabular-nums whitespace-nowrap">
                      {item.amountInr > 0 ? formatInrCompact(item.amountInr) : '₹0'}
                      {item.amountInr >= 100000 && (
                        <div className="text-[11px] font-normal text-[#6B7A8A]">
                          {formatInrExact(item.amountInr)}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top text-xs text-[#4B5B6B] max-w-xs leading-relaxed">
                      {item.whatHappened || '—'}
                    </td>
                    <td className="px-4 py-4 align-top text-xs text-[#0F5E56] max-w-xs leading-relaxed font-medium">
                      {item.lessonLearned || '—'}
                    </td>
                    <td className="px-4 py-4 align-top text-right">
                      <button
                        type="button"
                        onClick={() => onRequestDeleteLoss(item)}
                        aria-label={`Delete "${item.title}"`}
                        className="p-1.5 rounded-lg text-[#6B7A8A] hover:text-[#B91C1C] hover:bg-[#FDECEC]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
              {financialLosses.length > 0 && (
                <tr className="bg-[#F6F8F9] font-semibold">
                  <td className="px-6 py-3.5 text-sm text-[#16202A]">
                    Total reported stock losses
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-sm text-[#B91C1C] tabular-nums">
                    {formatInrCompact(totals.stockLossInr)}
                  </td>
                  <td colSpan={3} className="px-4 py-3.5 text-xs font-normal text-[#6B7A8A]">
                    Excluding unreported charges · Plus {formatInrExact(totals.rentLossInr)} Gurgaon
                    rent loss = {formatInrCompact(totals.totalFinancialLossInr)}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Personal & health mistakes + Golden rules */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E1E6EB]">
            <h2 className="font-display text-lg font-semibold text-[#16202A]">
              Health &amp; relationship reflections
            </h2>
          </div>
          {personalLosses.length === 0 ? (
            <div className="p-6 text-sm text-[#6B7A8A]">No personal reflections added yet.</div>
          ) : (
            <ul className="divide-y divide-[#E1E6EB]">
              {personalLosses.map((item) => (
                <li key={item.id} className="px-6 py-4 flex items-start justify-between gap-4">
                  <div>
                    <div className="text-sm font-semibold text-[#16202A]">{item.title}</div>
                    <p className="mt-1 text-xs text-[#4B5B6B] leading-relaxed">
                      {item.whatHappened}
                    </p>
                    {item.lessonLearned && (
                      <p className="mt-1.5 text-xs font-medium text-[#0F5E56]">
                        Lesson: {item.lessonLearned}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteLoss(item)}
                    aria-label={`Delete "${item.title}"`}
                    className="p-1.5 rounded-lg text-[#6B7A8A] hover:text-[#B91C1C] hover:bg-[#FDECEC] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="lg:col-span-5 bg-white border border-[#E1E6EB] rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#16202A]">
            Rules built from experience
          </h2>
          <ol className="mt-4 space-y-3 text-sm text-[#4B5B6B]">
            {GOLDEN_RULES.map((rule, i) => (
              <li key={i} className="flex gap-2.5 leading-snug">
                <span className="font-mono text-xs text-[#0F5E56] mt-0.5 tabular-nums">
                  0{i + 1}.
                </span>
                <span>{rule}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}
