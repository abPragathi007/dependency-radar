import React, { useCallback, useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import type { MitigationTask, RiskProfile, SimulationRecord, SpofCandidate } from '../types';
import {
  ErrorBanner,
  PageHeader,
  TableSkeleton,
  ToastNotice,
  formatDateTime,
  primaryBtnClass,
  secondaryBtnClass,
  statusTextClass,
} from '../components/ui';

interface ReportsPayload {
  generatedAt: string;
  totals: {
    components: number;
    dependencies: number;
    spofs: number;
    openMitigations: number;
    simulations: number;
  };
  riskDistribution: Record<'Critical' | 'High' | 'Moderate' | 'Low', number>;
  highestRiskComponents: RiskProfile[];
  singlePointsOfFailure: SpofCandidate[];
  openMitigations: MitigationTask[];
  recentSimulations: SimulationRecord[];
}

export function ReportsPage() {
  const [report, setReport] = useState<ReportsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports/summary');
      setReport(res.data.data);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load workspace report.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const downloadCsv = async (endpoint: string, filename: string, key: string) => {
    setDownloading(key);
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      setToast({ message: `Exported ${filename}.`, tone: 'success' });
    } catch (err) {
      setToast({ message: getApiErrorMessage(err, 'Failed to export CSV report.'), tone: 'error' });
    } finally {
      setDownloading('');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reports & exports" />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="space-y-6">
        <PageHeader title="Reports & exports" />
        <ErrorBanner message={error || 'Unable to load report.'} onRetry={loadReports} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & exports"
        description={`Snapshot generated ${formatDateTime(report.generatedAt)} from live workspace data.`}
        actions={
          <>
            <button
              type="button"
              disabled={downloading === 'deps'}
              onClick={() =>
                downloadCsv('/reports/dependencies.csv', 'dependency-radar-dependencies.csv', 'deps')
              }
              className={secondaryBtnClass}
            >
              <Download className="h-4 w-4" />
              <span>{downloading === 'deps' ? 'Exporting...' : 'Dependencies CSV'}</span>
            </button>
            <button
              type="button"
              disabled={downloading === 'comps'}
              onClick={() =>
                downloadCsv('/reports/components.csv', 'dependency-radar-components.csv', 'comps')
              }
              className={primaryBtnClass}
            >
              <Download className="h-4 w-4" />
              <span>{downloading === 'comps' ? 'Exporting...' : 'Components CSV'}</span>
            </button>
          </>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-4">
          <div className="text-xs text-[#94A3B8]">Components</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F8FAFC]">
            {report.totals.components}
          </div>
        </div>
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-4">
          <div className="text-xs text-[#94A3B8]">Dependencies</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#60A5FA]">
            {report.totals.dependencies}
          </div>
        </div>
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-4">
          <div className="text-xs text-[#94A3B8]">Potential SPOFs</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F59E0B]">
            {report.totals.spofs}
          </div>
        </div>
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-4">
          <div className="text-xs text-[#94A3B8]">Open mitigations</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#22D3C5]">
            {report.totals.openMitigations}
          </div>
        </div>
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-4">
          <div className="text-xs text-[#94A3B8]">Simulations run</div>
          <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F8FAFC]">
            {report.totals.simulations}
          </div>
        </div>
      </div>

      {/* Risk Distribution breakdown */}
      <section className="rounded-lg border border-[#23304A] bg-[#151F33] p-5">
        <h2 className="text-sm font-semibold text-[#F8FAFC] mb-4">Overall risk distribution</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {(['Critical', 'High', 'Moderate', 'Low'] as const).map((tier) => (
            <div key={tier} className="border-t border-[#1F2C44] pt-3">
              <div className={`text-xs font-medium ${statusTextClass(tier)}`}>{tier}</div>
              <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F8FAFC]">
                {report.riskDistribution[tier]}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1F2C44]">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Top risk components</h2>
          </div>
          {report.highestRiskComponents.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#94A3B8]">No components available.</div>
          ) : (
            <div className="divide-y divide-[#1B273E]">
              {report.highestRiskComponents.slice(0, 6).map((c) => (
                <div key={c.componentId} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-[#F8FAFC]">{c.name}</div>
                    <div className="text-xs text-[#94A3B8]">
                      {c.type} · {c.dependentCount} dependents
                    </div>
                  </div>
                  <div className={`font-mono font-semibold tabular-nums ${statusTextClass(c.riskCategory)}`}>
                    {c.riskScore} ({c.riskCategory})
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#1F2C44]">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">Recent failure simulations</h2>
          </div>
          {report.recentSimulations.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-[#94A3B8]">No simulations recorded.</div>
          ) : (
            <div className="divide-y divide-[#1B273E]">
              {report.recentSimulations.slice(0, 6).map((sim) => (
                <div key={sim._id} className="px-5 py-3 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-medium text-[#F8FAFC]">{sim.failedComponentName}</div>
                    <div className="text-xs text-[#94A3B8] font-mono tabular-nums">
                      {sim.summary.totalFailed} failed · {sim.summary.totalDegraded} degraded
                    </div>
                  </div>
                  <div className={`text-xs font-medium ${statusTextClass(sim.summary.severity)}`}>
                    {sim.summary.severity}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {toast && (
        <ToastNotice message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
