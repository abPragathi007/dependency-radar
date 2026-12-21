import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  ReactFlow,
  Background,
  MarkerType,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Zap, RotateCcw, ArrowRight, History } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { ComponentGraphNode, type GraphNodeData } from '../components/ComponentGraphNode';
import type { InfraComponent, SimulationRecord } from '../types';
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  ToastNotice,
  formatDateTime,
  inputClass,
  primaryBtnClass,
  secondaryBtnClass,
  statusTextClass,
} from '../components/ui';

const nodeTypes = { componentNode: ComponentGraphNode };

export function SimulationPage() {
  const [searchParams] = useSearchParams();
  const [components, setComponents] = useState<InfraComponent[]>([]);
  const [history, setHistory] = useState<SimulationRecord[]>([]);
  const [graphNodes, setGraphNodes] = useState<Node<GraphNodeData>[]>([]);
  const [graphEdges, setGraphEdges] = useState<Edge[]>([]);

  const [selectedId, setSelectedId] = useState(searchParams.get('componentId') || '');
  const [result, setResult] = useState<SimulationRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [compRes, histRes, graphRes] = await Promise.all([
        api.get('/components', { params: { sort: 'name' } }),
        api.get('/simulations'),
        api.get('/graph'),
      ]);
      const comps: InfraComponent[] = compRes.data.data || [];
      setComponents(comps);
      setHistory(histRes.data.data || []);
      setGraphNodes(graphRes.data.data.nodes || []);
      setGraphEdges(graphRes.data.data.edges || []);

      const paramId = searchParams.get('componentId');
      if (paramId && comps.some((c) => c._id === paramId)) {
        setSelectedId(paramId);
      } else if (!selectedId && comps.length > 0) {
        const preferred = comps.find((c) => c.slug === 'payment-gateway') || comps[0];
        setSelectedId(preferred._id);
      }
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load simulation workspace.'));
    } finally {
      setLoading(false);
    }
  }, [searchParams, selectedId]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleRun = async (overrideComponentId?: string) => {
    const targetId = overrideComponentId || selectedId;
    if (!targetId) {
      setError('Select a component to simulate.');
      return;
    }
    if (overrideComponentId) {
      setSelectedId(overrideComponentId);
    }
    setRunning(true);
    setError('');
    try {
      const res = await api.post('/simulations', { failedComponentId: targetId });
      setResult(res.data.data);
      setToast({ message: res.data.message || 'Simulation saved to history.', tone: 'success' });
      const histRes = await api.get('/simulations');
      setHistory(histRes.data.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to execute failure simulation.'));
    } finally {
      setRunning(false);
    }
  };

  const handleClear = () => {
    setResult(null);
    setError('');
  };

  const previewNodes = useMemo<Node<GraphNodeData>[]>(() => {
    if (!result) return graphNodes;
    const failedIds = new Set(result.affectedComponents.map((c) => c.componentId));
    const degradedIds = new Set(result.degradedComponents.map((c) => c.componentId));

    return graphNodes.map((n) => {
      let simState: GraphNodeData['simState'] = 'none';
      if (n.id === result.failedComponentId) simState = 'root';
      else if (failedIds.has(n.id)) simState = 'failed';
      else if (degradedIds.has(n.id)) simState = 'degraded';
      return {
        ...n,
        data: {
          ...n.data,
          simState,
          dimmed: simState === 'none',
        },
      };
    });
  }, [graphNodes, result]);

  const previewEdges = useMemo<Edge[]>(() => {
    if (!result) {
      return graphEdges.map((e) => ({
        ...e,
        type: 'smoothstep',
        markerEnd: { type: MarkerType.ArrowClosed, color: '#60A5FA', width: 16, height: 16 },
        style: { stroke: '#60A5FA', strokeWidth: 1.5 },
      }));
    }

    const impactedIds = new Set([
      result.failedComponentId,
      ...result.affectedComponents.map((c) => c.componentId),
      ...result.degradedComponents.map((c) => c.componentId),
    ]);
    const failedSet = new Set([
      result.failedComponentId,
      ...result.affectedComponents.map((c) => c.componentId),
    ]);

    return graphEdges.map((e) => {
      const active = impactedIds.has(e.source) && impactedIds.has(e.target);
      const isHardFail = active && failedSet.has(e.source) && failedSet.has(e.target);
      const color = !active ? '#23304A' : isHardFail ? '#EF4444' : '#F59E0B';
      return {
        ...e,
        type: 'smoothstep',
        animated: active,
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        style: { stroke: color, strokeWidth: active ? 2.2 : 1, opacity: active ? 1 : 0.35 },
      };
    });
  }, [graphEdges, result]);

  const recoveryOrder = useMemo(() => {
    if (!result) return [];
    const combined = [...result.affectedComponents, ...result.degradedComponents].sort(
      (a, b) => a.recoveryPriority - b.recoveryPriority
    );
    return combined;
  }, [result]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Failure simulation"
        description="Run reverse Breadth-First Search (BFS) from any failed component to trace direct, indirect, and degraded downstream impact without altering stored component health."
        actions={
          <Link to="/history" className={secondaryBtnClass}>
            <History className="h-4 w-4" />
            <span>View History</span>
          </Link>
        }
      />

      {error && <ErrorBanner message={error} onRetry={loadWorkspace} />}

      {!loading && components.length === 0 ? (
        <EmptyState
          icon={Zap}
          title="No components available to simulate"
          description="Register components and dependencies first to calculate cascading failure impact."
          action={
            <Link to="/components" className={primaryBtnClass}>
              Add Components
            </Link>
          }
        />
      ) : (
        <>
          {/* Simulation controls */}
          <div className="rounded-lg border border-[#23304A] bg-[#151F33] p-5 flex flex-col sm:flex-row sm:items-end gap-4">
            <div className="flex-1">
              <label htmlFor="sim-select" className="block text-xs font-medium text-[#CBD5E1] mb-1.5">
                Component to simulate as failed
              </label>
              <select
                id="sim-select"
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className={inputClass}
              >
                <option value="">Select component...</option>
                {components.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.type} · {c.criticality})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => handleRun()}
                disabled={running || !selectedId}
                className={primaryBtnClass}
              >
                <Zap className="h-4 w-4" />
                <span>{running ? 'Simulating...' : 'Run Simulation'}</span>
              </button>
              {result && (
                <button type="button" onClick={handleClear} className={secondaryBtnClass}>
                  <RotateCcw className="h-4 w-4" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Example Scenarios mapped dynamically to live database components */}
          {(() => {
            const scenarios = [
              {
                key: 'A',
                label: 'Scenario A: Payment Gateway',
                subtitle: 'Trace external processor outage through Payment, Order, Gateway, and Storefront.',
                slug: 'payment-gateway',
              },
              {
                key: 'B',
                label: 'Scenario B: Inventory Database',
                subtitle: 'Trace primary stock DB outage through Inventory, Order, Gateway, and Storefront.',
                slug: 'inventory-database',
              },
              {
                key: 'C',
                label: 'Scenario C: Authentication Service',
                subtitle: 'Trace identity API outage across API Gateway and Customer Web App.',
                slug: 'authentication-service',
              },
            ].filter((s) => components.some((c) => c.slug === s.slug));

            if (scenarios.length === 0) return null;

            return (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {scenarios.map((s) => {
                  const target = components.find((c) => c.slug === s.slug);
                  if (!target) return null;
                  const active = result?.failedComponentId === target._id;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      disabled={running}
                      onClick={() => handleRun(target._id)}
                      className={`text-left rounded-lg border px-4 py-3.5 transition-colors disabled:opacity-50 cursor-pointer ${
                        active
                          ? 'border-[#22D3C5] bg-[#17243B]'
                          : 'border-[#23304A] bg-[#151F33] hover:bg-[#1A263E]'
                      }`}
                    >
                      <div className="text-sm font-medium text-[#F8FAFC]">{s.label}</div>
                      <div className="mt-1 text-xs text-[#94A3B8] leading-relaxed">{s.subtitle}</div>
                    </button>
                  );
                })}
              </div>
            );
          })()}

          {result && (
            <div className="space-y-6">
              {/* Summary Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-3.5">
                  <div className="text-xs text-[#94A3B8]">Severity</div>
                  <div className={`mt-1 text-lg font-semibold ${statusTextClass(result.summary.severity)}`}>
                    {result.summary.severity}
                  </div>
                </div>
                <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-3.5">
                  <div className="text-xs text-[#94A3B8]">Total impacted</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F8FAFC]">
                    {result.summary.totalPotentiallyAffected}
                  </div>
                </div>
                <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-3.5">
                  <div className="text-xs text-[#94A3B8]">Confirmed failed</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#EF4444]">
                    {result.summary.totalFailed}
                  </div>
                </div>
                <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-3.5">
                  <div className="text-xs text-[#94A3B8]">Potentially degraded</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#F59E0B]">
                    {result.summary.totalDegraded}
                  </div>
                </div>
                <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-4 py-3.5">
                  <div className="text-xs text-[#94A3B8]">Direct / Indirect</div>
                  <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#60A5FA]">
                    {result.summary.directCount} / {result.summary.indirectCount}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-[#23304A] bg-[#151F33] px-5 py-4">
                <div className="text-xs font-medium text-[#94A3B8]">Simulation explanation</div>
                <p className="mt-1.5 text-sm text-[#E2E8F0] leading-relaxed">
                  {result.summary.explanation}
                </p>
              </div>

              {/* Blast-radius visual map */}
              <div className="h-[380px] rounded-lg border border-[#23304A] bg-[#0D1426] overflow-hidden">
                <ReactFlow
                  nodes={previewNodes}
                  edges={previewEdges}
                  nodeTypes={nodeTypes}
                  fitView
                  fitViewOptions={{ padding: 0.2 }}
                  nodesDraggable={false}
                  nodesConnectable={false}
                >
                  <Background color="#1E2B45" gap={24} size={1} />
                </ReactFlow>
              </div>

              {/* Recovery priority & affected paths */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#1F2C44]">
                    <h2 className="text-sm font-semibold text-[#F8FAFC]">
                      Affected components & recovery priority
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Priority #1: Restore root component {result.failedComponentName}
                    </p>
                  </div>
                  {recoveryOrder.length === 0 ? (
                    <div className="px-5 py-10 text-center text-sm text-[#94A3B8]">
                      No dependent components are impacted by this failure.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#1B273E]">
                      {recoveryOrder.map((entry) => (
                        <div key={entry.componentId} className="px-5 py-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <div className="text-sm font-medium text-[#F8FAFC]">
                                <span className="font-mono text-xs text-[#64748B] mr-2">
                                  #{entry.recoveryPriority}
                                </span>
                                {entry.name}
                              </div>
                              <div className="text-xs text-[#94A3B8] mt-1">{entry.reason}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div
                                className={`text-xs font-medium ${
                                  entry.impactType === 'failed'
                                    ? 'text-[#EF4444]'
                                    : 'text-[#F59E0B]'
                                }`}
                              >
                                {entry.impactType === 'failed' ? 'Failed' : 'Degraded'}
                              </div>
                              <div className="text-[11px] text-[#64748B] mt-0.5 capitalize">
                                {entry.impactLevel} · {entry.criticality}
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#1F2C44]">
                    <h2 className="text-sm font-semibold text-[#F8FAFC]">
                      Propagation paths (reverse BFS)
                    </h2>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      Causal chains starting from the root outage
                    </p>
                  </div>
                  {result.affectedPaths.length === 0 ? (
                    <div className="px-5 py-10 text-center text-sm text-[#94A3B8]">
                      Failure stays contained to the selected component.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#1B273E]">
                      {result.affectedPaths.map((chain, idx) => (
                        <div key={idx} className="px-5 py-3 flex items-center gap-2 flex-wrap text-xs">
                          {chain.map((step, i) => (
                            <React.Fragment key={`${step}-${i}`}>
                              <span
                                className={
                                  i === 0
                                    ? 'font-semibold text-[#EF4444]'
                                    : 'font-medium text-[#CBD5E1]'
                                }
                              >
                                {step}
                              </span>
                              {i < chain.length - 1 && (
                                <ArrowRight className="h-3 w-3 text-[#64748B] shrink-0" />
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* Previous runs quick selector */}
          {history.length > 0 && (
            <section className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2C44]">
                <h2 className="text-sm font-semibold text-[#F8FAFC]">Recent saved simulations</h2>
                <Link to="/history" className="text-xs font-medium text-[#22D3C5] hover:underline">
                  View all ({history.length})
                </Link>
              </div>
              <div className="divide-y divide-[#1B273E]">
                {history.slice(0, 4).map((sim) => (
                  <button
                    key={sim._id}
                    type="button"
                    onClick={() => {
                      setSelectedId(sim.failedComponentId);
                      setResult(sim);
                    }}
                    className="w-full px-5 py-3 text-left flex items-center justify-between gap-4 hover:bg-[#1A263E]/60 transition-colors cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-medium text-[#F8FAFC]">
                        {sim.failedComponentName}
                      </div>
                      <div className="text-xs text-[#94A3B8] mt-0.5 font-mono tabular-nums">
                        {sim.summary.totalFailed} failed · {sim.summary.totalDegraded} degraded ·{' '}
                        <span className={statusTextClass(sim.summary.severity)}>
                          {sim.summary.severity}
                        </span>
                      </div>
                    </div>
                    <div className="font-mono text-xs text-[#64748B] tabular-nums">
                      {formatDateTime(sim.createdAt)}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {toast && (
        <ToastNotice message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
