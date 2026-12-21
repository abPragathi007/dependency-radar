import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Radar, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/api';
import { ErrorBanner, inputClass, labelClass, primaryBtnClass } from '../components/ui';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    setSubmitting(true);
    try {
      await register({ name, email, password, organizationName });
      navigate('/');
    } catch (err) {
      setError(getApiErrorMessage(err, 'Unable to create your account.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-[#0B1020] text-[#F8FAFC]">
      <div className="relative hidden lg:flex flex-col justify-between p-12 border-r border-[#1F2C44] overflow-hidden">
        <img
          src="/src/assets/images/auth_topology_bg_1797838305934.jpg"
          alt="Interconnected infrastructure dependency nodes"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-70"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#0B1020] via-[#0B1020]/55 to-[#0B1020]/40"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-2.5">
          <Radar className="h-5 w-5 text-[#22D3C5]" />
          <span className="font-[Plus_Jakarta_Sans] text-lg font-semibold tracking-tight">
            Dependency Radar
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-[#F8FAFC]">
            Map critical dependencies across every service.
          </h2>
          <p className="text-sm leading-relaxed text-[#CBD5E1]">
            Each organization receives an isolated workspace for components, directed dependencies,
            failure simulations, and resilience tasks.
          </p>
        </div>
      </div>

      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-sm">
          <div className="flex items-center gap-2 lg:hidden mb-8">
            <Radar className="h-5 w-5 text-[#22D3C5]" />
            <span className="font-[Plus_Jakarta_Sans] text-lg font-semibold tracking-tight">
              Dependency Radar
            </span>
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-[#F8FAFC]">Create workspace</h1>
          <p className="mt-1.5 text-sm text-[#94A3B8]">
            Set up your account and organization boundary.
          </p>

          {error && (
            <div className="mt-5">
              <ErrorBanner message={error} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-name" className={labelClass}>
                Full name <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="reg-org" className={labelClass}>
                Organization / workspace <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="reg-org"
                type="text"
                required
                minLength={2}
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="Acme Engineering"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="reg-email" className={labelClass}>
                Work email <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="reg-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@company.com"
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="reg-password" className={labelClass}>
                Password <span className="text-[#EF4444]">*</span>
              </label>
              <input
                id="reg-password"
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className={inputClass}
              />
            </div>

            <button type="submit" disabled={submitting} className={`${primaryBtnClass} w-full`}>
              <span>{submitting ? 'Creating workspace...' : 'Create workspace'}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-[#94A3B8]">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-[#22D3C5] hover:underline">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
