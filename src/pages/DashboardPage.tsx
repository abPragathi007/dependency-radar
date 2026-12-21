import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import { Boxes, Plus, ArrowRight, Network, ShieldAlert, Zap } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  TableSkeleton,
  formatDateTime,
  formatShortDate,
  primaryBtnClass,
  secondaryBtnClass,
  statusTextClass,
} from '../components/ui';
import type { MitigationTask, RiskProfile, SimulationRecord } from '../types';
import { useAuth } from '../context/AuthContext';

interface SummaryPayload {
  totals: {
    components: number;
    healthy: number;
    degraded: number;
    failed: number;
    maintenance: number;
    dependencies: number;
    criticalRisks: number;
    singlePointsOfFailure: number;
    openMitigations: number;
  };
  healthDistribution: Array<{ name: string; value: number; color: string }>;
  riskDistribution: Array<{ name: string; value: number; color: string }>;
  topCriticalComponents: RiskProfile[];
  recentSimulations: SimulationRecord[];
  highPriorityTasks: MitigationTask[];
}

interface ActivityEvent {
  id: string;
  kind: string;
  title: string;
  subtitle: string;
  timestamp: string;
}

export function DashboardPage() {
  const { organization } = useAuth();
  const [summary, setSummary] = useState<SummaryPayload | null>(null);
  const [activity, setActivity] = useState<ActivityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [sumRes, actRes] = await Promise.all([
        api.get('/dashboard/summary'),
        api.get('/dashboard/activity'),
      ]);
      setSummary(sumRes.data.data);
      setActivity(actRes.data.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load workspace dashboard.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Infrastructure overview"
          description="Live posture across registered components, dependencies, and resilience tasks."
        />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-lg border border-[#23304A] bg-[#151F33] animate-pulse" />
          ))}
        </div>
        <TableSkeleton rows={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Infrastructure overview" />
        <ErrorBanner message={error} onRetry={loadDashboard} />
      </div>
    );
  }

  if (!summary || summary.totals.components === 0) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Infrastructure overview"
          description="Register components manually to map dependencies, calculate risk scores, and simulate failures."
          actions={
            <Link to="/components" className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              <span>Add Component</span>
            </Link>
          }
        />
        <EmptyState
          icon={Boxes}
          title="No infrastructure registered yet"
          description="Start by adding applications, services, databases, and external providers to this workspace. Dependency Radar does not auto-discover cloud infrastructure."
          action={
            <div className="flex items-center gap-3 flex-wrap justify-center">
              <Link to="/components" className={primaryBtnClass}>
                <Plus className="h-4 w-4" />
                <span>Add First Component</span>
              </Link>
              <Link to="/dependencies" className={secondaryBtnClass}>
                <span>Define Dependencies</span>
              </Link>
            </div>
          }
        />
      </div>
    );
  }

  const { totals } = summary;
  const kpis = [
    { label: 'Total components', value: totals.components, tone: 'text-[#F8FAFC]' },
    { label: 'Healthy', value: totals.healthy, tone: 'text-[#22C55E]' },
    { label: 'Degraded', value: totals.degraded, tone: 'text-[#F59E0B]' },
    { label: 'Failed', value: totals.failed, tone: 'text-[#EF4444]' },
    { label: 'Dependencies', value: totals.dependencies, tone: 'text-[#60A5FA]' },
    { label: 'Critical risks', value: totals.criticalRisks, tone: 'text-[#EF4444]' },
    { label: 'Potential SPOFs', value: totals.singlePointsOfFailure, tone: 'text-[#F59E0B]' },
    { label: 'Open mitigations', value: totals.openMitigations, tone: 'text-[#22D3C5]' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Infrastructure overview"
        description="Real-time metrics computed from registered components, directed dependencies, and backend analysis."
        actions={
          <>
            <Link to="/graph" className={secondaryBtnClass}>
              <Network className="h-4 w-4" />
              <span>View Graph</span>
            </Link>
            <Link to="/simulations" className={primaryBtnClass}>
              <Zap className="h-4 w-4" />
              <span>Simulate Failure</span>
            </Link>
          </>
        }
      />

      {/* Infrastructure health summary computed from database counts */}
      <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-5 py-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="text-sm font-medium text-[#F8FAFC]">
            Infrastructure health summary:{' '}
            <span
              className={
                totals.failed > 0
                  ? 'text-[#EF4444]'
                  : totals.degraded > 0
                  ? 'text-[#F59E0B]'
                  : 'text-[#22C55E]'
              }
            >
              {Math.round((totals.healthy / totals.components) * 100)}% healthy
            </span>
          </div>
          <p className="text-xs text-[#94A3B8] max-w-2xl">
            {organization?.description
              ? `${organization.description} `
              : ''}
            {totals.failed > 0
              ? `${totals.failed} failed and ${totals.degraded} degraded component${totals.degraded === 1 ? '' : 's'} currently recorded. `
              : totals.degraded > 0
              ? `${totals.degraded} degraded component${totals.degraded === 1 ? '' : 's'} currently require attention. `
              : 'All registered components are currently reported healthy. '}
            {totals.singlePointsOfFailure} potential single point
            {totals.singlePointsOfFailure === 1 ? '' : 's'} of failure and {totals.openMitigations}{' '}
            open mitigation task{totals.openMitigations === 1 ? '' : 's'}.
          </p>
        </div>
        {organization?.isDemo && (
          <div className="text-xs font-medium text-[#F59E0B] whitespace-nowrap shrink-0">
            Demonstration data
          </div>
        )}
      </div>

      {/* 8 Metric Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {kpis.map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-[#23304A] bg-[#151F33] px-5 py-4"
          >
            <div className="text-xs font-medium text-[#94A3B8]">{item.label}</div>
            <div className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${item.tone}`}>
              {item.value}
            </div>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-[#23304A] bg-[#151F33] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Component health distribution</h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">Current operational status counts</p>
            </div>
            <span className="font-mono text-xs text-[#94A3B8] tabular-nums">
              {totals.healthy}/{totals.components} healthy
            </span>
          </div>
          <div className="h-56 grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={summary.healthDistribution.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={2}
                  stroke="#151F33"
                  strokeWidth={2}
                >
                  {summary.healthDistribution
                    .filter((d) => d.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#10182A',
                    border: '1px solid #23304A',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="space-y-2.5 text-sm">
              {summary.healthDistribution.map((item) => (
                <div key={item.name} className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[#CBD5E1]">
                    <span
                      className="h-2.5 w-2.5 rounded-sm shrink-0"
                      style={{ backgroundColor: item.color }}
                      aria-hidden="true"
                    />
                    <span>{item.name}</span>
                  </div>
                  <span className="font-mono tabular-nums text-[#F8FAFC]">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-[#23304A] bg-[#151F33] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F8FAFC]">Risk category distribution</h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">Heuristic scores across components</p>
            </div>
            <Link
              to="/risks"
              className="text-xs font-medium text-[#22D3C5] hover:underline whitespace-nowrap"
            >
              View analysis
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={summary.riskDistribution} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  axisLine={{ stroke: '#23304A' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#1A263E' }}
                  contentStyle={{
                    backgroundColor: '#10182A',
                    border: '1px solid #23304A',
                    borderRadius: '6px',
                    fontSize: '12px',
                    color: '#F8FAFC',
                  }}
                />
                <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={48}>
                  {summary.riskDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Top Critical Components & High Priority Mitigations */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2C44]">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Highest-risk components</h2>
            <Link
              to="/risks"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3C5] hover:underline"
            >
              <span>All scores</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#1F2C44] text-xs font-medium text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-2.5">Component</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5 text-right">Dependents</th>
                  <th className="px-5 py-2.5 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B273E]">
                {summary.topCriticalComponents.map((comp) => (
                  <tr key={comp.componentId} className="hover:bg-[#1A263E]/60 transition-colors">
                    <td className="px-5 py-3">
                      <div className="font-medium text-[#F8FAFC]">{comp.name}</div>
                      <div className="text-xs text-[#94A3B8]">{comp.type}</div>
                    </td>
                    <td className={`px-4 py-3 text-xs font-medium ${statusTextClass(comp.riskCategory)}`}>
                      {comp.riskCategory}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                      {comp.dependentCount}
                    </td>
                    <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[#F8FAFC]">
                      {comp.riskScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2C44]">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">High-priority mitigations</h2>
            <Link
              to="/mitigations"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3C5] hover:underline"
            >
              <span>Manage tasks</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {summary.highPriorityTasks.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#94A3B8]">
              No open mitigation tasks yet. Create one from Risk Analysis or Mitigations.
            </div>
          ) : (
            <div className="divide-y divide-[#1B273E]">
              {summary.highPriorityTasks.map((task) => (
                <div key={task._id} className="px-5 py-3.5 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F8FAFC] truncate">{task.title}</div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-[#94A3B8] flex-wrap">
                      <span className={statusTextClass(task.priority)}>{task.priority}</span>
                      <span aria-hidden="true">·</span>
                      <span>{task.status}</span>
                      {task.componentName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{task.componentName}</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`font-mono text-xs tabular-nums ${
                        task.isOverdue ? 'text-[#EF4444]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {task.dueDate ? formatShortDate(task.dueDate) : 'No due date'}
                    </div>
                    {task.isOverdue && (
                      <div className="text-[11px] font-medium text-[#EF4444] mt-0.5">Overdue</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Simulations & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2C44]">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Recent failure simulations</h2>
            <Link
              to="/history"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#22D3C5] hover:underline"
            >
              <span>History</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {summary.recentSimulations.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#94A3B8]">
              No simulations recorded yet. Run a reverse-BFS simulation to measure blast radius.
            </div>
          ) : (
            <div className="divide-y divide-[#1B273E]">
              {summary.recentSimulations.map((sim) => (
                <div key={sim._id} className="px-5 py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#F8FAFC] truncate">
                      {sim.failedComponentName}
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-[#94A3B8]">
                      <span className={statusTextClass(sim.summary.severity)}>
                        {sim.summary.severity} impact
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {sim.summary.totalFailed} failed, {sim.summary.totalDegraded} degraded
                      </span>
                    </div>
                  </div>
                  <div className="font-mono text-xs text-[#94A3B8] tabular-nums shrink-0">
                    {formatDateTime(sim.createdAt)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2C44]">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Recent workspace activity</h2>
            <ShieldAlert className="h-4 w-4 text-[#64748B]" />
          </div>
          {activity.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#94A3B8]">
              Activity will appear as you register components, map dependencies, and run checks.
            </div>
          ) : (
            <div className="divide-y divide-[#1B273E]">
              {activity.slice(0, 6).map((item) => (
                <div key={item.id} className="px-5 py-3 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm text-[#F8FAFC] truncate">{item.title}</div>
                    <div className="text-xs text-[#94A3B8] truncate mt-0.5">{item.subtitle}</div>
                  </div>
                  <div className="font-mono text-xs text-[#64748B] tabular-nums shrink-0">
                    {formatDateTime(item.timestamp)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
