import React, { useCallback, useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from 'recharts';
import { ShieldAlert, Plus } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api, getApiErrorMessage } from '../services/api';
import type { RiskProfile, SpofCandidate } from '../types';
import {
  EmptyState,
  ErrorBanner,
  ModalDialog,
  PageHeader,
  TableSkeleton,
  primaryBtnClass,
  secondaryBtnClass,
  statusTextClass,
} from '../components/ui';

interface RiskResponse {
  components: RiskProfile[];
  distribution: Record<'Critical' | 'High' | 'Moderate' | 'Low', number>;
  averageRisk: number;
  spofCount: number;
  formula: string;
}

export function RisksPage() {
  const navigate = useNavigate();
  const [riskData, setRiskData] = useState<RiskResponse | null>(null);
  const [spofs, setSpofs] = useState<SpofCandidate[]>([]);
  const [spofNote, setSpofNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedRisk, setSelectedRisk] = useState<RiskProfile | null>(null);

  const loadRisks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [riskRes, spofRes] = await Promise.all([
        api.get('/risks'),
        api.get('/risks/single-points-of-failure'),
      ]);
      setRiskData(riskRes.data.data);
      setSpofs(spofRes.data.data || []);
      setSpofNote(spofRes.data.note || '');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load risk analysis.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRisks();
  }, [loadRisks]);

  if (loading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Risk analysis & SPOF detection" />
        <TableSkeleton rows={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader title="Risk analysis & SPOF detection" />
        <ErrorBanner message={error} onRetry={loadRisks} />
      </div>
    );
  }

  if (!riskData || riskData.components.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Risk analysis & SPOF detection" />
        <EmptyState
          icon={ShieldAlert}
          title="No components to score"
          description="Register components and map dependencies to generate explainable risk scores and detect potential single points of failure."
          action={
            <Link to="/components" className={primaryBtnClass}>
              Add Components
            </Link>
          }
        />
      </div>
    );
  }

  const chartData = [
    { name: 'Critical (75–100)', value: riskData.distribution.Critical, color: '#EF4444' },
    { name: 'High (50–74)', value: riskData.distribution.High, color: '#F59E0B' },
    { name: 'Moderate (25–49)', value: riskData.distribution.Moderate, color: '#60A5FA' },
    { name: 'Low (0–24)', value: riskData.distribution.Low, color: '#22C55E' },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Risk analysis & SPOF detection"
        description="Transparent heuristic scoring and structural single point of failure analysis across your dependency graph."
        actions={
          <Link to="/mitigations" className={secondaryBtnClass}>
            <Plus className="h-4 w-4" />
            <span>Create Mitigation</span>
          </Link>
        }
      />

      {/* Transparent Formula Documentation */}
      <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-5 py-4 flex flex-col gap-2">
        <div className="font-mono text-xs text-[#22D3C5]">{riskData.formula}</div>
        <p className="text-xs text-[#94A3B8] leading-relaxed">
          All four inputs are normalized to a 0–100 scale. Failure Likelihood is a user-configured
          estimate rather than an outage prediction. This formula is a transparent project-designed
          prioritization heuristic, not an industry-standard reliability model.
        </p>
      </div>

      {/* Summary & Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="grid grid-cols-2 lg:grid-cols-1 gap-4">
          <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-5 py-4">
            <div className="text-xs text-[#94A3B8]">Average risk score</div>
            <div className="mt-1 font-mono text-3xl font-semibold tabular-nums text-[#F8FAFC]">
              {riskData.averageRisk}
              <span className="text-sm font-normal text-[#64748B]">/100</span>
            </div>
          </div>
          <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-5 py-4">
            <div className="text-xs text-[#94A3B8]">Potential SPOFs</div>
            <div className="mt-1 font-mono text-3xl font-semibold tabular-nums text-[#F59E0B]">
              {riskData.spofCount}
            </div>
            <div className="mt-1 text-xs text-[#64748B]">Based on recorded model</div>
          </div>
        </div>

        <section className="lg:col-span-2 rounded-lg border border-[#23304A] bg-[#151F33] p-5">
          <h2 className="text-sm font-semibold text-[#F8FAFC] mb-4">Risk distribution</h2>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 4, right: 8, left: -24, bottom: 0 }}>
                <XAxis
                  dataKey="name"
                  stroke="#64748B"
                  tick={{ fill: '#94A3B8', fontSize: 11 }}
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
                <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={56}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* SPOF Section */}
      <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1F2C44]">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">
            Potential single points of failure ({spofs.length})
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">{spofNote}</p>
        </div>

        {spofs.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[#94A3B8]">
            No unmitigated required bottlenecks detected in the current dependency model.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#1F2C44] text-xs font-medium text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3">Component</th>
                  <th className="px-4 py-3 text-right">Dependents</th>
                  <th className="px-4 py-3">Affected critical services</th>
                  <th className="px-4 py-3">Alternatives</th>
                  <th className="px-4 py-3">Suggested mitigation</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B273E]">
                {spofs.map((item) => (
                  <tr key={item.componentId} className="hover:bg-[#1A263E]/60 transition-colors align-top">
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-[#F8FAFC]">{item.name}</div>
                      <div className="text-xs text-[#94A3B8] mt-0.5">{item.type}</div>
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono tabular-nums text-[#F8FAFC]">
                      {item.dependentCount}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#CBD5E1] max-w-[200px]">
                      {item.affectedCriticalServices.length > 0
                        ? item.affectedCriticalServices.map((s) => s.name).join(', ')
                        : 'None'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#F59E0B] whitespace-nowrap">
                      {item.alternativeStatus}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#94A3B8] max-w-xs leading-relaxed">
                      {item.suggestedMitigation}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => navigate(`/mitigations?componentId=${item.componentId}`)}
                        className="text-xs font-medium text-[#22D3C5] hover:underline cursor-pointer"
                      >
                        Add task
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Risk Ranking Table */}
      <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#1F2C44]">
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Component risk ranking</h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Select any component to inspect its factor weights and contribution breakdown.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#1F2C44] text-xs font-medium text-[#94A3B8]">
              <tr>
                <th className="px-5 py-3">Component</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3 text-right">Criticality</th>
                <th className="px-4 py-3 text-right">Impact</th>
                <th className="px-4 py-3 text-right">Likelihood</th>
                <th className="px-4 py-3 text-right">Alternatives</th>
                <th className="px-5 py-3 text-right">Risk Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B273E]">
              {riskData.components.map((comp) => (
                <tr
                  key={comp.componentId}
                  onClick={() => setSelectedRisk(comp)}
                  className="hover:bg-[#1A263E]/60 transition-colors cursor-pointer"
                >
                  <td className="px-5 py-3">
                    <div className="font-medium text-[#F8FAFC]">
                      {comp.name}
                      {comp.isSpof && (
                        <span className="ml-2 text-xs font-normal text-[#F59E0B]">· SPOF</span>
                      )}
                    </div>
                    <div className="text-xs text-[#94A3B8]">{comp.type}</div>
                  </td>
                  <td className={`px-4 py-3 text-xs font-medium ${statusTextClass(comp.riskCategory)}`}>
                    {comp.riskCategory}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                    {comp.factors.criticality}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                    {comp.factors.impact}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                    {comp.factors.failureLikelihood}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-[#CBD5E1]">
                    {comp.factors.alternativeAvailability}
                  </td>
                  <td className={`px-5 py-3 text-right font-mono font-semibold tabular-nums ${statusTextClass(comp.riskCategory)}`}>
                    {comp.riskScore}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <ModalDialog
        open={Boolean(selectedRisk)}
        title={selectedRisk ? `${selectedRisk.name} — Risk breakdown` : ''}
        subtitle={selectedRisk ? `${selectedRisk.riskScore}/100 (${selectedRisk.riskCategory})` : undefined}
        onClose={() => setSelectedRisk(null)}
      >
        {selectedRisk && (
          <div className="space-y-4 text-sm">
            <p className="text-xs text-[#CBD5E1] leading-relaxed">{selectedRisk.explanation}</p>
            <div className="divide-y divide-[#1F2C44] border-y border-[#1F2C44] text-xs">
              <div className="py-2.5 flex justify-between">
                <span className="text-[#94A3B8]">Criticality (35% weight × {selectedRisk.factors.criticality})</span>
                <span className="font-mono tabular-nums text-[#F8FAFC]">+{selectedRisk.breakdown.criticalityContribution}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#94A3B8]">Impact (25% weight × {selectedRisk.factors.impact})</span>
                <span className="font-mono tabular-nums text-[#F8FAFC]">+{selectedRisk.breakdown.impactContribution}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#94A3B8]">Failure Likelihood (20% weight × {selectedRisk.factors.failureLikelihood})</span>
                <span className="font-mono tabular-nums text-[#F8FAFC]">+{selectedRisk.breakdown.likelihoodContribution}</span>
              </div>
              <div className="py-2.5 flex justify-between">
                <span className="text-[#94A3B8]">
                  Redundancy Gap (20% weight × (100 - {selectedRisk.factors.alternativeAvailability}))
                </span>
                <span className="font-mono tabular-nums text-[#F8FAFC]">+{selectedRisk.breakdown.redundancyContribution}</span>
              </div>
              <div className="py-3 flex justify-between text-sm font-semibold">
                <span className="text-[#F8FAFC]">Total Risk Score</span>
                <span className={`font-mono tabular-nums ${statusTextClass(selectedRisk.riskCategory)}`}>
                  {selectedRisk.riskScore} / 100
                </span>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const id = selectedRisk.componentId;
                  setSelectedRisk(null);
                  navigate(`/mitigations?componentId=${id}`);
                }}
                className={primaryBtnClass}
              >
                Create Mitigation Task
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
