import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History, Zap, Eye, ArrowRight } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import type { SimulationRecord } from '../types';
import {
  EmptyState,
  ErrorBanner,
  ModalDialog,
  PageHeader,
  TableSkeleton,
  formatDateTime,
  primaryBtnClass,
  statusTextClass,
} from '../components/ui';

export function HistoryPage() {
  const [simulations, setSimulations] = useState<SimulationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<SimulationRecord | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/simulations');
      setSimulations(res.data.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load simulation history.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Simulation history"
        description="Saved reverse-BFS failure simulations recorded for this organization."
        actions={
          <Link to="/simulations" className={primaryBtnClass}>
            <Zap className="h-4 w-4" />
            <span>New Simulation</span>
          </Link>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadHistory} />}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : simulations.length === 0 ? (
        <EmptyState
          icon={History}
          title="No simulations recorded yet"
          description="Run your first failure simulation to persist blast radius metrics and recovery priorities here."
          action={
            <Link to="/simulations" className={primaryBtnClass}>
              <Zap className="h-4 w-4" />
              <span>Run Simulation</span>
            </Link>
          }
        />
      ) : (
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#1F2C44] text-xs font-medium text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3">Simulated failure</th>
                  <th className="px-4 py-3">Severity</th>
                  <th className="px-4 py-3 text-right">Failed</th>
                  <th className="px-4 py-3 text-right">Degraded</th>
                  <th className="px-4 py-3">Run by</th>
                  <th className="px-4 py-3">Date & time</th>
                  <th className="px-5 py-3 text-right">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B273E]">
                {simulations.map((sim) => (
                  <tr key={sim._id} className="hover:bg-[#1A263E]/60 transition-colors">
                    <td className="px-5 py-3 font-medium text-[#F8FAFC]">
                      {sim.failedComponentName}
                    </td>
                    <td className={`px-4 py-3 text-xs font-medium ${statusTextClass(sim.summary.severity)}`}>
                      {sim.summary.severity}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#EF4444]">
                      {sim.summary.totalFailed}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-[#F59E0B]">
                      {sim.summary.totalDegraded}
                    </td>
                    <td className="px-4 py-3 text-[#94A3B8] whitespace-nowrap">
                      {sim.createdByName || 'Workspace User'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
                      {formatDateTime(sim.createdAt)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(sim)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#22D3C5] hover:underline cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ModalDialog
        open={Boolean(selected)}
        title={selected ? `Simulation: ${selected.failedComponentName}` : ''}
        subtitle={
          selected
            ? `${formatDateTime(selected.createdAt)} · Severity: ${selected.summary.severity}`
            : undefined
        }
        onClose={() => setSelected(null)}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5 text-sm">
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{selected.summary.explanation}</p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-[#1F2C44] text-xs">
              <div>
                <div className="text-[#64748B]">Confirmed failed</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-[#EF4444]">
                  {selected.summary.totalFailed}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">Degraded</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-[#F59E0B]">
                  {selected.summary.totalDegraded}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">Direct</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-[#F8FAFC]">
                  {selected.summary.directCount}
                </div>
              </div>
              <div>
                <div className="text-[#64748B]">Indirect</div>
                <div className="mt-0.5 font-mono text-base font-semibold text-[#F8FAFC]">
                  {selected.summary.indirectCount}
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-medium text-[#94A3B8] mb-2">
                Affected components ({selected.affectedComponents.length + selected.degradedComponents.length})
              </h3>
              {selected.affectedComponents.length + selected.degradedComponents.length === 0 ? (
                <p className="text-xs text-[#64748B]">No dependent components were affected.</p>
              ) : (
                <div className="divide-y divide-[#1F2C44]">
                  {[...selected.affectedComponents, ...selected.degradedComponents]
                    .sort((a, b) => a.recoveryPriority - b.recoveryPriority)
                    .map((entry) => (
                      <div key={entry.componentId} className="py-2 flex items-start justify-between gap-4 text-xs">
                        <div>
                          <span className="font-mono text-[#64748B] mr-2">#{entry.recoveryPriority}</span>
                          <span className="font-medium text-[#F8FAFC]">{entry.name}</span>
                          <div className="text-[#94A3B8] mt-0.5">{entry.reason}</div>
                        </div>
                        <span
                          className={
                            entry.impactType === 'failed'
                              ? 'font-medium text-[#EF4444]'
                              : 'font-medium text-[#F59E0B]'
                          }
                        >
                          {entry.impactType === 'failed' ? 'Failed' : 'Degraded'}
                        </span>
                      </div>
                    ))}
                </div>
              )}
            </div>

            {selected.affectedPaths.length > 0 && (
              <div>
                <h3 className="text-xs font-medium text-[#94A3B8] mb-2">Propagation paths</h3>
                <div className="space-y-1.5">
                  {selected.affectedPaths.map((chain, i) => (
                    <div key={i} className="flex items-center gap-1.5 flex-wrap text-xs">
                      {chain.map((step, idx) => (
                        <React.Fragment key={`${step}-${idx}`}>
                          <span className={idx === 0 ? 'text-[#EF4444] font-semibold' : 'text-[#CBD5E1]'}>
                            {step}
                          </span>
                          {idx < chain.length - 1 && (
                            <ArrowRight className="h-3 w-3 text-[#64748B] shrink-0" />
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
