import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  MarkerType,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Link, useNavigate } from 'react-router-dom';
import { Network, Plus, Search, Zap, X } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import { ComponentGraphNode, type GraphNodeData } from '../components/ComponentGraphNode';
import {
  COMPONENT_STATUSES,
  COMPONENT_TYPES,
  ENVIRONMENTS,
} from '../types';
import {
  EmptyState,
  ErrorBanner,
  PageHeader,
  primaryBtnClass,
  secondaryBtnClass,
  inputClass,
  statusTextClass,
} from '../components/ui';

const nodeTypes = { componentNode: ComponentGraphNode };

export function GraphPage() {
  const navigate = useNavigate();
  const [rawNodes, setRawNodes] = useState<Node<GraphNodeData>[]>([]);
  const [rawEdges, setRawEdges] = useState<Edge[]>([]);
  const [nodes, setNodes, onNodesChange] = useNodesState<Node<GraphNodeData>>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [envFilter, setEnvFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedNode, setSelectedNode] = useState<GraphNodeData | null>(null);

  const loadGraph = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/graph');
      const incomingNodes: Node<GraphNodeData>[] = res.data.data.nodes || [];
      const incomingEdges: Edge[] = (res.data.data.edges || []).map((e: Edge) => {
        const edgeData = (e.data || {}) as {
          relationshipType?: string;
          required?: boolean;
          fallbackAvailable?: boolean;
        };
        const strokeColor = edgeData.fallbackAvailable
          ? '#22C55E'
          : edgeData.required
          ? '#60A5FA'
          : '#94A3B8';
        return {
          ...e,
          type: 'smoothstep',
          animated: false,
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: strokeColor,
            width: 18,
            height: 18,
          },
          style: {
            stroke: strokeColor,
            strokeWidth: edgeData.required ? 2 : 1.5,
            strokeDasharray: edgeData.required ? undefined : '5 4',
          },
          labelStyle: {
            fill: '#CBD5E1',
            fontSize: 10,
            fontFamily: 'DM Sans, sans-serif',
          },
          labelBgStyle: {
            fill: '#0B1020',
            fillOpacity: 0.9,
          },
          labelBgPadding: [4, 2] as [number, number],
          labelBgBorderRadius: 4,
        };
      });
      setRawNodes(incomingNodes);
      setRawEdges(incomingEdges);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dependency graph.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGraph();
  }, [loadGraph]);

  // Compute transitive upstream (depends on) and downstream (depended on by) sets for highlighting
  const lineage = useMemo(() => {
    const upstream = new Set<string>();
    const downstream = new Set<string>();
    if (!selectedNode) return { upstream, downstream, active: false };

    const startId = selectedNode.componentId;
    const forwardQueue = [startId];
    const visitedForward = new Set([startId]);
    while (forwardQueue.length > 0) {
      const curr = forwardQueue.shift()!;
      for (const e of rawEdges) {
        if (e.source === curr && !visitedForward.has(e.target)) {
          visitedForward.add(e.target);
          upstream.add(e.target);
          forwardQueue.push(e.target);
        }
      }
    }

    const reverseQueue = [startId];
    const visitedReverse = new Set([startId]);
    while (reverseQueue.length > 0) {
      const curr = reverseQueue.shift()!;
      for (const e of rawEdges) {
        if (e.target === curr && !visitedReverse.has(e.source)) {
          visitedReverse.add(e.source);
          downstream.add(e.source);
          reverseQueue.push(e.source);
        }
      }
    }

    return { upstream, downstream, active: true };
  }, [selectedNode, rawEdges]);

  // Apply search, filter, and upstream/downstream selection highlighting without losing coordinates
  useEffect(() => {
    const q = search.trim().toLowerCase();
    const visibleIds = new Set<string>();

    const nextNodes = rawNodes
      .filter((n) => {
        const d = n.data;
        if (envFilter !== 'All' && d.environment !== envFilter) return false;
        if (typeFilter !== 'All' && d.componentType !== typeFilter) return false;
        if (statusFilter !== 'All' && d.status !== statusFilter) return false;
        visibleIds.add(n.id);
        return true;
      })
      .map((n) => {
        const matchesSearch =
          !q ||
          n.data.name.toLowerCase().includes(q) ||
          n.data.slug.toLowerCase().includes(q) ||
          (n.data.owner || '').toLowerCase().includes(q);
        const inLineage =
          !lineage.active ||
          n.id === selectedNode?.componentId ||
          lineage.upstream.has(n.id) ||
          lineage.downstream.has(n.id);
        return {
          ...n,
          data: {
            ...n.data,
            highlighted:
              (Boolean(q) && matchesSearch) ||
              (lineage.active && (lineage.upstream.has(n.id) || lineage.downstream.has(n.id))),
            dimmed: (Boolean(q) && !matchesSearch) || (lineage.active && !inLineage),
          },
        };
      });

    const nextEdges = rawEdges
      .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
      .map((e) => {
        if (!lineage.active) return e;
        const selectedId = selectedNode?.componentId;
        const isUpstreamEdge =
          (e.source === selectedId || lineage.upstream.has(e.source)) &&
          lineage.upstream.has(e.target);
        const isDownstreamEdge =
          lineage.downstream.has(e.source) &&
          (e.target === selectedId || lineage.downstream.has(e.target));

        if (isUpstreamEdge) {
          return {
            ...e,
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed, color: '#22D3C5', width: 18, height: 18 },
            style: { ...e.style, stroke: '#22D3C5', strokeWidth: 2.5, opacity: 1 },
          };
        }
        if (isDownstreamEdge) {
          return {
            ...e,
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed, color: '#F59E0B', width: 18, height: 18 },
            style: { ...e.style, stroke: '#F59E0B', strokeWidth: 2.5, opacity: 1 },
          };
        }
        return {
          ...e,
          animated: false,
          style: { ...e.style, opacity: 0.2 },
        };
      });

    setNodes(nextNodes);
    setEdges(nextEdges);
  }, [rawNodes, rawEdges, search, envFilter, typeFilter, statusFilter, lineage, selectedNode, setNodes, setEdges]);

  const selectedNeighbors = useMemo(() => {
    if (!selectedNode) return { dependsOn: [], dependedBy: [] };
    const byId = new Map(rawNodes.map((n) => [n.id, n.data.name]));
    return {
      dependsOn: rawEdges
        .filter((e) => e.source === selectedNode.componentId)
        .map((e) => ({
          id: e.target,
          name: byId.get(e.target) || e.target,
          label: String(e.label || 'Requires'),
        })),
      dependedBy: rawEdges
        .filter((e) => e.target === selectedNode.componentId)
        .map((e) => ({
          id: e.source,
          name: byId.get(e.source) || e.source,
          label: String(e.label || 'Requires'),
        })),
    };
  }, [selectedNode, rawNodes, rawEdges]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Interactive dependency graph"
        description="Directed edges point from dependent to dependency (A → B means A depends on B). Click any node to inspect relationships or simulate failure."
        actions={
          <Link to="/dependencies" className={secondaryBtnClass}>
            <span>Edit Dependencies</span>
          </Link>
        }
      />

      {/* Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Highlight component by name, slug, or owner..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={envFilter}
          onChange={(e) => setEnvFilter(e.target.value)}
          className={inputClass}
          aria-label="Filter environment"
        >
          <option value="All">All environments</option>
          {ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>
              {env}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className={inputClass}
          aria-label="Filter type"
        >
          <option value="All">All types</option>
          {COMPONENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={inputClass}
          aria-label="Filter status"
        >
          <option value="All">All statuses</option>
          {COMPONENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadGraph} />}

      {!loading && rawNodes.length === 0 ? (
        <EmptyState
          icon={Network}
          title="No components to visualize"
          description="Add your first component to generate the interactive dependency graph from your database."
          action={
            <Link to="/components" className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              <span>Add First Component</span>
            </Link>
          }
        />
      ) : (
        <div className="relative h-[620px] w-full rounded-lg border border-[#23304A] bg-[#0D1426] overflow-hidden">
          {loading ? (
            <div className="flex h-full items-center justify-center text-sm text-[#94A3B8]">
              Loading dependency topology...
            </div>
          ) : (
            <ReactFlow
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onNodeClick={(_event, node) => setSelectedNode(node.data)}
              onPaneClick={() => setSelectedNode(null)}
              fitView
              fitViewOptions={{ padding: 0.22 }}
              minZoom={0.25}
              maxZoom={1.75}
            >
              <Background color="#1E2B45" gap={24} size={1} />
              <Controls showInteractive={false} />
              <MiniMap
                nodeStrokeColor="#23304A"
                nodeColor="#1F3050"
                maskColor="rgba(11, 16, 32, 0.72)"
              />
            </ReactFlow>
          )}

          {/* Legend bar */}
          <div className="pointer-events-none absolute bottom-4 left-14 hidden sm:flex items-center gap-4 rounded-md border border-[#23304A] bg-[#10182A]/95 px-3 py-1.5 text-[11px] text-[#94A3B8]">
            {lineage.active ? (
              <>
                <span className="flex items-center gap-1.5 text-[#22D3C5]">
                  <span className="inline-block h-0.5 w-4 bg-[#22D3C5]" />
                  Upstream dependencies
                </span>
                <span className="flex items-center gap-1.5 text-[#F59E0B]">
                  <span className="inline-block h-0.5 w-4 bg-[#F59E0B]" />
                  Downstream dependents
                </span>
              </>
            ) : (
              <>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-4 bg-[#60A5FA]" />
                  Required
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-4 border-t border-dashed border-[#94A3B8]" />
                  Optional
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block h-0.5 w-4 bg-[#22C55E]" />
                  Fallback available
                </span>
              </>
            )}
          </div>

          {/* Node details side drawer */}
          {selectedNode && (
            <aside className="absolute right-4 top-4 bottom-4 z-20 w-80 max-w-[calc(100%-2rem)] overflow-y-auto rounded-lg border border-[#23304A] bg-[#10182A]/98 p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold text-[#F8FAFC] truncate">
                    {selectedNode.name}
                  </h2>
                  <p className="font-mono text-xs text-[#64748B] truncate">{selectedNode.slug}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  className="rounded p-1 text-[#94A3B8] hover:bg-[#1A263E] hover:text-[#F8FAFC] cursor-pointer"
                  aria-label="Close details panel"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {selectedNode.description && (
                <p className="mt-3 text-xs leading-relaxed text-[#CBD5E1]">
                  {selectedNode.description}
                </p>
              )}

              <div className="mt-4 grid grid-cols-2 gap-3 py-3 border-y border-[#1F2C44] text-xs">
                <div>
                  <div className="text-[#64748B]">Type</div>
                  <div className="mt-0.5 text-[#F8FAFC]">{selectedNode.componentType}</div>
                </div>
                <div>
                  <div className="text-[#64748B]">Environment</div>
                  <div className="mt-0.5 text-[#F8FAFC]">{selectedNode.environment}</div>
                </div>
                <div>
                  <div className="text-[#64748B]">Status</div>
                  <div className={`mt-0.5 font-medium ${statusTextClass(selectedNode.status)}`}>
                    {selectedNode.status}
                  </div>
                </div>
                <div>
                  <div className="text-[#64748B]">Risk score</div>
                  <div
                    className={`mt-0.5 font-mono font-semibold tabular-nums ${statusTextClass(
                      selectedNode.riskCategory
                    )}`}
                  >
                    {selectedNode.riskScore}/100 ({selectedNode.riskCategory})
                  </div>
                </div>
              </div>

              {selectedNode.isSpof && (
                <div className="mt-3 rounded-md border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs text-[#FDE68A]">
                  Potential single point of failure under the current dependency model.
                </div>
              )}

              <div className="mt-4 space-y-4 text-xs">
                <div>
                  <div className="font-medium text-[#94A3B8] mb-1.5">
                    Depends on ({selectedNeighbors.dependsOn.length})
                  </div>
                  {selectedNeighbors.dependsOn.length === 0 ? (
                    <div className="text-[#64748B]">No outgoing dependencies.</div>
                  ) : (
                    <ul className="space-y-1">
                      {selectedNeighbors.dependsOn.map((d) => (
                        <li key={d.id} className="text-[#CBD5E1]">
                          <span className="text-[#F8FAFC] font-medium">{d.name}</span>
                          <span className="text-[#64748B]"> · {d.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <div className="font-medium text-[#94A3B8] mb-1.5">
                    Depended on by ({selectedNeighbors.dependedBy.length})
                  </div>
                  {selectedNeighbors.dependedBy.length === 0 ? (
                    <div className="text-[#64748B]">No incoming dependents.</div>
                  ) : (
                    <ul className="space-y-1">
                      {selectedNeighbors.dependedBy.map((d) => (
                        <li key={d.id} className="text-[#CBD5E1]">
                          <span className="text-[#F8FAFC] font-medium">{d.name}</span>
                          <span className="text-[#64748B]"> · {d.label}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-[#1F2C44]">
                <button
                  type="button"
                  onClick={() => navigate(`/simulations?componentId=${selectedNode.componentId}`)}
                  className={`${primaryBtnClass} w-full text-xs`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Simulate failure of this node</span>
                </button>
              </div>
            </aside>
          )}
        </div>
      )}
    </div>
  );
}
