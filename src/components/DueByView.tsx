import React, { useMemo } from 'react';
import { CalendarClock, Sunrise } from 'lucide-react';
import { Goal } from '../types';
import { computeDueByBuckets } from '../utils/metrics';
import { TaskRow } from './OverviewView';

interface DueByViewProps {
  goals: Goal[];
  onCompleteGoal: (goal: Goal) => void;
  onEditGoal: (goal: Goal) => void;
  onPromoteGoal: (goal: Goal) => void;
}

export function DueByView({
  goals,
  onCompleteGoal,
  onEditGoal,
  onPromoteGoal,
}: DueByViewProps) {
  const { dueByJan10, upcoming } = useMemo(() => computeDueByBuckets(goals), [goals]);

  return (
    <div className="space-y-5">
      {/* Header & Due Date Color Legend */}
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#16202A]">
            Due By
          </h1>
          <p className="text-sm text-[#4B5B6B] mt-0.5">
            Focus on January 10th deadlines first, followed by your upcoming timeline.
          </p>
        </div>

        <div
          aria-label="Due date color guide"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium text-[#4B5B6B]"
        >
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
            Jan 10 / Urgent
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#D97706]" aria-hidden="true" />
            Feb / Soon
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#2563EB]" aria-hidden="true" />
            Mar / Upcoming
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#0F766E]" aria-hidden="true" />
            Daily / Ongoing
          </span>
        </div>
      </div>

      {/* Section 1: Due by Jan 10th */}
      <section
        aria-labelledby="due-by-jan10-heading"
        className="bg-white/95 backdrop-blur-sm border border-[#FECACA] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(185,28,28,0.08)]"
      >
        <div className="px-4 py-3 border-b border-[#FDE2E2] bg-gradient-to-r from-[#FFF1F2] via-[#FFF5F5] to-[#FFFBFB] flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2
            id="due-by-jan10-heading"
            className="font-display text-lg font-semibold text-[#991B1B] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <CalendarClock className="w-4 h-4 text-[#DC2626] shrink-0" aria-hidden="true" />
            Due by Jan 10th
          </h2>
          <span className="text-xs text-[#9F1239]/80">Priority deadlines across everyone</span>
        </div>

        {dueByJan10.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#6B7A8A]">
            All January 10th deadlines are completed and moved to Done.
          </div>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 divide-y divide-[#F8ECEC] md:divide-y-0 md:[&>li]:border-b md:[&>li]:border-[#F8ECEC] md:[&>li:nth-child(odd)]:border-r md:[&>li:nth-child(odd)]:border-[#F8ECEC]">
            {dueByJan10.map((goal) => (
              <TaskRow
                key={goal.id}
                goal={goal}
                showOwner
                onComplete={onCompleteGoal}
                onEdit={onEditGoal}
                onPromote={onPromoteGoal}
              />
            ))}
          </ul>
        )}
      </section>

      {/* Section 2: Next Upcoming Tasks */}
      <section
        aria-labelledby="next-upcoming-heading"
        className="bg-white/95 backdrop-blur-sm border border-[#C7D2FE] rounded-2xl overflow-hidden shadow-[0_2px_12px_-4px_rgba(67,56,202,0.08)]"
      >
        <div className="px-4 py-3 border-b border-[#E0E7FF] bg-gradient-to-r from-[#EEF2FF] via-[#F5F3FF] to-[#F8FAFF] flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <h2
            id="next-upcoming-heading"
            className="font-display text-lg font-semibold text-[#3730A3] inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Sunrise className="w-4 h-4 text-[#4338CA] shrink-0" aria-hidden="true" />
            Next Upcoming Tasks
          </h2>
          <span className="text-xs text-[#4F46E5]/80">Sorted by target date · tap arrow to move to active</span>
        </div>

        {upcoming.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-[#6B7A8A]">
            No upcoming dated tasks queued yet.
          </div>
        ) : (
          <ul className="grid grid-cols-1 md:grid-cols-2 divide-y divide-[#EEF0FA] md:divide-y-0 md:[&>li]:border-b md:[&>li]:border-[#EEF0FA] md:[&>li:nth-child(odd)]:border-r md:[&>li:nth-child(odd)]:border-[#EEF0FA]">
            {upcoming.map((goal) => (
              <TaskRow
                key={goal.id}
                goal={goal}
                showOwner
                showPromote
                onComplete={onCompleteGoal}
                onEdit={onEditGoal}
                onPromote={onPromoteGoal}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
