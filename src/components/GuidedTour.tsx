import React from 'react';
import { useNavigate } from 'react-router-dom';
import { X, ArrowLeft, ArrowRight } from 'lucide-react';
import { primaryBtnClass, secondaryBtnClass } from './ui';

export interface TourStep {
  title: string;
  route: string;
  description: string;
}

export const DEMO_TOUR_STEPS: TourStep[] = [
  {
    title: 'Overview',
    route: '/',
    description:
      'Start with live infrastructure health counts, risk tier distribution, potential single points of failure, high-priority mitigations, and recent simulation activity.',
  },
  {
    title: 'Components',
    route: '/components',
    description:
      'Explore all 12 TechNova E-Commerce services, APIs, databases, external providers, and infrastructure components with criticality, status, and owner details.',
  },
  {
    title: 'Dependencies',
    route: '/dependencies',
    description:
      'Review directed A → B relationships showing which service depends on another, along with required, optional, and fallback settings.',
  },
  {
    title: 'Dependency Graph',
    route: '/graph',
    description:
      'Visualize the complete architecture interactively. Click any node to highlight its upstream dependencies and downstream dependents, zoom, pan, or search.',
  },
  {
    title: 'Failure Simulation',
    route: '/simulations',
    description:
      'Run the backend reverse-BFS simulator on Scenario A (Payment Gateway), Scenario B (Inventory Database), or Scenario C (Authentication Service) to see blast radius without altering live health.',
  },
  {
    title: 'Risk Analysis',
    route: '/risks',
    description:
      'Inspect explainable heuristic risk scores, weighted factor breakdowns, and detected single points of failure with suggested mitigations.',
  },
  {
    title: 'Mitigations',
    route: '/mitigations',
    description:
      'Manage resilience tasks such as adding payment failover, database replication, and Redis redundancy—edit, update status, filter overdue tasks, or delete.',
  },
  {
    title: 'Reports',
    route: '/reports',
    description:
      'Review the workspace-wide resilience snapshot and export safe CSV reports for components and dependency mappings.',
  },
];

export function GuidedTour({
  open,
  stepIndex,
  onStepChange,
  onClose,
}: {
  open: boolean;
  stepIndex: number;
  onStepChange: (nextIndex: number) => void;
  onClose: () => void;
}) {
  const navigate = useNavigate();

  if (!open) return null;

  const step = DEMO_TOUR_STEPS[stepIndex] || DEMO_TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === DEMO_TOUR_STEPS.length - 1;

  const goTo = (nextIdx: number) => {
    const target = DEMO_TOUR_STEPS[nextIdx];
    onStepChange(nextIdx);
    if (target) {
      navigate(target.route);
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Guided demo workspace tour"
      className="fixed bottom-5 right-5 z-50 w-[min(420px,calc(100vw-2.5rem))] rounded-lg border border-[#22D3C5]/40 bg-[#10182A] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-mono text-[11px] text-[#22D3C5] tabular-nums">
            Tour step {stepIndex + 1} of {DEMO_TOUR_STEPS.length}
          </div>
          <h3 className="mt-1 text-base font-semibold text-[#F8FAFC]">{step.title}</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Skip guided tour"
          className="rounded p-1 text-[#94A3B8] hover:bg-[#1A263E] hover:text-[#F8FAFC] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">{step.description}</p>

      {/* Progress ticks */}
      <div className="mt-4 flex items-center gap-1.5" aria-hidden="true">
        {DEMO_TOUR_STEPS.map((s, idx) => (
          <button
            key={s.title}
            type="button"
            onClick={() => goTo(idx)}
            className={`h-1 flex-1 rounded-full transition-colors cursor-pointer ${
              idx === stepIndex
                ? 'bg-[#22D3C5]'
                : idx < stepIndex
                ? 'bg-[#22D3C5]/45'
                : 'bg-[#23304A]'
            }`}
          />
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onClose}
          className="text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC] cursor-pointer"
        >
          Skip tour
        </button>
        <div className="flex items-center gap-2">
          {!isFirst && (
            <button
              type="button"
              onClick={() => goTo(stepIndex - 1)}
              className={`${secondaryBtnClass} px-3 py-1.5 text-xs`}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => (isLast ? onClose() : goTo(stepIndex + 1))}
            className={`${primaryBtnClass} px-3.5 py-1.5 text-xs`}
          >
            <span>{isLast ? 'Finish' : 'Next'}</span>
            {!isLast && <ArrowRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
