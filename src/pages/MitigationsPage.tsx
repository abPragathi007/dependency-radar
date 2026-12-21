import React, { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckSquare, Plus, Pencil, Trash2 } from 'lucide-react';
import { api, getApiErrorMessage } from '../services/api';
import {
  MITIGATION_PRIORITIES,
  MITIGATION_STATUSES,
  type InfraComponent,
  type MitigationPriority,
  type MitigationStatus,
  type MitigationTask,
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

interface MitForm {
  title: string;
  description: string;
  componentId: string;
  priority: MitigationPriority;
  assignedTo: string;
  status: MitigationStatus;
  dueDate: string;
}

const recommendedTemplates = [
  'Add a fallback provider',
  'Introduce redundancy',
  'Configure a backup database',
  'Reduce unnecessary dependencies',
  'Document a recovery procedure',
  'Implement health checks',
];

export function MitigationsPage() {
  const [searchParams] = useSearchParams();
  const [tasks, setTasks] = useState<MitigationTask[]>([]);
  const [components, setComponents] = useState<InfraComponent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [overdueOnly, setOverdueOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MitigationTask | null>(null);
  const [form, setForm] = useState<MitForm>({
    title: '',
    description: '',
    componentId: '',
    priority: 'High',
    assignedTo: '',
    status: 'Open',
    dueDate: '',
  });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<MitigationTask | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [taskRes, compRes] = await Promise.all([
        api.get('/mitigations', {
          params: {
            priority: priorityFilter,
            status: statusFilter,
            overdue: overdueOnly ? 'true' : undefined,
          },
        }),
        api.get('/components', { params: { sort: 'name' } }),
      ]);
      setTasks(taskRes.data.data || []);
      setComponents(compRes.data.data || []);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load mitigation tasks.'));
    } finally {
      setLoading(false);
    }
  }, [priorityFilter, statusFilter, overdueOnly]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Open create dialog automatically when linked from SPOF or Risk breakdown
  useEffect(() => {
    const paramComp = searchParams.get('componentId');
    if (paramComp) {
      setEditing(null);
      setForm({
        title: '',
        description: '',
        componentId: paramComp,
        priority: 'High',
        assignedTo: '',
        status: 'Open',
        dueDate: '',
      });
      setModalOpen(true);
    }
  }, [searchParams]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      title: '',
      description: '',
      componentId: '',
      priority: 'High',
      assignedTo: '',
      status: 'Open',
      dueDate: '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (task: MitigationTask) => {
    setEditing(task);
    setForm({
      title: task.title,
      description: task.description || '',
      componentId: task.componentId || '',
      priority: task.priority,
      assignedTo: task.assignedTo || '',
      status: task.status,
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (form.title.trim().length < 3) {
      setFormError('Task title must be at least 3 characters.');
      return;
    }
    setSaving(true);
    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      componentId: form.componentId || null,
      priority: form.priority,
      assignedTo: form.assignedTo.trim(),
      status: form.status,
      dueDate: form.dueDate || null,
    };

    try {
      if (editing) {
        await api.put(`/mitigations/${editing._id}`, payload);
        setToast({ message: 'Mitigation task updated.', tone: 'success' });
      } else {
        await api.post('/mitigations', payload);
        setToast({ message: 'Mitigation task created.', tone: 'success' });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(getApiErrorMessage(err, 'Failed to save mitigation task.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (task: MitigationTask, nextStatus: MitigationStatus) => {
    try {
      await api.put(`/mitigations/${task._id}`, { status: nextStatus });
      setToast({ message: `Status changed to ${nextStatus}.`, tone: 'success' });
      await loadData();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err, 'Unable to update status.'), tone: 'error' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/mitigations/${deleteTarget._id}`);
      setToast({ message: 'Mitigation task deleted.', tone: 'success' });
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setToast({ message: getApiErrorMessage(err, 'Unable to delete task.'), tone: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mitigation management"
        description="Track resilience improvement tasks linked to high-risk components and potential single points of failure."
        actions={
          <button type="button" onClick={openCreate} className={primaryBtnClass}>
            <Plus className="h-4 w-4" />
            <span>New Task</span>
          </button>
        }
      />

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className={`${inputClass} w-auto min-w-[150px]`}
          aria-label="Filter by priority"
        >
          <option value="All">All priorities</option>
          {MITIGATION_PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`${inputClass} w-auto min-w-[150px]`}
          aria-label="Filter by status"
        >
          <option value="All">All statuses</option>
          {MITIGATION_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => setOverdueOnly((v) => !v)}
          className={`px-3.5 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            overdueOnly
              ? 'border-[#EF4444]/60 bg-[#EF4444]/15 text-[#FCA5A5]'
              : 'border-[#23304A] bg-[#151F33] text-[#CBD5E1] hover:bg-[#1A263E]'
          }`}
        >
          Overdue only
        </button>
      </div>

      {error && <ErrorBanner message={error} onRetry={loadData} />}

      {loading ? (
        <TableSkeleton rows={5} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No mitigation tasks found"
          description="Create tasks to track fallback providers, redundancy improvements, backup databases, or runbook documentation."
          action={
            <button type="button" onClick={openCreate} className={primaryBtnClass}>
              <Plus className="h-4 w-4" />
              <span>Create First Task</span>
            </button>
          }
        />
      ) : (
        <div className="rounded-lg border border-[#23304A] bg-[#151F33] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#1F2C44] text-xs font-medium text-[#94A3B8]">
                <tr>
                  <th className="px-5 py-3">Task</th>
                  <th className="px-4 py-3">Component</th>
                  <th className="px-4 py-3">Priority</th>
                  <th className="px-4 py-3">Owner</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Due date</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1B273E]">
                {tasks.map((task) => (
                  <tr key={task._id} className="hover:bg-[#1A263E]/60 transition-colors">
                    <td className="px-5 py-3 max-w-sm">
                      <div className="font-medium text-[#F8FAFC]">{task.title}</div>
                      {task.description && (
                        <div className="text-xs text-[#94A3B8] truncate mt-0.5">
                          {task.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#CBD5E1] whitespace-nowrap">
                      {task.componentName || 'General'}
                    </td>
                    <td className={`px-4 py-3 font-medium whitespace-nowrap ${statusTextClass(task.priority)}`}>
                      {task.priority}
                    </td>
                    <td className="px-4 py-3 text-[#94A3B8] whitespace-nowrap">
                      {task.assignedTo || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <select
                        value={task.status}
                        onChange={(e) =>
                          handleStatusChange(task, e.target.value as MitigationStatus)
                        }
                        aria-label={`Change status for ${task.title}`}
                        className="rounded border border-[#23304A] bg-[#0B1020] px-2 py-1 text-xs text-[#F8FAFC] focus:border-[#22D3C5] focus:outline-none"
                      >
                        {MITIGATION_STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap">
                      <span className={task.isOverdue ? 'text-[#EF4444]' : 'text-[#94A3B8]'}>
                        {formatShortDate(task.dueDate)}
                        {task.isOverdue ? ' (Overdue)' : ''}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(task)}
                          aria-label={`Edit ${task.title}`}
                          className="p-1.5 rounded text-[#94A3B8] hover:bg-[#23304A] hover:text-[#F8FAFC] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(task)}
                          aria-label={`Delete ${task.title}`}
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
        title={editing ? 'Edit mitigation task' : 'Create mitigation task'}
        subtitle="Mitigation tasks are tracked recommendations and do not automatically alter live infrastructure."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <ErrorBanner message={formError} />}

          <div>
            <label className={labelClass}>
              Task title <span className="text-[#EF4444]">*</span>
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Add fallback payment provider"
              className={inputClass}
            />
            {!editing && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {recommendedTemplates.slice(0, 4).map((tpl) => (
                  <button
                    key={tpl}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, title: tpl }))}
                    className="text-[11px] text-[#94A3B8] hover:text-[#22D3C5] underline decoration-[#23304A] underline-offset-2 cursor-pointer"
                  >
                    {tpl}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label className={labelClass}>Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Outline steps to reduce risk or add redundancy..."
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>Related component</label>
              <select
                value={form.componentId}
                onChange={(e) => setForm({ ...form, componentId: e.target.value })}
                className={inputClass}
              >
                <option value="">General / workspace-wide</option>
                {components.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Assigned owner</label>
              <input
                type="text"
                value={form.assignedTo}
                onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
                placeholder="Platform Team"
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className={labelClass}>Priority</label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm({ ...form, priority: e.target.value as MitigationPriority })
                }
                className={inputClass}
              >
                {MITIGATION_PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Status</label>
              <select
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as MitigationStatus })
                }
                className={inputClass}
              >
                {MITIGATION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelClass}>Due date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#1F2C44]">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnClass}>
              Cancel
            </button>
            <button type="submit" disabled={saving} className={primaryBtnClass}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Task'}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete mitigation task"
        message={`Remove "${deleteTarget?.title}" from your mitigation backlog?`}
        confirmLabel="Delete Task"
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
