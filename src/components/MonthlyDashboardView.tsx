import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import {
  BudgetItem,
  DigestSettings,
  Goal,
  LossEntry,
  OWNER_PEOPLE,
  TradeEntry,
} from '../types';
import {
  computeBudgetStats,
  computeGoalStats,
  computeLossTotals,
  computeTradeStats,
  formatInrCompact,
  formatInrExact,
} from '../utils/metrics';

interface MonthlyDashboardViewProps {
  goals: Goal[];
  losses: LossEntry[];
  trades: TradeEntry[];
  budgetItems: BudgetItem[];
  settings: DigestSettings;
  onEmailMonthly: () => void;
}

const HORIZON_IMAGE_SRC = '/src/assets/images/monthly_horizon_banner_1798738999508.jpg';

export function MonthlyDashboardView({
  goals,
  losses,
  trades,
  budgetItems,
  settings,
  onEmailMonthly,
}: MonthlyDashboardViewProps) {
  const [bannerFailed, setBannerFailed] = useState(false);

  const monthLabel = new Date().toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
  const goalStats = computeGoalStats(goals);
  const lossTotals = computeLossTotals(losses);
  const tradeStats = computeTradeStats(trades);
  const budgetStats = computeBudgetStats(budgetItems);

  const stockLosses = losses
    .filter((l) => l.lossType === 'stock' || l.lossType === 'rent')
    .filter((l) => l.amountInr > 0)
    .sort((a, b) => b.amountInr - a.amountInr);
  const maxLoss = Math.max(1, ...stockLosses.map((l) => l.amountInr));

  return (
    <div className="space-y-8">
      {/* Uplifting Editorial Horizon Banner */}
      <section className="relative rounded-2xl overflow-hidden min-h-[210px] border border-[#E1E6EB] bg-[#0F5E56]">
        {!bannerFailed ? (
          <img
            src={HORIZON_IMAGE_SRC}
            alt="Calm sunrise horizon over tranquil teal-slate water and distant hills"
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="w-full h-full object-cover object-center absolute inset-0"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-[#0F5E56] via-[#1C4D54] to-[#233745]" />
        )}
        <div className="relative bg-gradient-to-t from-black/80 via-black/45 to-black/20 p-6 sm:p-9 flex flex-col sm:flex-row sm:items-end justify-between gap-6 min-h-[210px] text-white">
          <div>
            <p className="text-xs font-medium tracking-wide text-white/85">
              Monthly Dashboard · {monthLabel}
            </p>
            <h1 className="mt-1.5 font-display text-3xl sm:text-4xl font-semibold tracking-tight text-balance">
              Clear view of progress, finances &amp; peace
            </h1>
            <p className="mt-2 text-sm text-white/85 max-w-2xl">
              Review accomplished goals versus total goals, APPSC focus ({settings.appscReadinessScore}
              /100), loss awareness, and monthly cashflow discipline.
            </p>
          </div>
          <button
            type="button"
            onClick={onEmailMonthly}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#16202A] bg-white hover:bg-[#F1F5F9] rounded-lg transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
          >
            <Mail className="w-4 h-4 text-[#0F5E56]" aria-hidden="true" />
            Email monthly dashboard
          </button>
        </div>
      </section>

      {/* High-level monthly metrics */}
      <section className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-[#E1E6EB] rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E1E6EB]">
        <div className="p-6">
          <div className="text-xs font-medium text-[#6B7A8A]">Accomplished / Total</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#157347] tabular-nums">
            {goalStats.done}/{goalStats.total}
          </div>
          <div className="mt-1 text-xs text-[#6B7A8A] tabular-nums">
            {goalStats.completionRate}% overall rate
          </div>
        </div>
        <div className="p-6 border-l border-[#E1E6EB] lg:border-l-0">
          <div className="text-xs font-medium text-[#6B7A8A]">Done this month</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#16202A] tabular-nums">
            {goalStats.completedThisMonth}
          </div>
          <div className="mt-1 text-xs text-[#6B7A8A] tabular-nums">
            {goalStats.completedThisWeek} in past 7 days
          </div>
        </div>
        <div className="p-6">
          <div className="text-xs font-medium text-[#6B7A8A]">Stop-loss discipline</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#0F5E56] tabular-nums">
            {tradeStats.stopLossAdherencePct}%
          </div>
          <div className="mt-1 text-xs text-[#6B7A8A] tabular-nums">
            {tradeStats.totalTrades} trades logged
          </div>
        </div>
        <div className="p-6 border-l border-[#E1E6EB] lg:border-l-0">
          <div className="text-xs font-medium text-[#6B7A8A]">Financial loss log</div>
          <div className="mt-2 font-mono text-2xl font-semibold text-[#B91C1C] tabular-nums">
            {formatInrCompact(lossTotals.totalFinancialLossInr)}
          </div>
          <div className="mt-1 text-xs text-[#6B7A8A] tabular-nums">
            Stocks: {formatInrCompact(lossTotals.stockLossInr)}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Goal breakdown by person */}
        <section className="lg:col-span-6 bg-white border border-[#E1E6EB] rounded-xl p-6">
          <h2 className="font-display text-lg font-semibold text-[#16202A]">
            Goal distribution by person &amp; area
          </h2>
          <p className="mt-1 text-xs text-[#6B7A8A]">
            Done vs active vs future goals across your household plan.
          </p>

          <div className="mt-6 space-y-5">
            {OWNER_PEOPLE.map((person) => {
              const p = goalStats.byPerson[person];
              const total = Math.max(1, p.total);
              const donePct = (p.done / total) * 100;
              const activePct = (p.active / total) * 100;
              const futurePct = (p.future / total) * 100;
              return (
                <div key={person}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-[#16202A]">{person}</span>
                    <span className="font-mono text-[#6B7A8A] tabular-nums">
                      {p.done} done · {p.active} active · {p.future} future
                    </span>
                  </div>
                  <div className="h-3 w-full bg-[#EFF3F5] rounded-full overflow-hidden flex">
                    {p.done > 0 && (
                      <div className="h-full bg-[#157347]" style={{ width: `${donePct}%` }} />
                    )}
                    {p.active > 0 && (
                      <div className="h-full bg-[#0F5E56]" style={{ width: `${activePct}%` }} />
                    )}
                    {p.future > 0 && (
                      <div className="h-full bg-[#9FB3C8]" style={{ width: `${futurePct}%` }} />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-[#E1E6EB] flex flex-wrap gap-5 text-xs text-[#4B5B6B]">
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#157347]" aria-hidden="true" />
              Done
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0F5E56]" aria-hidden="true" />
              Active
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#9FB3C8]" aria-hidden="true" />
              Future
            </span>
          </div>
        </section>

        {/* Loss & Budget bars */}
        <section className="lg:col-span-6 bg-white border border-[#E1E6EB] rounded-xl p-6 flex flex-col justify-between gap-6">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#16202A]">
              Loss concentration breakdown
            </h2>
            <p className="mt-1 text-xs text-[#6B7A8A]">
              Visual reminder to always cap downside risk with strict stop-losses.
            </p>
            <div className="mt-5 space-y-4">
              {stockLosses.length === 0 ? (
                <p className="text-sm text-[#6B7A8A]">No financial losses recorded.</p>
              ) : (
                stockLosses.map((item) => (
                  <div key={item.id}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-medium text-[#16202A]">{item.title}</span>
                      <span className="font-mono font-semibold text-[#B91C1C] tabular-nums">
                        {formatInrCompact(item.amountInr)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full bg-[#EFF3F5] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#B91C1C] rounded-full"
                        style={{ width: `${Math.max(2, (item.amountInr / maxLoss) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-5 border-t border-[#E1E6EB]">
            <h3 className="text-sm font-semibold text-[#16202A]">Monthly money tracker snapshot</h3>
            <dl className="mt-3 grid grid-cols-2 gap-4 text-xs">
              <div>
                <dt className="text-[#6B7A8A]">Needed money</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-[#16202A] tabular-nums">
                  {formatInrExact(budgetStats.neededTotalInr)}
                </dd>
              </div>
              <div>
                <dt className="text-[#6B7A8A]">Reviewed / reserved</dt>
                <dd className="mt-1 font-mono text-base font-semibold text-[#0F5E56] tabular-nums">
                  {formatInrExact(budgetStats.reviewedTotalInr)}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </div>
  );
}
