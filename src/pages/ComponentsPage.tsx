import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Boxes, Plus, Search, Eye, Pencil, Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import {
  COMPONENT_STATUSES,
  COMPONENT_TYPES,
  CRITICALITIES,
  ENVIRONMENTS,
  type ComponentStatus,
  type ComponentType,
  type CriticalityLevel,
  type EnvironmentType,
  type InfraComponent,
  type MitigationTask,
  type RiskProfile,
} from '../types';
import {
  ConfirmDialog,
  EmptyState,
  ErrorBanner,
  ModalDialog,
  PageHeader,
  TableSkeleton,
  ToastNotice,
  formatShortDate,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
  statusTextClass,
} from '../components/ui';

interface ComponentFormState {
  name: string;
  slug: string;
  description: string;
  type: ComponentType;
  environment: EnvironmentType;
  criticality: CriticalityLevel;
  failureLikelihood: number;
  status: ComponentStatus;
  owner: string;
  tagsInput: string;
}

const emptyForm: ComponentFormState = {
  name: '',
  slug: '',
  description: '',
  type: 'Microservice',
  environment: 'Production',
  criticality: 'Medium',
  failureLikelihood: 25,
  status: 'Healthy',
  owner: '',
  tagsInput: '',
};

interface ComponentDetail extends InfraComponent {
  risk?: RiskProfile;
  dependents: Array<{
    componentId: string;
    name: string;
    type: string;
    relationshipType: string;
    required: boolean;
    fallbackAvailable: boolean;
  }>;
  dependencies: Array<{
    componentId: string;
    name: string;
    type: string;
    relationshipType: string;
    required: boolean;
    fallbackAvailable: boolean;
  }>;
  mitigations: MitigationTask[];
}

