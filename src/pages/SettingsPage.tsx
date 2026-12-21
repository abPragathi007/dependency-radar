import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Save } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import {
  ErrorBanner,
  PageHeader,
  ToastNotice,
  inputClass,
  labelClass,
  primaryBtnClass,
  secondaryBtnClass,
} from '../components/ui';

export function SettingsPage() {
  const { user, organization, database, updateWorkspace, logout } = useAuth();
  const navigate = useNavigate();

  const [userName, setUserName] = useState(user?.name || '');
  const [organizationName, setOrganizationName] = useState(organization?.name || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (organizationName.trim().length < 2 || userName.trim().length < 2) {
      setError('Both your name and workspace name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await updateWorkspace(organizationName.trim(), userName.trim());
      setToast({ message: 'Workspace settings saved.', tone: 'success' });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to update workspace settings.'));
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <PageHeader
        title="Settings"
        description="Manage your profile, workspace identity, and review active storage configuration."
      />

      <form
        onSubmit={handleSave}
        className="rounded-lg border border-[#23304A] bg-[#151F33] p-6 space-y-5"
      >
        <div>
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Profile & workspace</h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Changes apply immediately across your organization workspace.
          </p>
        </div>

        {error && <ErrorBanner message={error} />}

        <div>
          <label className={labelClass}>Full name</label>
          <input
            type="text"
            required
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>Email address</label>
          <input
            type="email"
            disabled
            value={user?.email || ''}
            className={`${inputClass} opacity-60 cursor-not-allowed`}
          />
        </div>

        <div>
          <label className={labelClass}>Organization / workspace name</label>
          <input
            type="text"
            required
            value={organizationName}
            onChange={(e) => setOrganizationName(e.target.value)}
            className={inputClass}
          />
        </div>

        <div className="flex justify-end pt-2 border-t border-[#1F2C44]">
          <button type="submit" disabled={saving} className={primaryBtnClass}>
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>

      <section className="rounded-lg border border-[#23304A] bg-[#151F33] p-6 space-y-3 text-sm">
        <h2 className="text-sm font-semibold text-[#F8FAFC]">Storage & application information</h2>
        <div className="divide-y divide-[#1F2C44] text-xs">
          <div className="py-2.5 flex justify-between gap-4">
            <span className="text-[#94A3B8]">Database backend</span>
            <span
              className={`font-medium ${
                database?.mode === 'mongodb' ? 'text-[#22C55E]' : 'text-[#F59E0B]'
              }`}
            >
              {database?.mode === 'mongodb'
                ? 'MongoDB (Mongoose connected)'
                : 'Temporary server memory (set MONGODB_URI for persistence)'}
            </span>
          </div>
          <div className="py-2.5 flex justify-between gap-4">
            <span className="text-[#94A3B8]">Workspace isolation</span>
            <span className="text-[#F8FAFC]">Organization-scoped server enforcement</span>
          </div>
          <div className="py-2.5 flex justify-between gap-4">
            <span className="text-[#94A3B8]">Discovery model</span>
            <span className="text-[#F8FAFC]">Manual infrastructure registry (MVP)</span>
          </div>
          <div className="py-2.5 flex justify-between gap-4">
            <span className="text-[#94A3B8]">Simulation algorithm</span>
            <span className="text-[#F8FAFC]">Reverse Breadth-First Search (BFS)</span>
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-[#23304A] bg-[#151F33] p-6 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-[#F8FAFC]">Session</h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Sign out of Dependency Radar on this browser.
          </p>
        </div>
        <button type="button" onClick={handleLogout} className={secondaryBtnClass}>
          <LogOut className="h-4 w-4" />
          <span>Sign out</span>
        </button>
      </section>

      {toast && (
        <ToastNotice message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
