import React, { useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import { BudgetBucket, BudgetItem, TradeEntry } from '../types';
import {
  computeBudgetStats,
  computeTradeStats,
  formatInrExact,
  getMonthKey,
  getTodayIso,
} from '../utils/metrics';

interface FinanceViewProps {
  trades: TradeEntry[];
  budgetItems: BudgetItem[];
  onAddTrade: (t: Omit<TradeEntry, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onToggleTradeFlag: (
    tradeId: string,
    field: 'stopLossSet' | 'exitedOnProfit' | 'movedToSeparateAccount',
    value: boolean
  ) => Promise<void>;
  onRequestDeleteTrade: (trade: TradeEntry) => void;
  onAddBudgetItem: (
    b: Omit<BudgetItem, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => Promise<void>;
  onUpdateBudgetItem: (
    itemId: string,
    patch: Partial<Pick<BudgetItem, 'amountInr' | 'verified' | 'notes'>>
  ) => Promise<void>;
  onRequestDeleteBudgetItem: (item: BudgetItem) => void;
}

export function FinanceView({
  trades,
  budgetItems,
  onAddTrade,
  onToggleTradeFlag,
  onRequestDeleteTrade,
  onAddBudgetItem,
  onUpdateBudgetItem,
  onRequestDeleteBudgetItem,
}: FinanceViewProps) {
  const [tab, setTab] = useState<'trades' | 'budget'>('trades');

  // Trade form state
  const [tradeDate, setTradeDate] = useState(getTodayIso());
  const [instrument, setInstrument] = useState('');
  const [investedInr, setInvestedInr] = useState('');
  const [profitLossInr, setProfitLossInr] = useState('');
  const [stopLossSet, setStopLossSet] = useState(true);
  const [exitedOnProfit, setExitedOnProfit] = useState(false);
  const [movedToSeparateAccount, setMovedToSeparateAccount] = useState(false);
  const [tradeNotes, setTradeNotes] = useState('');
  const [savingTrade, setSavingTrade] = useState(false);

  // Budget form state
  const [bucket, setBucket] = useState<BudgetBucket>('needed');
  const [budgetTitle, setBudgetTitle] = useState('');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetNotes, setBudgetNotes] = useState('');
  const [savingBudget, setSavingBudget] = useState(false);

  // Local inline amount edits
  const [amountDrafts, setAmountDrafts] = useState<Record<string, string>>({});

  const tradeStats = computeTradeStats(trades);
  const budgetStats = computeBudgetStats(budgetItems);

  const neededItems = budgetItems.filter((b) => b.bucket === 'needed');
  const reviewedItems = budgetItems.filter((b) => b.bucket === 'reviewed');
  const odCheckItems = budgetItems.filter((b) => b.bucket === 'od_credit_check');

  const handleTradeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!instrument.trim()) return;
    setSavingTrade(true);
    try {
      await onAddTrade({
        tradeDate: tradeDate || getTodayIso(),
        instrument: instrument.trim(),
        investedInr: Math.max(0, Number(investedInr) || 0),
        profitLossInr: Number(profitLossInr) || 0,
        stopLossSet,
        exitedOnProfit,
        movedToSeparateAccount,
        notes: tradeNotes.trim(),
      });
      setInstrument('');
      setInvestedInr('');
      setProfitLossInr('');
      setTradeNotes('');
      setExitedOnProfit(false);
      setMovedToSeparateAccount(false);
    } finally {
      setSavingTrade(false);
    }
  };

  const handleBudgetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budgetTitle.trim()) return;
    setSavingBudget(true);
    try {
      await onAddBudgetItem({
        monthKey: getMonthKey(),
        bucket,
        title: budgetTitle.trim(),
        amountInr: Math.max(0, Number(budgetAmount) || 0),
        verified: false,
        dateLabel: 'This month',
        notes: budgetNotes.trim(),
      });
      setBudgetTitle('');
      setBudgetAmount('');
      setBudgetNotes('');
    } finally {
      setSavingBudget(false);
    }
  };

  const commitInlineAmount = async (item: BudgetItem) => {
    const raw = amountDrafts[item.id];
    if (raw === undefined) return;
    const num = Math.max(0, Number(raw) || 0);
    if (num !== item.amountInr) {
      await onUpdateBudgetItem(item.id, { amountInr: num });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#16202A]">
            Finance &amp; Money Tracker
          </h1>
          <p className="mt-1 text-sm text-[#4B5B6B]">
            Log daily trades with stop-loss checks, move profits to a separate account, and verify OD
            and credit card spending.
          </p>
        </div>

        <div role="tablist" aria-label="Finance section" className="inline-flex p-1 bg-[#EFF3F5] rounded-lg self-start sm:self-auto">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'trades'}
            onClick={() => setTab('trades')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'trades' ? 'bg-white text-[#16202A] shadow-sm' : 'text-[#4B5B6B] hover:text-[#16202A]'
            }`}
          >
            Daily Trades &amp; Profit
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'budget'}
            onClick={() => setTab('budget')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              tab === 'budget' ? 'bg-white text-[#16202A] shadow-sm' : 'text-[#4B5B6B] hover:text-[#16202A]'
            }`}
          >
            Monthly Money &amp; OD Check
          </button>
        </div>
      </div>

      {tab === 'trades' ? (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E1E6EB] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E1E6EB]">
            <div className="p-5">
              <div className="text-xs font-medium text-[#6B7A8A]">Total invested</div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-[#16202A] tabular-nums">
                {formatInrExact(tradeStats.totalInvestedInr)}
              </div>
            </div>
            <div className="p-5 border-l border-[#E1E6EB] lg:border-l-0">
              <div className="text-xs font-medium text-[#6B7A8A]">Net trade P&amp;L</div>
              <div
                className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
                  tradeStats.netProfitLossInr >= 0 ? 'text-[#157347]' : 'text-[#B91C1C]'
                }`}
              >
                {formatInrExact(tradeStats.netProfitLossInr)}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-[#6B7A8A]">Stop-loss adherence</div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-[#0F5E56] tabular-nums">
                {tradeStats.stopLossAdherencePct}%
              </div>
            </div>
            <div className="p-5 border-l border-[#E1E6EB] lg:border-l-0">
              <div className="text-xs font-medium text-[#6B7A8A]">Profits separated</div>
              <div className="mt-1.5 font-mono text-xl font-semibold text-[#16202A] tabular-nums">
                {tradeStats.separatedProfitCount}/{tradeStats.totalTrades}
              </div>
            </div>
          </section>

          <form
            onSubmit={handleTradeSubmit}
            className="bg-white border border-[#E1E6EB] rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-[#16202A]">
              Log a daily trade
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="trade-date" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                  Trade date
                </label>
                <input
                  id="trade-date"
                  type="date"
                  required
                  value={tradeDate}
                  onChange={(e) => setTradeDate(e.target.value)}
                  className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A]"
                />
              </div>
              <div>
                <label htmlFor="trade-inst" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                  Stock / Fund
                </label>
                <input
                  id="trade-inst"
                  type="text"
                  required
                  maxLength={120}
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}
                  placeholder="e.g., NIFTY BEES"
                  className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A]"
                />
              </div>
              <div>
                <label htmlFor="trade-inv" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                  Invested (INR)
                </label>
                <input
                  id="trade-inv"
                  type="number"
                  min={0}
                  required
                  value={investedInr}
                  onChange={(e) => setInvestedInr(e.target.value)}
                  placeholder="25000"
                  className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm font-mono tabular-nums text-[#16202A]"
                />
              </div>
              <div>
                <label htmlFor="trade-pnl" className="block text-xs font-semibold text-[#4B5B6B] mb-1">
                  Profit / Loss (INR)
                </label>
                <input
                  id="trade-pnl"
                  type="number"
                  required
                  value={profitLossInr}
                  onChange={(e) => setProfitLossInr(e.target.value)}
                  placeholder="1200 or -500"
                  className="w-full rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm font-mono tabular-nums text-[#16202A]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1 text-xs font-medium text-[#16202A]">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={stopLossSet}
                  onChange={(e) => setStopLossSet(e.target.checked)}
                  className="w-4 h-4 accent-[#0F5E56]"
                />
                Stop-loss kept
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={exitedOnProfit}
                  onChange={(e) => setExitedOnProfit(e.target.checked)}
                  className="w-4 h-4 accent-[#0F5E56]"
                />
                Exited promptly on profit
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={movedToSeparateAccount}
                  onChange={(e) => setMovedToSeparateAccount(e.target.checked)}
                  className="w-4 h-4 accent-[#0F5E56]"
                />
                Moved to separate account
              </label>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
              <input
                type="text"
                aria-label="Trade notes"
                maxLength={600}
                value={tradeNotes}
                onChange={(e) => setTradeNotes(e.target.value)}
                placeholder="Optional note on entry/exit reason…"
                className="flex-1 rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A]"
              />
              <button
                type="submit"
                disabled={savingTrade}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {savingTrade ? 'Logging…' : 'Log trade'}
              </button>
            </div>
          </form>

          <section className="bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E1E6EB] bg-[#F9FAFB] text-xs font-semibold text-[#6B7A8A]">
                    <th className="px-6 py-3">Date / Instrument</th>
                    <th className="px-4 py-3 text-right">Invested</th>
                    <th className="px-4 py-3 text-right">Profit / Loss</th>
                    <th className="px-4 py-3">Rule checks</th>
                    <th className="px-4 py-3 w-12 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E1E6EB] text-sm">
                  {trades.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-6 py-8 text-center text-[#6B7A8A]">
                        No trades logged yet. Use the form above to record every trade with a
                        stop-loss check.
                      </td>
                    </tr>
                  ) : (
                    trades.map((t) => (
                      <tr key={t.id} className="hover:bg-[#F9FAFB]">
                        <td className="px-6 py-3.5">
                          <div className="font-semibold text-[#16202A]">{t.instrument}</div>
                          <div className="text-xs font-mono text-[#6B7A8A] tabular-nums">
                            {t.tradeDate}
                            {t.notes ? ` · ${t.notes}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#4B5B6B]">
                          {formatInrExact(t.investedInr)}
                        </td>
                        <td
                          className={`px-4 py-3.5 text-right font-mono font-semibold tabular-nums ${
                            t.profitLossInr >= 0 ? 'text-[#157347]' : 'text-[#B91C1C]'
                          }`}
                        >
                          {formatInrExact(t.profitLossInr)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => onToggleTradeFlag(t.id, 'stopLossSet', !t.stopLossSet)}
                              className={`px-2 py-1 rounded-md border font-medium transition-colors whitespace-nowrap ${
                                t.stopLossSet
                                  ? 'bg-[#ECF6F0] border-[#CBE6D6] text-[#157347]'
                                  : 'bg-[#FDECEC] border-[#F5C6C6] text-[#B91C1C]'
                              }`}
                            >
                              {t.stopLossSet ? 'Stop-loss: Yes' : 'Stop-loss: No'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onToggleTradeFlag(t.id, 'movedToSeparateAccount', !t.movedToSeparateAccount)
                              }
                              className={`px-2 py-1 rounded-md border font-medium transition-colors whitespace-nowrap ${
                                t.movedToSeparateAccount
                                  ? 'bg-[#E9F3F1] border-[#C6E0DB] text-[#0F5E56]'
                                  : 'bg-[#F9FAFB] border-[#E1E6EB] text-[#6B7A8A]'
                              }`}
                            >
                              {t.movedToSeparateAccount ? 'Profit separated' : 'Not separated'}
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => onRequestDeleteTrade(t)}
                            aria-label={`Delete trade ${t.instrument}`}
                            className="p-1.5 rounded-lg text-[#6B7A8A] hover:text-[#B91C1C] hover:bg-[#FDECEC]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : (
        <div className="space-y-6">
          <section className="grid grid-cols-1 sm:grid-cols-3 bg-white border border-[#E1E6EB] rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-[#E1E6EB]">
            <div className="p-5">
              <div className="text-xs font-medium text-[#6B7A8A]">Needed money this month</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-[#16202A] tabular-nums">
                {formatInrExact(budgetStats.neededTotalInr)}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-[#6B7A8A]">Reviewed / planned money</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-[#0F5E56] tabular-nums">
                {formatInrExact(budgetStats.reviewedTotalInr)}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs font-medium text-[#6B7A8A]">Pending OD / card checks</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold text-[#B45309] tabular-nums">
                {budgetStats.unverifiedChecksCount}
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {([
              { key: 'needed', label: 'Needed money', items: neededItems },
              { key: 'reviewed', label: 'Reviewed / allocated money', items: reviewedItems },
            ] as const).map((group) => (
              <section key={group.key} className="bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-[#E1E6EB]">
                  <h2 className="font-display text-lg font-semibold text-[#16202A]">
                    {group.label}
                  </h2>
                </div>
                <ul className="divide-y divide-[#E1E6EB]">
                  {group.items.length === 0 ? (
                    <li className="px-6 py-6 text-sm text-[#6B7A8A]">No entries yet.</li>
                  ) : (
                    group.items.map((item) => (
                      <li key={item.id} className="px-6 py-4 flex items-center justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold text-[#16202A]">{item.title}</div>
                          <div className="text-xs text-[#6B7A8A] mt-0.5">
                            {item.dateLabel}
                            {item.notes ? ` · ${item.notes}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="number"
                            min={0}
                            aria-label={`Amount for ${item.title}`}
                            value={amountDrafts[item.id] ?? String(item.amountInr)}
                            onChange={(e) =>
                              setAmountDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            onBlur={() => commitInlineAmount(item)}
                            className="w-28 rounded-lg border border-[#CBD2D9] px-2.5 py-1.5 text-right text-sm font-mono tabular-nums text-[#16202A]"
                          />
                          <button
                            type="button"
                            onClick={() => onRequestDeleteBudgetItem(item)}
                            aria-label={`Delete "${item.title}"`}
                            className="p-1.5 rounded-lg text-[#6B7A8A] hover:text-[#B91C1C] hover:bg-[#FDECEC]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </li>
                    ))
                  )}
                </ul>
              </section>
            ))}
          </div>

          {/* OD & Credit Card Verification */}
          <section className="bg-white border border-[#E1E6EB] rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E1E6EB]">
              <h2 className="font-display text-lg font-semibold text-[#16202A]">
                Daily OD &amp; credit card verification
              </h2>
            </div>
            <ul className="divide-y divide-[#E1E6EB]">
              {odCheckItems.length === 0 ? (
                <li className="px-6 py-6 text-sm text-[#6B7A8A]">
                  No OD or credit card checks added yet.
                </li>
              ) : (
                odCheckItems.map((item) => (
                  <li key={item.id} className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="text-sm font-semibold text-[#16202A]">{item.title}</div>
                      <div className="text-xs text-[#6B7A8A] mt-0.5">
                        {item.dateLabel} · {item.verified ? 'Verified accurate' : 'Needs review'}
                        {item.notes ? ` · ${item.notes}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={0}
                        aria-label={`Spend for ${item.title}`}
                        value={amountDrafts[item.id] ?? String(item.amountInr)}
                        onChange={(e) =>
                          setAmountDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        onBlur={() => commitInlineAmount(item)}
                        className="w-28 rounded-lg border border-[#CBD2D9] px-2.5 py-1.5 text-right text-sm font-mono tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() => onUpdateBudgetItem(item.id, { verified: !item.verified })}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border whitespace-nowrap ${
                          item.verified
                            ? 'bg-[#ECF6F0] border-[#CBE6D6] text-[#157347]'
                            : 'bg-[#FEF4E6] border-[#F5D6A7] text-[#B45309]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        {item.verified ? 'Verified' : 'Mark verified'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteBudgetItem(item)}
                        aria-label={`Delete "${item.title}"`}
                        className="p-1.5 rounded-lg text-[#6B7A8A] hover:text-[#B91C1C] hover:bg-[#FDECEC]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))
              )}
            </ul>
          </section>

          {/* Add budget item form */}
          <form
            onSubmit={handleBudgetSubmit}
            className="bg-white border border-[#E1E6EB] rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-semibold text-[#16202A]">
              Add monthly money or OD check item
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <select
                aria-label="Money bucket"
                value={bucket}
                onChange={(e) => setBucket(e.target.value as BudgetBucket)}
                className="rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm bg-white text-[#16202A]"
              >
                <option value="needed">Needed money</option>
                <option value="reviewed">Reviewed / planned</option>
                <option value="od_credit_check">OD / credit card check</option>
              </select>
              <input
                type="text"
                required
                aria-label="Item description"
                maxLength={160}
                value={budgetTitle}
                onChange={(e) => setBudgetTitle(e.target.value)}
                placeholder="Item name"
                className="rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A] sm:col-span-2"
              />
              <input
                type="number"
                min={0}
                aria-label="Amount in INR"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm font-mono tabular-nums text-[#16202A]"
              />
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <input
                type="text"
                aria-label="Optional note"
                maxLength={600}
                value={budgetNotes}
                onChange={(e) => setBudgetNotes(e.target.value)}
                placeholder="Optional note…"
                className="flex-1 rounded-lg border border-[#CBD2D9] px-3 py-2 text-sm text-[#16202A]"
              />
              <button
                type="submit"
                disabled={savingBudget}
                className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#0F5E56] hover:bg-[#0A4640] rounded-lg whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {savingBudget ? 'Adding…' : 'Add item'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
