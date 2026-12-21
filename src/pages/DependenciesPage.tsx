import React, { useCallback, useEffect, useState } from 'react';
import { GitBranch, Plus, Search, ArrowRight, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { api, getApiErrorMessage } from '../services/api';
import {
  RELATIONSHIP_TYPES,
  type DependencyEdge,
  type InfraComponent,
  type RelationshipType,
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
} from '../components/ui';

interface DepForm {
  sourceId: string;
  targetId: string;
  relationshipType: RelationshipType;
  required: boolean;
  fallbackAvailable: boolean;
  description: string;
}

export function DependenciesPage() {
  const [dependencies, setDependencies] = useState<DependencyEdge[]>([]);
  const [components, setComponents] = useState<InfraComponent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const [search, setSearch] = useState('');
  const [relFilter, setRelFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DependencyEdge | null>(null);
  const [form, setForm] = useState<DepForm>({
    sourceId: '',
    targetId: '',
    relationshipType: 'Requires',
    required: true,
    fallbackAvailable: false,
    description: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DependencyEdge | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [depsRes, compsRes] = await Promise.all([
        api.get('/dependencies', {
          params: {
            search: search || undefined,
            relationshipType: relFilter,
          },
        }),
        api.get('/components'),
      ]);
      setDependencies(depsRes.data.data || []);
      setComponents(compsRes.data.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load dependencies.'));
    } finally {
      setLoading(false);
    }
  }, [search, relFilter]);

  useEffect(() => {
    const timer = setTimeout(loadData, 150);
    return () => clearTimeout(timer);
  }, [loadData]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      sourceId: components[0]?._id || '',
      targetId: components[1]?._id || '',
      relationshipType: 'Requires',
      required: true,
      fallbackAvailable: false,
      description: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (dep: DependencyEdge) => {
    setEditing(dep);
    setForm({
      sourceId: dep.sourceId,
      targetId: dep.targetId,
      relationshipType: dep.relationshipType,
      required: dep.required,
      fallbackAvailable: dep.fallbackAvailable,
      description: dep.description || '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!editing && (!form.sourceId || !form.targetId)) {
      setFormError('Select both source and target components.');
      return;
    }
    if (!editing && form.sourceId === form.targetId) {
      setFormError('Self-dependencies are not permitted.');
      return;
    }

    setSaving(true);
    try {
      if (editing) {
        await api.put(`/dependencies/${editing._id}`, {
          relationshipType: form.relationshipType,
          required: form.required,
          fallbackAvailable: form.fallbackAvailable,
          description: form.description.trim(),
        });
        setToast({ message: 'Dependency updated.', tone: 'success' });
      } else {
        await api.post('/dependencies', {
          sourceId: form.sourceId,
          targetId: form.targetId,
          relationshipType: form.relationshipType,
          required: form.required,
          fallbackAvailable: form.fallbackAvailable,
          description: form.description.trim(),
        });
        setToast({ message: 'Dependency created.', tone: 'success' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Unable to save dependency.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/dependencies/${deleteTarget._id}`);
      setToast({ message: 'Dependency removed.', tone: 'success' });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err, 'Unable to delete dependency.'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dependency management"
        description="Define directed relationships where Source depends on Target (A → B). Cycles and self-dependencies are automatically rejected."
        actions={
          <button
            type="button"
            onClick={openCreate}
            disabled={components.length < 2}
            className={primaryBtnClass}
          >
            <Plus className="h-4 w-4" />
            <span>Add Dependency</span>
          </button>
        }
      />

      {components.length < 2 && !loading && (
        <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-4 py-3 text-sm text-[#FDE68A] flex items-center justify-between gap-4">
          <span>Register at least two components before defining dependencies.</span>
          <Link to="/components" className="text-xs font-semibold text-[#F8FAFC] hover:underline whitespace-nowrap">
            Go to Components
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="h-4 w-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search source component, target component, or description..."
            className={`${inputClass} pl-9`}
          />
        </div>
        <select
          value={relFilter}
          onChange={(e) => setRelFilter(e.target.value)}
          className={inputClass}
          aria-label="Filter by relationship type"
        >
          <option value="All">All relationship types</option>
          {RELATIONSHIP_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : dependencies.length === 0 ? (
        <EmptyState
          icon={GitBranch}
          title="No dependencies mapped yet"
          description="Connect components using A → B direction to model how failures cascade across services."
          action={
            components.length >= 2 ? (
              <button type="button" onClick={openCreate} className={primaryBtnClass}>
                <Plus className="h-4 w-4" />
                <span>Add First Dependency</span>
              </button>
            ) : (
              <Link to="/components" className={primaryBtnClass}>
                <span>Add Components First</span>
              </Link>
            )
          }
        />
      ) : (
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#1F2C44] text-xs font-medium text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3">Dependency direction (Source depends on Target)</th>
                  <th className="px-4 py-3">Relationship</th>
                  <th className="px-4 py-3">Requirement</th>
                  <th className="px-4 py-3">Fallback</th>
                  <th className="px-4 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B273E]">
                {dependencies.map((dep) => (
                  <tr key={dep._id} className="hover:bg-[#1A263E]/60 transition-colors">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-[#F8FAFC]">{dep.source?.name}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#22D3C5] shrink-0" />
                        <span className="font-medium text-[#60A5FA]">{dep.target?.name}</span>
                      </div>
                      {dep.description && (
                        <div className="text-xs text-[#94A3B8] mt-0.5 max-w-md truncate">
                          {dep.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#CBD5E1] whitespace-nowrap">
                      {dep.relationshipType}
                    </td>
                    <td
                      className={`px-4 py-3 font-medium whitespace-nowrap ${
                        dep.required ? 'text-[#F59E0B]' : 'text-[#94A3B8]'
                      }`}
                    >
                      {dep.required ? 'Required' : 'Optional'}
                    </td>
                    <td
                      className={`px-4 py-3 font-medium whitespace-nowrap ${
                        dep.fallbackAvailable ? 'text-[#22C55E]' : 'text-[#EF4444]'
                      }`}
                    >
                      {dep.fallbackAvailable ? 'Available' : 'None'}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-[#94A3B8] tabular-nums whitespace-nowrap">
                      {formatShortDate(dep.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(dep)}
                          aria-label="Edit dependency"
                          className="p-1.5 rounded text-[#94A3B8] hover:bg-[#23304A] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(dep)}
                          aria-label="Remove dependency"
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
        </div>
      )}

      <ModalDialog
        open={modalOpen}
        title={editing ? 'Edit dependency' : 'Create dependency'}
        subtitle="Semantics: Source component depends on Target component (Source → Target)."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <ErrorBanner message={formError} />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>
                Source (depends on) <span className="text-[#EF4444]">*</span>
              </label>
              <select
                value={form.sourceId}
                disabled={Boolean(editing)}
                onChange={(e) => setForm({ ...form, sourceId: e.target.value })}
                className={`${inputClass} disabled:opacity-60`}
              >
                {components.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>
                Target (dependency) <span className="text-[#EF4444]">*</span>
              </label>
              <select
                value={form.targetId}
                disabled={Boolean(editing)}
                onChange={(e) => setForm({ ...form, targetId: e.target.value })}
                className={`${inputClass} disabled:opacity-60`}
              >
                {components.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-md bg-[#0B1020] border border-[#1F2C44] px-3 py-2 text-xs text-[#94A3B8]">
            Meaning:{' '}
            <span className="text-[#F8FAFC] font-medium">
              {components.find((c) => c._id === form.sourceId)?.name || 'Source'}
            </span>{' '}
            depends on{' '}
            <span className="text-[#60A5FA] font-medium">
              {components.find((c) => c._id === form.targetId)?.name || 'Target'}
            </span>
            . If Target fails, Source may be affected.
          </div>

          <div>
            <label className={labelClass}>Relationship type</label>
            <select
              value={form.relationshipType}
              onChange={(e) =>
                setForm({ ...form, relationshipType: e.target.value as RelationshipType })
              }
              className={inputClass}
            >
              {RELATIONSHIP_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex items-start gap-2.5 text-sm text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={form.required}
                onChange={(e) => setForm({ ...form, required: e.target.checked })}
                className="mt-1 accent-[#22D3C5]"
              />
              <span>
                <span className="block font-medium text-[#F8FAFC]">Required dependency</span>
                <span className="block text-xs text-[#94A3B8]">
                  Uncheck if Source degrades gracefully without Target.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={form.fallbackAvailable}
                onChange={(e) => setForm({ ...form, fallbackAvailable: e.target.checked })}
                className="mt-1 accent-[#22D3C5]"
              />
              <span>
                <span className="block font-medium text-[#F8FAFC]">Fallback available</span>
                <span className="block text-xs text-[#94A3B8]">
                  Marks simulation impact as degraded instead of failed.
                </span>
              </span>
            </label>
          </div>

          <div>
            <label className={labelClass}>Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Explain why this dependency exists or what fallback is configured..."
              className={inputClass}
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#1F2C44]">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryBtnClass}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Dependency'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove dependency"
        message={`Remove the dependency "${deleteTarget?.source?.name} → ${deleteTarget?.target?.name}"? Both components will remain in your inventory.`}
        confirmLabel="Remove Dependency"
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