export function ComponentsPage() {
  const [components, setComponents] = useState<InfraComponent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [criticalityFilter, setCriticalityFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'risk' | 'oldest'>('risk');
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<InfraComponent | null>(null);
  const [form, setForm] = useState<ComponentFormState>(emptyForm);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [detail, setDetail] = useState<ComponentDetail | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<InfraComponent | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchComponents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/components', {
        params: {
          search: search || undefined,
          type: typeFilter,
          status: statusFilter,
          criticality: criticalityFilter,
          sort: sortBy,
        },
      });
      setComponents(res.data.data || []);
      setPage(1);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load infrastructure components.'));
    } finally {
      setLoading(false);
    }
  }, [search, typeFilter, statusFilter, criticalityFilter, sortBy]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchComponents();
    }, 150);
    return () => clearTimeout(timer);
  }, [fetchComponents]);

  const totalPages = Math.max(1, Math.ceil(components.length / pageSize));
  const paginated = useMemo(
    () => components.slice((page - 1) * pageSize, page * pageSize),
    [components, page]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (comp: InfraComponent) => {
    setEditing(comp);
    setForm({
      name: comp.name,
      slug: comp.slug,
      description: comp.description || '',
      type: comp.type,
      environment: comp.environment,
      criticality: comp.criticality,
      failureLikelihood: comp.failureLikelihood ?? 25,
      status: comp.status,
      owner: comp.owner || '',
      tagsInput: (comp.tags || []).join(', '),
    });
    setFormError('');
    setModalOpen(true);
  };

  const openDetails = async (comp: InfraComponent) => {
    setDetailOpen(true);
    setDetail(null);
    setDetailLoading(true);
    try {
      const res = await api.get(`/components/${comp._id}`);
      setDetail(res.data.data);
    } catch (err) {
      setToast({ message: getApiErrorMessage(err, 'Could not load component details.'), tone: 'error' });
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (form.name.trim().length < 2) {
      setFormError('Component name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      description: form.description.trim(),
      type: form.type,
      environment: form.environment,
      criticality: form.criticality,
      failureLikelihood: Number(form.failureLikelihood),
      status: form.status,
      owner: form.owner.trim(),
      tags: form.tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
    };

    try {
      if (editing) {
        await api.put(`/components/${editing._id}`, payload);
        setToast({ message: `Updated "${payload.name}".`, tone: 'success' });
      } else {
        await api.post('/components', payload);
        setToast({ message: `Added "${payload.name}" to inventory.`, tone: 'success' });
      }
      setModalOpen(false);
      await fetchComponents();
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Failed to save component.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/components/${deleteTarget._id}`);
      setToast({ message: `Removed "${deleteTarget.name}".`, tone: 'success' });
      setDeleteTarget(null);
      await fetchComponents();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err, 'Failed to delete component.'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Component inventory"
        description="Register and maintain your organization's applications, microservices, APIs, databases, and external providers."
        actions={
          <button type="button" onClick={openCreate} className={primaryBtnClass}>
            <Plus className="h-4 w-4" />
            <span>Add Component</span>
          </button>
        }
      />

      {/* Filter toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, slug, owner, or tag..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className={inputClass}
          aria-label="Filter by component type"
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
          aria-label="Filter by status"
        >
          <option value="All">All statuses</option>
          {COMPONENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <div className="flex gap-2">
          <select
            value={criticalityFilter}
            onChange={(e) => setCriticalityFilter(e.target.value)}
            className={inputClass}
            aria-label="Filter by criticality"
          >
            <option value="All">All criticality</option>
            {CRITICALITIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'newest' | 'name' | 'risk' | 'oldest')}
            className={inputClass}
            aria-label="Sort components"
          >
            <option value="risk">Sort: Risk</option>
            <option value="name">Sort: Name</option>
            <option value="newest">Sort: Newest</option>
            <option value="oldest">Sort: Oldest</option>
          </select>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={fetchComponents} />}

      {loading ? (
        <TableSkeleton rows={6} />
      ) : components.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No components found"
          description={
            search || typeFilter !== 'All' || statusFilter !== 'All' || criticalityFilter !== 'All'
              ? 'No components match your active filters. Try resetting search or filters.'
              : 'Add your first infrastructure component to begin building your dependency graph.'
          }
          action={
            <button type="button" onClick={openCreate} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              <span>Add Component</span>
            </button>
          }
        />
      ) : (
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#1F2C44] text-xs font-medium text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3">Component</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Environment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Criticality</th>
                  <th className="px-4 py-3 text-right">Risk</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B273E]">
                {paginated.map((comp) => (
                  <tr key={comp._id} className="hover:bg-[#1A263E]/60 transition-colors">
                    <td className="px-5 py-3">
                      <button
                        type="button"
                        onClick={() => openDetails(comp)}
                        className="text-left font-medium text-[#F8FAFC] hover:text-[#22D3C5] transition-colors cursor-pointer"
                      >
                        {comp.name}
                      </button>
                      <div className="font-mono text-xs text-[#64748B]">{comp.slug}</div>
                    </td>
                    <td className="px-4 py-3 text-[#CBD5E1] whitespace-nowrap">{comp.type}</td>
                    <td className="px-4 py-3 text-[#94A3B8] whitespace-nowrap">{comp.environment}</td>
                    <td className={`px-4 py-3 font-medium whitespace-nowrap ${statusTextClass(comp.status)}`}>
                      {comp.status}
                    </td>
                    <td className={`px-4 py-3 font-medium whitespace-nowrap ${statusTextClass(comp.criticality)}`}>
                      {comp.criticality}
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                      <span className={statusTextClass(comp.riskCategory || 'Low')}>
                        {comp.riskScore ?? 0}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-[#94A3B8] whitespace-nowrap">
                      {comp.owner || 'Unassigned'}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openDetails(comp)}
                          aria-label={`View ${comp.name}`}
                          className="p-1.5 rounded text-[#94A3B8] hover:bg-[#23304A] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(comp)}
                          aria-label={`Edit ${comp.name}`}
                          className="p-1.5 rounded text-[#94A3B8] hover:bg-[#23304A] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(comp)}
                          aria-label={`Delete ${comp.name}`}
                          className="p-1.5 rounded text-[#94A3B8] hover:bg-[#EF4444]/20 hover:text-[#EF4444] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-[#1F2C44] px-5 py-3 text-xs text-[#94A3B8]">
              <span className="font-mono tabular-nums">
                Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, components.length)} of{' '}
                {components.length}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1 rounded border border-[#23304A] hover:bg-[#1A263E] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <span className="font-mono tabular-nums">
                  {page}/{totalPages}
                </span>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1 rounded border border-[#23304A] hover:bg-[#1A263E] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Create / Edit Modal */}
      <ModalDialog
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'Add component'}
        subtitle="Unique slug identifiers prevent duplicates within your organization."
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <ErrorBanner message={formError} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>
                Name <span className="text-[#EF4444]">*</span>
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Payment Gateway"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Identifier / slug</label>
              <input
                type="text"
                value={form.slug}
                onChange={(e) => setForm({ ...form, slug: e.target.value })}
                placeholder="Auto-generated if blank"
                className={`${inputClass} font-mono`}
              />
            </div>
          </div>

          <div>
            <label className={labelClass}>Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Role of this component in your infrastructure..."
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as ComponentType })}
                className={inputClass}
              >
                {COMPONENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Environment</label>
              <select
                value={form.environment}
                onChange={(e) =>
                  setForm({ ...form, environment: e.target.value as EnvironmentType })
                }
                className={inputClass}
              >
                {ENVIRONMENTS.map((env) => (
                  <option key={env} value={env}>
                    {env}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ComponentStatus })}
                className={inputClass}
              >
                {COMPONENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Criticality</label>
              <select
                value={form.criticality}
                onChange={(e) =>
                  setForm({ ...form, criticality: e.target.value as CriticalityLevel })
                }
                className={inputClass}
              >
                {CRITICALITIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>
                Estimated failure likelihood ({form.failureLikelihood}/100)
              </label>
              <input
                type="range"
                min={0}
                max={100}
                value={form.failureLikelihood}
                onChange={(e) =>
                  setForm({ ...form, failureLikelihood: Number(e.target.value) })
                }
                className="w-full accent-[#22D3C5] mt-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Owner / team</label>
              <input
                type="text"
                value={form.owner}
                onChange={(e) => setForm({ ...form, owner: e.target.value })}
                placeholder="Payments Team"
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Tags (comma separated)</label>
              <input
                type="text"
                value={form.tagsInput}
                onChange={(e) => setForm({ ...form, tagsInput: e.target.value })}
                placeholder="checkout, tier-1"
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#1F2C44]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={secondaryBtnClass}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryBtnClass}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Component'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Details Modal */}
      <ModalDialog
        open={detailOpen}
        title={detail ? detail.name : 'Component details'}
        subtitle={detail ? `${detail.slug} · ${detail.type} · ${detail.environment}` : undefined}
        onClose={() => setDetailOpen(false)}
        maxWidth="max-w-2xl"
      >
        {detailLoading || !detail ? (
          <div className="py-10 text-center text-sm text-[#94A3B8]">Loading details...</div>
        ) : (
          <div className="space-y-6 text-sm">
            {detail.description && <p className="text-[#CBD5E1] leading-relaxed">{detail.description}</p>}

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-y border-[#1F2C44]">
              <div>
                <div className="text-xs text-[#94A3B8]">Status</div>
                <div className={`mt-1 font-medium ${statusTextClass(detail.status)}`}>
                  {detail.status}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A3B8]">Criticality</div>
                <div className={`mt-1 font-medium ${statusTextClass(detail.criticality)}`}>
                  {detail.criticality}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A3B8]">Risk score</div>
                <div className={`mt-1 font-mono font-semibold tabular-nums ${statusTextClass(detail.risk?.riskCategory || 'Low')}`}>
                  {detail.risk?.riskScore ?? 0}/100 ({detail.risk?.riskCategory})
                </div>
              </div>
              <div>
                <div className="text-xs text-[#94A3B8]">Owner</div>
                <div className="mt-1 text-[#F8FAFC]">{detail.owner || 'Unassigned'}</div>
              </div>
            </div>

            {detail.risk && (
              <div>
                <h3 className="text-xs font-medium text-[#94A3B8] mb-2">Risk heuristic explanation</h3>
                <p className="text-xs text-[#CBD5E1] leading-relaxed">{detail.risk.explanation}</p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-medium text-[#94A3B8] mb-2">
                  Depends on ({detail.dependencies.length})
                </h3>
                {detail.dependencies.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No outgoing dependencies.</p>
                ) : (
                  <ul className="space-y-2">
                    {detail.dependencies.map((d) => (
                      <li key={d.componentId} className="text-xs text-[#CBD5E1]">
                        <span className="font-medium text-[#F8FAFC]">{d.name}</span>
                        <span className="text-[#64748B]">
                          {' '}
                          · {d.relationshipType} · {d.required ? 'Required' : 'Optional'}
                          {d.fallbackAvailable ? ' · Fallback' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="text-xs font-medium text-[#94A3B8] mb-2">
                  Depended on by ({detail.dependents.length})
                </h3>
                {detail.dependents.length === 0 ? (
                  <p className="text-xs text-[#64748B]">No components depend on this.</p>
                ) : (
                  <ul className="space-y-2">
                    {detail.dependents.map((d) => (
                      <li key={d.componentId} className="text-xs text-[#CBD5E1]">
                        <span className="font-medium text-[#F8FAFC]">{d.name}</span>
                        <span className="text-[#64748B]">
                          {' '}
                          · {d.relationshipType} · {d.required ? 'Required' : 'Optional'}
                          {d.fallbackAvailable ? ' · Fallback' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#1F2C44] text-xs text-[#64748B]">
              <span>Updated {formatShortDate(detail.updatedAt)}</span>
              {detail.tags?.length > 0 && <span>Tags: {detail.tags.join(' · ')}</span>}
            </div>
          </div>
        )}
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete component"
        message={`Deleting "${deleteTarget?.name}" will also remove all incoming and outgoing dependency links connected to it and unlink it from mitigation tasks. This action cannot be undone.`}
        confirmLabel="Delete Component"
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {toast && (
        <ToastNotice message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
